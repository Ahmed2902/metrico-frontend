import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Money > Business performance on real data: revenue by state and expected revenue by order date, in the same layout as the demo store. */
const scope = "/v1/stores/store_test_1";
const line = (amount: number | null) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? "UNKNOWN" : "KNOWN", coverage: null, sources: [], notes: [] });
const statement = () => ({
  orders: 40, revenue: { grossSales: line(1), discounts: line(0), refunds: line(0), netRevenue: line(1), shippingCharged: line(0) },
  costs: { cogs: line(0), shippingCost: line(0), paymentFees: line(0), returnLoss: line(0), otherCosts: { ...line(0), byCategory: {} } },
  shippingProfitLoss: line(0), contributionBeforeAds: line(1), adSpend: { ...line(0), byChannel: { META: line(0), TIKTOK: line(0), GOOGLE_ADS: line(0) } }, contributionAfterAds: line(1), fixedCosts: line(0), oneOffExpenses: line(0), netProfit: line(1),
});
const money = { range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, groupBy: "week", currency: "USD", courier: { connected: false, mode: "NO_COURIER", refusedOrderLosses: { state: "UNKNOWN", message: "m" } }, orders: { total: 40, cancelled: 0, otherCurrency: 0, counted: 40 }, buckets: [{ from: "2026-11-02", to: "2026-11-08", statement: statement() }], total: statement(), comparison: null, dataQuality: [] };
const bucket = (date: string, expected: number, unknown = 0) => ({ date, byState: { ASSUMED: { orders: 3, amount: expected, unknownAmountOrders: unknown } }, expectedAmount: expected, expectedUnknownAmountOrders: unknown });
const perf = (over: Record<string, unknown> = {}) => ({
  contractVersion: 1, stateLabels: { ASSUMED: "Assumed", DELIVERED: "Courier-confirmed" }, courier: null, reconciliation: null,
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, currency: "USD",
  orders: { total: 46, demandEligible: 40, demandUnknown: 0, excludedTest: 4, otherCurrency: 2 },
  revenue: { byState: { ASSUMED: { orders: 36, amount: 9200, unknownAmountOrders: 0 }, EXCLUDED: { orders: 4, amount: 300, unknownAmountOrders: 0 } }, expected: { amount: 9200, unknownAmountOrders: 0 } },
  series: { event: [], cohort: [bucket("2026-11-30", 3000), bucket("2026-12-01", 2500), bucket("2026-12-02", 3700)] }, ...over,
});

async function open(page: Page, answer: () => { status?: number; json: unknown }) {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: { json: money }, [`GET ${scope}/business-performance`]: answer } as never);
  await page.goto("/app/money?tab=performance");
  await goLive(page);
}

test("revenue by state, the share bar and expected revenue by order date come from the store, not 'not available'", async ({ page }) => {
  await open(page, () => ({ json: perf() }));
  const box = page.getByTestId("business-performance-live");
  await expect(box).toBeVisible();
  await expect(page.getByText("Not available for live data yet")).toHaveCount(0);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(box.locator(".mx-kpi", { hasText: "Expected revenue" })).toContainText("USD 9,200");
  await expect(box.locator(".mx-kpi", { hasText: "Test orders left out" })).toContainText("4");
  await expect(box.locator(".mx-kpi", { hasText: "Orders in another currency" })).toContainText("2");
  const table = box.getByTestId("revenue-by-state");
  await expect(table.locator('tr[data-state="ASSUMED"]')).toContainText("USD 9,200");
  await expect(table.locator('tr[data-state="ASSUMED"]')).toContainText("Counted from the Shopify order date");
  await expect(table.locator('tr[data-state="EXCLUDED"]')).toContainText("Test, cancelled or returned orders.");
  await expect(table.locator('tr[data-state="DELIVERED"]')).toHaveCount(0);
  await expect(box.getByRole("heading", { name: "Expected revenue by order date" })).toBeVisible();
  await expect(box).toContainText("No courier is connected, so revenue is Assumed");
});

test("an amount nobody knows is Unknown with the order count, never 0", async ({ page }) => {
  await open(page, () => ({ json: perf({ revenue: { byState: { ASSUMED: { orders: 5, amount: 0, unknownAmountOrders: 5 }, UNKNOWN: { orders: 2, amount: 0, unknownAmountOrders: 2 } }, expected: { amount: 0, unknownAmountOrders: 5 } } }) }));
  const box = page.getByTestId("business-performance-live");
  await expect(box.locator(".mx-kpi", { hasText: "Expected revenue" })).toContainText("Unknown");
  await expect(box.getByTestId("revenue-by-state").locator('tr[data-state="ASSUMED"]').locator("[data-value-state='unknown']")).toHaveText("Unknown");
  await expect(box.getByTestId("revenue-by-state").locator('tr[data-state="ASSUMED"]')).not.toContainText("USD 0");
});

test("a partly known state says how many orders are not included", async ({ page }) => {
  await open(page, () => ({ json: perf({ revenue: { byState: { ASSUMED: { orders: 36, amount: 8000, unknownAmountOrders: 3 } }, expected: { amount: 8000, unknownAmountOrders: 3 } } }) }));
  const row = page.getByTestId("revenue-by-state").locator('tr[data-state="ASSUMED"]');
  await expect(row).toContainText("USD 8,000");
  await expect(row).toContainText("3 orders have no amount and are not included.");
});

test("a failed read shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, () => (fail ? { status: 500, json: { message: "Could not read performance", code: "INTERNAL" } } : { json: perf() }));
  await expect(page.getByText("Could not load business performance")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("business-performance-live")).toBeVisible();
});
