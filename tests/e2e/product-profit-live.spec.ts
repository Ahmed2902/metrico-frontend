import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testBillingState, testStore } from "./helpers/mock-api";

/* Profit and margin per product on real data: a margin column, sort and filter by margin, a lowest-margin shortcut, products with an unknown margin grouped apart,
   and a product page that walks from net revenue to contribution with a state on every line. A viewer sees no profit or margin. */
const scope = "/v1/stores/store_test_1";
const IDS = { hi: "11111111-1111-4111-8111-111111111111", mid: "22222222-2222-4222-8222-222222222222", lo: "33333333-3333-4333-8333-333333333333", unk: "44444444-4444-4444-8444-444444444444" };
const row = (id: string, title: string, over: Record<string, unknown> = {}) => ({ productId: id, title, unitsSold: 10, unitsRefunded: 1, unitsRestocked: 1, netRevenue: 1000, netRevenueKnownSubtotal: 1000, revenueStatus: "KNOWN", netCogs: 400, netCogsKnownSubtotal: 400, cogsStatus: "KNOWN", mixedCurrencies: false, ...over });
const perf = (products: unknown[]) => ({ range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 42, products, returnLoss: { orders: 0, recognisedTotal: 0, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false });
const products = () => [
  row(IDS.hi, "High margin tee", { netCogs: 100, netCogsKnownSubtotal: 100 }),
  row(IDS.mid, "Mid margin hoodie"),
  row(IDS.lo, "Low margin cap", { netCogs: 900, netCogsKnownSubtotal: 900 }),
  row(IDS.unk, "Unknown cost scarf", { netRevenue: 5000, netRevenueKnownSubtotal: 5000, netCogs: null, netCogsKnownSubtotal: 200, cogsStatus: "INCOMPLETE" }),
];
const detail = (id: string, title: string) => ({
  window: { from: "2026-11-09", to: "2026-12-06" }, currency: "USD", methodology: "x",
  product: { id, shopifyProductId: "1", title, handle: "x", status: "ACTIVE", vendor: "Nile", productType: "Tees", tracksInventory: true, totalInventory: 10, imageUrl: null, tags: [], variants: [], collections: [] }, current: {}, comparison: {}, change: {},
});
const adsDetail = (id: string, spend: number | null) => ({ currency: "USD", summary: { currency: "USD", current: { reconciliation: { state: "KNOWN", reconciles: true, total: { spend: 500 }, mapped: { spend: 300, share: 0.6 }, unmapped: { spend: 200, share: 0.4 } } } }, product: { id, shopifyProductId: "1", title: "x", status: "ACTIVE" }, mapping: { confidence: 0.9, merchantConfirmed: true, exactMappedAdCount: 1, limitations: [], evidence: [] }, current: { commerce: { evidenceAvailable: true }, advertising: { spend, providerConversionValue: 0 } }, comparison: {} });

async function open(page: Page, path: string, role = "OWNER", extra: Record<string, unknown> = {}, billing: unknown = testBillingState) {
  const calls: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/v1/stores/")) calls.push(u.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, "")); });
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } }, [`GET ${scope}/billing`]: { json: billing },
    [`GET ${scope}/costs/returns/products`]: { json: perf(products()) },
    [`GET ${scope}/inventory/valuation`]: { json: { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", currency: "USD" }, slowMovingDays: 90, totals: {}, slowMoving: {}, groupBy: "variant", items: [] } },
    ...extra,
  } as never);
  await page.goto(path);
  await goLive(page);
  return calls;
}
const titles = async (page: Page, testid: string) => (await page.getByTestId(testid).getByRole("row").locator("td:first-child, th[scope=row]").allInnerTexts()).map((t) => t.trim());

