import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";
import { openAdsMore } from "./helpers/ads-more";

/* AHM-289 How it adds up on Home, and AHM-290 platform against store against courier on Ads, on real data. */
const scope = "/v1/stores/store_test_1";
const explain = (over: Record<string, unknown> = {}) => ({
  metric: "netProfit", label: "Net profit", formula: "Net sales, minus cost of goods, shipping, fees, ad spend and fixed costs.", unit: "AMOUNT", currency: "USD", value: 2900, state: "MEASURED", courierConnected: false,
  inputs: [
    { key: "netRevenue", label: "Net sales", sign: 1, amount: 9200, knownAmount: 9200, state: "KNOWN", sources: ["SHOPIFY"], screen: "MONEY", coverage: null },
    { key: "cogs", label: "Cost of goods", sign: -1, amount: 3100, knownAmount: 3100, state: "KNOWN", sources: ["SHOPIFY"], screen: "COSTS", coverage: { known: 36, total: 40 } },
    { key: "paymentFees", label: "Payment fees", sign: -1, amount: null, knownAmount: 0, state: "UNKNOWN", sources: [], screen: "COSTS", coverage: null },
    { key: "orders", label: "Orders", sign: 0, amount: 40, knownAmount: 40, state: "KNOWN", sources: [], screen: "HOME", coverage: null },
  ],
  missing: [{ key: "paymentFees", label: "Payment fees", reason: "No fee rule for Cash on delivery." }], addsUp: { computed: 2900, headline: 2900, matches: true }, ...over,
});

async function openHome(page: Page, routes: Record<string, unknown>) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    ...routes,
  } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByTestId("how-it-adds-up")).toBeVisible();
}

test.beforeEach(({ page }) => openAdsMore(page));

test("the side panel gives the formula, each input with its sign and where to fix it, and what is missing", async ({ page }) => {
  const asked: string[] = [];
  await openHome(page, { [`GET ${scope}/business-performance/explain/netProfit`]: (r: { url(): string }) => { asked.push(r.url()); return { json: explain() }; } });
  await page.getByRole("button", { name: "Net profit" }).click();
  const panel = page.getByTestId("explain-panel");
  await expect(panel.getByTestId("explain-value")).toHaveText("USD 2,900");
  await expect(panel.getByTestId("explain-formula")).toContainText("Net sales, minus cost of goods");
  const rows = panel.getByTestId("explain-inputs").locator("tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toContainText("+ Net sales");
  await expect(rows.nth(1)).toContainText("− Cost of goods");
  await expect(rows.nth(1).getByRole("link", { name: "Costs" })).toHaveAttribute("href", /settings\?tab=costs/);
  await expect(rows.nth(2)).toContainText("Unknown");
  await expect(rows.nth(3)).toContainText("(reference)");
  await expect(panel.getByTestId("explain-missing")).toContainText("No fee rule for Cash on delivery.");
  await expect(panel.getByTestId("explain-adds-up")).toContainText("add up");
  expect(asked[0]).toContain("/explain/netProfit");
});

test("a ratio reads as x, and an unavailable metric says so", async ({ page }) => {
  await openHome(page, {
    [`GET ${scope}/business-performance/explain/roas`]: { json: explain({ metric: "roas", label: "ROAS", unit: "RATIO", value: 2.5, inputs: [], missing: [], addsUp: null }) },
    [`GET ${scope}/business-performance/explain/deliveryRate`]: { json: explain({ metric: "deliveryRate", label: "Delivery rate", unit: "PERCENT", value: null, inputs: [], missing: [], unavailable: "Connect a courier to see this.", addsUp: null }) },
  });
  await page.getByRole("button", { name: "ROAS", exact: true }).click();
  await expect(page.getByTestId("explain-value")).toHaveText("2.50x");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delivery rate" }).click();
  await expect(page.getByTestId("explain-value")).toHaveText("Unknown");
  await expect(page.getByTestId("explain-panel")).toContainText("Connect a courier to see this.");
});

const cmp = (over: Record<string, unknown> = {}) => ({
  platform: { orders: 30, revenue: 2400 }, store: { orders: 12, revenue: 1500 }, delivered: { state: "NO_COURIER", message: "Connect a courier to see this.", orders: null, revenue: null },
  platformOverStorePercent: { orders: 150, revenue: 60 }, storeOverDeliveredPercent: { orders: null, revenue: null }, decisionsUse: "Decisions use the store column, not the platform's.", ...over,
});
test("platform, store and courier side by side; without a courier the delivered column is the message", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/ads/overview`]: { json: { contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", state: "OK", blocked: null, spend: { amount: 800, knownAmount: 800, state: "KNOWN", coverage: { known: 1, total: 1 }, matchesMoneyLine: true }, channels: [{ ...channel("META", "Meta"), comparison: cmp() }], firstParty: { orders: 10, ordersWithEvidence: 6, coverage: 0.6, note: "n" }, labels: { googleAds: "Google Ads" } } }, [`GET ${scope}/ads/campaigns`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } } } } as never);
  await page.goto("/app/ads");
  await goLive(page);
  const card = page.getByTestId("platform-vs-store");
  await expect(card).toContainText("30 orders");
  await expect(card).toContainText("12 orders");
  await expect(card.getByTestId("no-courier-META")).toHaveText("Connect a courier to see this.");
  await expect(card).toContainText("60%");
  await expect(card.getByTestId("decisions-use")).toContainText("Decisions use the store column");
  await expect(card.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});
