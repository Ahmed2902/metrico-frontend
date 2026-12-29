import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* AHM-313 on real data: Settings > Costs lists variants with a coverage bar, Show missing, and a bulk "cost as a share of price" change with undo. */
const scope = "/v1/stores/store_test_1";
const costs = `${scope}/costs`;
const BATCH = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Row = { variantId: string; productId: string; productTitle: string; variantTitle: string | null; sku: string | null; price: number | null; unitCost: number | null; costInProfit?: number | null; hasCost: boolean; source: "SHOPIFY" | "MANUAL" | "STOCK_ORDER" | null; setAsPercentOfPrice: number | null };
const row = (i: number, over: Partial<Row> = {}): Row => ({ variantId: `v${i}`, productId: `p${i}`, productTitle: `Product ${i}`, variantTitle: i % 2 ? "Default Title" : "Large", sku: `SKU-${i}`, price: 100 + i, unitCost: 40, hasCost: true, source: "SHOPIFY", setAsPercentOfPrice: null, ...over });

function api(opts: { role?: string; failBulk?: boolean; rows?: Row[] } = {}) {
  const rows: Row[] = opts.rows ?? [row(1), row(2, { unitCost: null, hasCost: false, source: null }), row(3, { unitCost: null, hasCost: false, source: null }), row(4, { price: null, unitCost: null, hasCost: false, source: null }), row(5)];
  const calls: { method: string; path: string; search: string; body: unknown }[] = [];
  const rec = (r: Request) => { const u = new URL(r.url()); calls.push({ method: r.method(), path: u.pathname, search: u.search, body: r.postData() ? r.postDataJSON() : undefined }); };
  const routes: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, ...(opts.role ? { role: opts.role } : {}) }] } }),
    [`GET ${costs}/variants`]: (r) => {
      rec(r);
      const u = new URL(r.url());
      const missingOnly = u.searchParams.get("onlyMissing") === "true";
      const term = (u.searchParams.get("search") ?? "").toLowerCase();
      const matching = rows.filter((x) => !term || `${x.productTitle} ${x.variantTitle} ${x.sku}`.toLowerCase().includes(term));
      const shown = missingOnly ? matching.filter((x) => !x.hasCost) : matching;
      const known = matching.filter((x) => x.hasCost).length;
      return { json: { coverage: { known, total: matching.length, missing: matching.length - known }, page: 1, limit: 25, total: shown.length, truncated: false, variants: shown } };
    },
    [`PUT ${costs}/cogs-overrides`]: (r) => { rec(r); return { json: { id: "ov1" } }; },
    [`POST ${costs}/bulk-percent`]: (r) => {
      rec(r);
      if (opts.failBulk) return { status: 400, json: { message: "Change at most 2000 variants at a time; narrow the filter", code: "COST_BULK_TOO_LARGE" } };
      for (const x of rows) if (!x.hasCost && x.price !== null) { x.hasCost = true; x.unitCost = Math.round(x.price * 0.4 * 100) / 100; x.setAsPercentOfPrice = 40; x.source = "MANUAL"; }
      return { json: { batchId: BATCH, percent: 40, applied: 2, skipped: [{ variantId: "v4", reason: "NO_PRICE" }], counts: { applied: 2, skippedNoPrice: 1, skippedHasCost: 0, skippedChangedJustNow: 0 } } };
    },
    [`POST ${costs}/bulk-percent/${BATCH}/undo`]: (r) => {
      rec(r);
      for (const x of rows) if (x.setAsPercentOfPrice !== null) { x.hasCost = false; x.unitCost = null; x.setAsPercentOfPrice = null; x.source = null; }
      return { json: { batchId: BATCH, restored: 2, changedSince: 0 } };
    },
  };
  return { routes, calls };
}

async function open(page: Page, a = api()) {
  await setupApproved(page, a.routes as never);
  await page.goto("/app/settings?tab=costs");
  await goLive(page);
  await expect(page.getByTestId("variant-costs")).toBeVisible();
  return a;
}