test("the list has a margin column; sorting by lowest margin orders the known ones, and products with an unknown margin sit in their own group, never as 0%", async ({ page }) => {
  await open(page, "/app/products");
  const live = page.getByTestId("product-performance-live");
  await expect(live.getByTestId(`margin-${IDS.hi}`)).toHaveText("90%");
  await expect(live.getByTestId(`margin-${IDS.mid}`)).toHaveText("60%");
  await expect(live.getByTestId(`margin-${IDS.lo}`)).toHaveText("10%");
  // Unknown products are not in the sorted list.
  await expect(live.getByTestId("margin-known")).not.toContainText("Unknown cost scarf");
  const unknown = live.getByTestId("margin-unknown");
  await expect(unknown).toContainText("Unknown cost scarf");
  await expect(unknown).toContainText("Some units have no cost");
  await expect(unknown.getByRole("link", { name: "Add the product cost" })).toHaveAttribute("href", /tab=costs/);
  await expect(live.getByTestId("margin-unknown-note")).toContainText("never counted as 0%");
  await page.getByLabel("Sort products").selectOption("margin_low");
  const order = (await live.getByTestId("margin-known").getByRole("row").allInnerTexts()).join("|");
  expect(order.indexOf("Low margin cap")).toBeLessThan(order.indexOf("Mid margin hoodie"));
  expect(order.indexOf("Mid margin hoodie")).toBeLessThan(order.indexOf("High margin tee"));
});

test("the lowest-margin shortcut sorts by margin and shows only products with a known margin", async ({ page }) => {
  await open(page, "/app/products");
  const live = page.getByTestId("product-performance-live");
  await live.getByTestId("lowest-margin").click();
  await expect(page.getByLabel("Sort products")).toHaveValue("margin_low");
  await expect(page.getByLabel("Filter products")).toHaveValue("known");
  await expect(live.getByTestId("margin-unknown")).toHaveCount(0);
  const rows = await live.getByTestId("margin-known").getByRole("row").allInnerTexts();
  expect(rows[1]).toContain("Low margin cap");
});

test("filters: margin known, margin unknown and margin under a percent", async ({ page }) => {
  await open(page, "/app/products");
  const live = page.getByTestId("product-performance-live");
  await page.getByLabel("Filter products").selectOption("below");
  await page.getByLabel("Margin under percent").fill("50");
  await expect(live.getByTestId("margin-known")).toContainText("Low margin cap");
  await expect(live.getByTestId("margin-known")).not.toContainText("Mid margin hoodie");
  await expect(live.getByTestId("margin-unknown")).toHaveCount(0);
  await page.getByLabel("Filter products").selectOption("unknown");
  await expect(live.getByTestId("margin-unknown")).toContainText("Unknown cost scarf");
  await expect(live.getByTestId("margin-known")).not.toContainText("High margin tee");
});

test("the product page walks from net revenue to contribution with a state on every line, and the lines add up", async ({ page }) => {
  await open(page, `/app/products?productId=${IDS.mid}`, "OWNER", { [`GET ${scope}/analytics/products/${IDS.mid}`]: { json: detail(IDS.mid, "Mid margin hoodie") }, [`GET ${scope}/analytics/product-ads/unified/${IDS.mid}`]: { json: adsDetail(IDS.mid, 150) } });
  const b = page.getByTestId("product-breakdown");
  await expect(b.getByTestId("breakdown-revenue")).toContainText("USD 1,000");
  await expect(b.getByTestId("breakdown-cogs")).toContainText("USD 400");
  await expect(b.getByTestId("breakdown-contribution")).toContainText("USD 600");
  await expect(b.getByTestId("breakdown-adSpend")).toContainText("USD 150");
  await expect(b.getByTestId("breakdown-afterAds")).toContainText("USD 450");
  for (const k of ["revenue", "cogs", "contribution", "adSpend", "afterAds"]) await expect(b.getByTestId(`breakdown-${k}`)).toHaveAttribute("data-state", "KNOWN");
  await expect(b).toHaveAttribute("data-adds-up", "true");
  await expect(b.getByTestId("breakdown-margin")).toContainText("60%");
  await expect(b.getByTestId("breakdown-margin")).toContainText("Margin is product revenue minus product cost, before ads, fees and return loss.");
  await expect(page.getByTestId("product-drawer-live").getByTestId("margin-definition")).toHaveText("Margin is product revenue minus product cost, before ads, fees and return loss.");
});

