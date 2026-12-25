import { expect, test, type Page } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { financeBody } from "./helpers/finance-live-fixture";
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

for (const on of [true, false]) test(`Orders: average order value ${on ? "says VAT is included" : "says nothing about VAT"}`, async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "sales-without-tax": on } } } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await expect(page.getByText("Average order value").first()).toBeVisible();
  await expect(page.getByText("VAT and shipping included")).toHaveCount(on ? 1 : 0);
});