test("a cost that counts as another figure in profit says so; one that does not, says nothing", async ({ page }) => {
  await open(page, api({ rows: [row(1, { unitCost: 114, costInProfit: 100 }), row(2, { unitCost: 40, costInProfit: 40 }), row(3, { unitCost: null, costInProfit: null, hasCost: false })] }));
  const lines = page.getByTestId("cost-in-profit");
  await expect(lines).toHaveCount(1);
  await expect(lines).toHaveText("USD 100 in profit, by your VAT answers");
  await expect(page.getByRole("row", { name: /Product 1/ })).toContainText("USD 114");
});

test("coverage bar, Show missing, and a missing cost reads Not set, never 0", async ({ page }) => {
  await open(page);
  const card = page.getByTestId("variant-costs");
  await expect(card.getByTestId("variant-coverage").getByRole("progressbar")).toHaveAttribute("aria-label", "2 of 5 variants have a cost");
  await expect(card.getByRole("table", { name: "Cost per variant" }).locator("tbody tr")).toHaveCount(5);
  await expect(card.getByTestId("cost-not-set")).toHaveCount(3);
  await expect(card).not.toContainText("USD 0");
  await expect(card.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
  await card.getByRole("button", { name: "Show missing" }).click();
  await expect(card.getByTestId("variant-count")).toContainText("3 variants without a cost");
  await expect(card.getByRole("table", { name: "Cost per variant" }).locator("tbody tr")).toHaveCount(3);
  await card.getByRole("button", { name: "Show all" }).click();
  await expect(card.getByRole("table", { name: "Cost per variant" }).locator("tbody tr")).toHaveCount(5);
  await card.getByLabel("Search variants").fill("SKU-2");
  await expect(card.getByRole("table", { name: "Cost per variant" }).locator("tbody tr")).toHaveCount(1);
});

test("bulk percent applies to the variants without a cost, says what it skipped, and can be undone", async ({ page }) => {
  const a = await open(page);
  const card = page.getByTestId("variant-costs");
  await card.getByRole("button", { name: "Show missing" }).click();
  await card.getByLabel("Cost as a percentage of price").fill("40");
  await card.getByRole("button", { name: /Apply to every variant without a cost/ }).click();
  const result = card.getByTestId("bulk-result");
  await expect(result).toContainText("2 variants changed to 40% of price");
  await expect(result).toContainText("1 have no price");
  const post = a.calls.find((c) => c.method === "POST" && c.path.endsWith("/bulk-percent"))!;
  expect(post.body).toEqual({ filter: { onlyMissing: true }, percent: 40, replaceExisting: false });
  await card.getByRole("button", { name: "Show all" }).click();
  await expect(card.getByTestId("cost-as-percent")).toHaveCount(2);
  await expect(card.getByTestId("cost-as-percent").first()).toContainText("40% of price");
  await result.getByRole("button", { name: "Undo this change" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("Undone: 2 variants restored");
  expect(a.calls.some((c) => c.path.endsWith(`/bulk-percent/${BATCH}/undo`))).toBe(true);
  await expect(card.getByTestId("cost-not-set")).toHaveCount(3);
});

test("a percentage outside 1 to 100 is refused in the form, and a server refusal is shown in words", async ({ page }) => {
  await open(page, api({ failBulk: true }));
  const card = page.getByTestId("variant-costs");
  await card.getByLabel("Cost as a percentage of price").fill("150");
  await card.getByRole("button", { name: /^Apply to/ }).click();
  await expect(card).toContainText("Enter a percentage above 0 and up to 100.");
  await card.getByLabel("Cost as a percentage of price").fill("40");
  await card.getByRole("button", { name: /^Apply to/ }).click();
  await expect(card).toContainText("Change at most 2000 variants at a time");
});

test("a viewer sees Not available for your role, never a cost", async ({ page }) => {
  await setupApproved(page, api({ role: "VIEWER" }).routes as never);
  await page.goto("/app/settings?tab=costs");
  await goLive(page);
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("variant-costs")).toHaveCount(0);
  await expect(page.getByLabel("Cost as a percentage of price")).toHaveCount(0);
});

test("screenshots at 375 and 1440", async ({ page }, testInfo) => {
  await open(page);
  const card = page.getByTestId("variant-costs");
  await card.getByLabel("Cost as a percentage of price").fill("40");
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `artifacts/visual/variant-costs-${testInfo.project.name}.png` });
});

