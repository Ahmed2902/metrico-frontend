import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Orders in the new look: the same summary on sample and real data, for the dates in the header. */
const scope = "/v1/stores/store_test_1";
const na = { state: "NEEDS_COURIER", message: "x" };
const overview = { range: { from: "2026-11-23", to: "2026-12-22", timezone: "UTC" }, courierMode: "none", shopify: { orders: 100, unfulfilled: 20, partiallyFulfilled: 5, fulfilled: 65, other: 2, unknown: 0, cancelled: 8, refunded: 6, partiallyRefunded: 3, timeToFulfil: na }, courier: { deliveryRate: na, refusalRate: na, returnToOriginRate: na, averageDeliveryDays: na, outcomes: null } };
const metric = (value: number | null) => ({ value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null });
const order = (n: number) => ({ id: `o${n}`, shopifyOrderId: `g${n}`, name: `#10${n}`, shopifyCreatedAt: "2026-12-03T10:00:00.000Z", processedAt: null, cancelledAt: null, cancelReason: null, sourceName: "web", isTest: false, currencyCode: "USD", presentmentCurrencyCode: null, displayFinancialStatus: "PAID", displayFulfillmentStatus: "FULFILLED", currentSubtotalAmount: "900.00", currentShippingAmount: "50.00", currentTotalDiscountsAmount: "0.00", currentTotalTaxAmount: "0.00", currentTotalAmount: "950.00", discountCodes: [], lineItemCount: 2, orderedQuantity: 3, currentQuantity: 3, refundCount: 0, refundedAmount: "0" });
async function live(page: Page, urls: string[] = [], over: Record<string, unknown> = {}) {
  const log = (json: unknown) => (r: { url(): string }) => { urls.push(r.url()); return { json }; };
  await setupApproved(page, {
    [`GET ${scope}/delivery/overview`]: log(overview),
    [`GET ${scope}/business-performance/money`]: log({ metrics: { netRevenue: metric(82000), aov: metric(null) } }),
    [`GET ${scope}/costs/payment-fees/gateways`]: log({ gateways: [{ gatewayName: "Cash on delivery", orders: 70 }, { gatewayName: "Paymob", orders: 30 }] }),
    [`GET ${scope}/tracking/attribution`]: log({ firstParty: { sources: [{ key: "meta", label: "Meta ads", orders: 40, share: 57 }, { key: "direct", label: "Direct", orders: 30, share: 43 }], states: { attributed: 40, directOnly: 30, noTouches: 12, noEvidence: 0 } } }),
    [`GET ${scope}/integrations/shopify/orders`]: log({ items: [1, 2, 3, 4].map(order), page: 1, limit: 25, total: 100 }),
    ...over,
  } as never);
  await page.goto("/app/orders?days=30");
  await goLive(page);
  await expect(page.getByTestId("orders-summary")).toBeVisible();
}

test("real orders have the same summary, and a refunded order is not counted twice", async ({ page }) => {
  await live(page);
  const kpis = page.getByTestId("orders-kpis");
  await expect(kpis).toContainText("100");
  await expect(kpis).toContainText("USD 82,000");
  await expect(kpis).toContainText("Delivery assumed: no courier connected");
  await expect(kpis.locator(".mx-kpi", { hasText: "Average order value" })).toContainText("Unknown");
  const summary = page.getByTestId("orders-summary");
  const parts = await summary.locator(".mx-gauge-legend li strong").allTextContents();
  expect(parts.reduce((s, p) => s + Number(p), 0)).toBe(100);
  await expect(page.getByTestId("orders-status-note")).toHaveText("Of these orders, 6 refunded and 3 partly refunded.");
  await expect(summary).toContainText("70 · 70%");
  await expect(summary).toContainText("Meta ads");
  await expect(summary).toContainText("12 orders have no known source.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("the dates in the header drive the summary and the list", async ({ page }) => {
  const urls: string[] = [];
  await live(page, urls);
  await expect(page.getByTestId("orders-pager")).toBeVisible();
  urls.length = 0;
  await page.getByRole("button", { name: "Last 7 days" }).click();
  await expect(page).toHaveURL(/days=7/);
  for (const path of ["/delivery/overview", "/business-performance/money", "/payment-fees/gateways", "/attribution", "/shopify/orders"]) await expect.poll(() => urls.filter((u) => u.includes(path) && u.includes("from=")).length, { message: path }).toBeGreaterThan(0);
  const from = (path: string) => new URL(urls.filter((u) => u.includes(path)).at(-1)!).searchParams.get("from")!;
  expect(from("/payment-fees/gateways")).toBe(from("/delivery/overview"));
});

test("a part that cannot be read says so and the rest still shows", async ({ page }) => {
  await live(page, [], { [`GET ${scope}/tracking/attribution`]: { status: 500, json: { error: { code: "X", message: "boom" } } } });
  const summary = page.getByTestId("orders-summary");
  await expect(summary).toContainText("This could not be read. Refresh to try again.");
  await expect(summary).toContainText("Cash on delivery");
  await expect(summary).not.toContainText("boom");
});

test("the sample summary follows the dates too", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders?days=30");
  const first = page.getByTestId("orders-kpis").locator(".mx-kpi-value").first();
  const month = Number((await first.innerText()).replace(/\D/g, ""));
  await page.getByRole("button", { name: "Last 7 days" }).click();
  await expect.poll(async () => Number((await first.innerText()).replace(/\D/g, ""))).toBeLessThan(month);
});
