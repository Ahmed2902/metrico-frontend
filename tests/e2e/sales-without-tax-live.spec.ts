import { expect, test, type Page } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { financeBody } from "./helpers/finance-live-fixture";
import { money as homeMoney } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";

/* Sales without VAT (backend docs/SALES_WITHOUT_TAX.md): the server takes the VAT inside prices out of sales and sends it as its own line. */
const known = (amount: number) => ({ amount, knownAmount: amount, state: "KNOWN", coverage: { known: 5, total: 5 }, sources: ["SHOPIFY_TAX_LINES"], notes: [] });
async function money(page: Page, withVat: boolean) {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: (r: { url: () => string }) => {
    const body = financeBody("known", new URL(r.url()).searchParams.get("groupBy") ?? "day") as { total: { revenue: Record<string, unknown>; taxCollected?: unknown }; buckets: { statement: { revenue: Record<string, unknown> } }[] };
    if (withVat) { body.total.revenue.taxInPrices = known(4520); body.total.taxCollected = known(5100); for (const b of body.buckets) b.statement.revenue.taxInPrices = known(1130); }
    return { json: body };
  } } as never);
  await page.goto("/app/finance?days=30");
  await goLive(page);
  await expect(page.getByTestId("money-kpis")).toBeVisible();
}

test("Money takes VAT out on its own line, and says what was collected", async ({ page }) => {
  await money(page, true);
  const row = page.getByTestId("waterfall").locator('[data-step="vat"]');
  await expect(row).toContainText("VAT collected from customers");
  await expect(row).toContainText("4,520");
  await expect(page.getByTestId("vat-collected")).toContainText("5,100");
  await expect(page.getByTestId("vat-collected")).toContainText("All VAT customers paid, shipping included");
  await expect(page.getByTestId("vat-collected")).toContainText("not taken off again");
  // A larger figure than the line that is taken off, so it never carries the same name.
  await expect(page.getByTestId("vat-collected")).not.toContainText("VAT collected from customers");
  await expect(page.getByTestId("money-table").getByRole("columnheader", { name: "VAT" })).toBeVisible();
});

test("without the switch nothing about VAT shows on Money", async ({ page }) => {
  await money(page, false);
  await expect(page.locator('[data-step="vat"]')).toHaveCount(0);
  await expect(page.getByTestId("vat-collected")).toHaveCount(0);
  await expect(page.getByTestId("money-table").getByRole("columnheader", { name: "VAT" })).toHaveCount(0);
});

// Order value leaves VAT and shipping out like sales do, so there is nothing to add to it.
for (const on of [true, false]) test(`Orders: average order value has no VAT note (${on ? "sales without VAT" : "switch off"})`, async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "sales-without-tax": on } } } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await expect(page.getByText("Average order value").first()).toBeVisible();
  await expect(page.getByText("VAT and shipping included")).toHaveCount(0);
});

/* Home's "Gross to net sales" rows come from Money's metrics. With the switch on they either hold the VAT or say that it is taken out. */
const metric = (value: number) => ({ value, knownValue: value, state: "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: [], coverage: null });
for (const [name, on, vat] of [["with the VAT figure", true, true], ["before the server sends it", true, false], ["with the switch off", false, false]] as const) test(`Home gross to net, ${name}`, async ({ page }) => {
  const metrics = { grossSales: metric(10000), discounts: metric(500), refunds: metric(300), netRevenue: metric(vat ? 8070 : 9200), ...(vat ? { taxInPrices: metric(1130) } : {}) };
  await setupApproved(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "sales-without-tax": on } } }, [`GET ${scope}/business-performance/money`]: { json: homeMoney({ metrics }) } } as never);
  await page.goto("/app/overview");
  await goLive(page);
  const card = page.locator(".mx-card").filter({ has: page.getByRole("heading", { name: "Gross to net sales" }) });
  await page.getByRole("button", { name: /sales detail/i }).first().click().catch(() => {});
  await expect(card).toContainText("Gross sales");
  if (vat) await expect(card).toContainText("VAT collected from customers");
  else await expect(card).not.toContainText("VAT collected from customers");
  if (on && !vat) await expect(card.getByTestId("home-vat-note")).toHaveText("VAT is taken out of net sales.");
  else await expect(card.getByTestId("home-vat-note")).toHaveCount(0);
});

test("the demo store follows the same rule: with VAT taken out, Home says so", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "sales-without-tax": true } } } } as never);
  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { name: "Gross to net sales" })).toBeVisible();
  await expect(page.getByTestId("home-vat-note")).toHaveText("VAT is taken out of net sales.");
});