test("the pen on a row sets that variant's cost in a side panel, sent as a variant override", async ({ page }) => {
  const a = await open(page);
  const card = page.getByTestId("variant-costs");
  await card.getByRole("button", { name: "Edit the cost of Product 2 Large" }).click();
  const form = page.getByRole("form", { name: "Edit the cost of a variant" });
  await form.getByLabel("Cost per unit").fill("-1");
  await form.getByRole("button", { name: "Save cost" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter a cost of 0 or more");
  // A decimal comma is refused, never saved as 1250.
  await form.getByLabel("Cost per unit").fill("12,50");
  await form.getByRole("button", { name: "Save cost" }).click();
  await expect(form.getByRole("alert")).toContainText("Use a point for decimals, like 12.50.");
  expect(a.calls.filter((c) => c.method === "PUT")).toHaveLength(0);
  await form.getByLabel("Cost per unit").fill("55");
  await form.getByRole("button", { name: "Save cost" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("Cost saved for Product 2");
  const put = a.calls.find((c) => c.method === "PUT" && c.path.endsWith("/cogs-overrides"))!;
  expect(put.body).toMatchObject({ scopeType: "VARIANT", scopeId: "v2", amount: 55 });
});

test("a cost shared by every variant of a product is saved for the product, not one variant", async ({ page }) => {
  const a = await open(page);
  const card = page.getByTestId("variant-costs");
  await card.getByRole("button", { name: "Edit the cost of Product 2 Large" }).click();
  const form = page.getByRole("form", { name: "Edit the cost of a variant" });
  await form.getByLabel("Applies to").selectOption("product");
  await form.getByLabel("Cost per unit").fill("70");
  await form.getByRole("button", { name: "Save cost" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("all its variants");
  const put = a.calls.find((c) => c.method === "PUT" && c.path.endsWith("/cogs-overrides"))!;
  expect(put.body).toMatchObject({ scopeType: "PRODUCT", scopeId: "p2", amount: 70 });
});

test("each variant row shows its product's picture", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("variant-costs").locator("tbody tr").first().locator(".product-identity")).toBeVisible();
});

test("a cost from a stock order says so, and changing it says that it corrects the order", async ({ page }) => {
  const a = await open(page, api({ rows: [row(1, { source: "STOCK_ORDER", unitCost: 115 }), row(2)] }));
  await expect(page.getByTestId("cost-from-order")).toHaveCount(1);
  await expect(page.getByRole("row", { name: /Product 1/ })).toContainText("USD 115Stock order");
  await page.getByRole("button", { name: /^Edit the cost of Product 1/ }).click();
  const form = page.getByRole("form", { name: "Edit the cost of a variant" });
  await expect(form.getByTestId("corrects-order")).toHaveText("This cost comes from a stock order. What you set here corrects it from that day, until the next stock order arrives.");
  await form.getByLabel("Cost per unit").fill("110");
  await form.getByRole("button", { name: "Save cost" }).click();
  await expect.poll(() => a.calls.find((c) => c.method === "PUT")?.body).toMatchObject({ scopeType: "VARIANT", scopeId: "v1", amount: 110 });
  await page.getByRole("button", { name: /^Edit the cost of Product 2/ }).click();
  await expect(form).toBeVisible();
  await expect(form.getByTestId("corrects-order")).toHaveCount(0);
});