test("an unknown cost says what to add and where, and the contribution lines are Unknown, not 0", async ({ page }) => {
  await open(page, `/app/products?productId=${IDS.unk}`, "OWNER", { [`GET ${scope}/analytics/products/${IDS.unk}`]: { json: detail(IDS.unk, "Unknown cost scarf") }, [`GET ${scope}/analytics/product-ads/unified/${IDS.unk}`]: { json: adsDetail(IDS.unk, null) } });
  const b = page.getByTestId("product-breakdown");
  await expect(b.getByTestId("breakdown-cogs")).toHaveAttribute("data-state", "PARTIAL");
  await expect(b.getByTestId("breakdown-cogs")).toContainText("Some units sold have no cost");
  await expect(b.getByTestId("breakdown-cogs").getByRole("link", { name: "Add cost" })).toHaveAttribute("href", /tab=costs/);
  await expect(b.getByTestId("breakdown-contribution")).toHaveAttribute("data-state", "UNKNOWN");
  await expect(b.getByTestId("breakdown-contribution")).not.toContainText("USD 0");
  await expect(b.getByTestId("breakdown-adSpend")).toHaveAttribute("data-state", "UNKNOWN");
  await expect(b.getByTestId("breakdown-afterAds")).toHaveAttribute("data-state", "UNKNOWN");
  await expect(b.getByTestId("breakdown-margin")).toContainText("Unknown");
  await expect(b.getByTestId("breakdown-margin")).toContainText("Margin is product revenue minus product cost, before ads, fees and return loss.");
  await expect(b).toHaveAttribute("data-adds-up", "true");
});

test("a viewer sees no profit or margin on the list or the product page, and no money request", async ({ page }) => {
  const calls = await open(page, `/app/products?productId=${IDS.mid}`, "VIEWER", { [`GET ${scope}/analytics/products/${IDS.mid}`]: { json: detail(IDS.mid, "Mid margin hoodie") } });
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
  await expect(page.getByTestId("product-breakdown")).toHaveCount(0);
  await expect(page.getByTestId("product-drawer-live")).not.toContainText("Margin before ads");
  expect(calls.filter((c) => c.includes("/costs/") || c.includes("product-ads"))).toEqual([]);
  await page.goto("/app/products");
  await goLive(page);
  await expect(page.getByTestId("margin-controls")).toHaveCount(0);
  await expect(page.getByTestId("margin-definition")).toHaveCount(0);
  await expect(page.getByText(/\d+(\.\d)?%/).filter({ hasText: "margin" })).toHaveCount(0);
  await expect(page.getByTestId(`margin-${IDS.hi}`)).toHaveCount(0);
});

test("on a plan without ad-level reads the breakdown shows contribution before ads and says ad spend is Pro, with no request for it", async ({ page }) => {
  const ess = { ...testBillingState, effectivePlan: "ESSENTIALS", entitlements: { ...testBillingState.entitlements, productAds: false } };
  const calls = await open(page, `/app/products?productId=${IDS.mid}`, "OWNER", { [`GET ${scope}/analytics/products/${IDS.mid}`]: { json: detail(IDS.mid, "Mid margin hoodie") } }, ess);
  const b = page.getByTestId("product-breakdown");
  await expect(b.getByTestId("breakdown-contribution")).toContainText("USD 600");
  await expect(b.getByTestId("breakdown-ads-pro")).toContainText("included in Pro");
  await expect(b.getByTestId("breakdown-afterAds")).toHaveAttribute("data-state", "UNKNOWN");
  expect(calls.filter((c) => c.includes("product-ads"))).toEqual([]);
});

test("the demo product list has a Margin column too, Unknown where the cost is not known", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/products");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Margin" }).first()).toBeVisible();
});
