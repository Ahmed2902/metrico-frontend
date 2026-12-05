import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

function dashboard(days: number) {
  const windows: Record<number, { current: { from: string; to: string }; comparison: { from: string; to: string } }> = {
    7: {
      current: { from: "2026-09-14", to: "2026-09-20" },
      comparison: { from: "2026-09-07", to: "2026-09-13" },
    },
    30: {
      current: { from: "2026-08-22", to: "2026-09-20" },
      comparison: { from: "2026-07-23", to: "2026-08-21" },
    },
    90: {
      current: { from: "2026-06-23", to: "2026-09-20" },
      comparison: { from: "2026-03-25", to: "2026-06-22" },
    },
  };
  const window = windows[days] ?? windows[30]!;
  const commerce = {
    orders: days,
    units: days + 3,
    orderValue: days * 100,
    refunds: days * 2,
    netOrderValue: days * 98,
    discounts: 0,
    aov: 98,
    newOrders: Math.max(1, Math.floor(days * 0.6)),
    returningOrders: Math.max(1, Math.floor(days * 0.4)),
    unknownCustomerOrders: 0,
  };
  const meta = {
    spend: days * 10,
    impressions: days * 1_000,
    clicks: days * 30,
    purchases: days,
    purchaseValue: days * 80,
    providerRoas: 8,
    cpa: 10,
    ctr: 0.03,
    cpc: 0.33,
    cpm: 10,
    averageDailyFrequency: null,
  };

  return {
    overview: {
      window: { days, ...window },
      currency: "USD",
      methodology: {
        commerce: "SHOPIFY_ORDERS",
        productEconomics: "SHOPIFY_PRODUCTS",
        advertising: "META_PROVIDER",
        blendedMer: "STORE_CURRENCY_ONLY",
        profitLabel: "CONTRIBUTION_AFTER_ADS",
      },
      commerce: { current: commerce, comparison: commerce, change: Object.fromEntries(Object.keys(commerce).map((key) => [key, 0])) },
      profitability: {
        current: { netProductRevenue: days * 98, cogs: days * 30, costCoverage: 1, contributionBeforeAds: days * 68, adSpend: days * 10, contributionAfterAds: days * 58 },
        comparison: { netProductRevenue: days * 98, cogs: days * 30, costCoverage: 1, contributionBeforeAds: days * 68, adSpend: days * 10, contributionAfterAds: days * 58 },
        change: { netProductRevenue: 0, cogs: 0, costCoverage: 0, contributionBeforeAds: 0, adSpend: 0, contributionAfterAds: 0 },
        excludedMetaCurrencies: [],
      },
      advertising: [{ currency: "USD", current: meta, comparison: meta, change: Object.fromEntries(Object.keys(meta).map((key) => [key, key === "averageDailyFrequency" ? null : 0])) }],
      blended: { current: { mer: 9.8, metaSpend: days * 10 }, comparison: { mer: 9.8, metaSpend: days * 10 }, change: { mer: 0, metaSpend: 0 } },
      availability: {
        shopify: {
          connected: true,
          lastSyncedAt: "2026-09-20T09:00:00.000Z",
          lastStoreSyncedAt: "2026-09-20T09:00:00.000Z",
          fullOrderHistoryAuthorized: true,
          fullOrderHistory: true,
          orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 100, recordsWritten: 100, finishedAt: "2026-09-20T09:00:00.000Z", fullCoverageVerified: true },
        },
        meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-20T09:00:00.000Z" },
        inventoryMode: "TRUSTED",
      },
    },
    sections: {
      intelligence: { available: true, data: { evaluatedAt: "2026-09-20T09:00:00.000Z", highPriorityCount: 0, recommendations: [] } },
      inventory: { available: true, data: { inventoryMode: "TRUSTED", items: [] } },
      recentOrders: { available: true, data: [] },
      topProducts: {
        available: true,
        data: [{ product: { id: "product_1", title: `Period ${days} Hero` }, orderCount: days, netUnits: days + 2, netRevenue: days * 70 }],
      },
      performance: {
        available: true,
        data: {
          window: { days, ...window },
          methodology: { commerceDate: "SHOPIFY", advertisingDate: "META", currency: "STORE_CURRENCY_ONLY", mer: "SHOPIFY_DIVIDED_BY_META" },
          granularity: "DAY",
          currency: "USD",
          advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
          excludedMetaCurrencies: [],
          alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
          summary: { commerce, advertising: meta, blended: { mer: 9.8 } },
          points: [{ date: window.current.to, commerce, advertising: meta, blended: { mer: 9.8 } }],
        },
      },
    },
  };
}

test("Home period selector reloads the complete dashboard range and updates range-aware summaries", async ({ page }) => {
  const requestedDays: number[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": (request) => {
      const days = Number(new URL(request.url()).searchParams.get("days") ?? 30);
      requestedDays.push(days);
      return { json: dashboard(days) };
    },
  });

  await page.goto("/app/overview/classic");
  await expect(page.getByRole("heading", { name: "Know what changed before you decide what to do." })).toBeVisible();
  const period = page.getByLabel("Analytics period");
  await expect(period).toHaveValue("LAST_30");
  await expect(page.getByText("Period 30 Hero", { exact: true })).toBeVisible();
  const revenueCard = page.getByRole("region", { name: "Business performance summary" }).getByRole("article").filter({ has: page.getByText("Shopify net revenue", { exact: true }) });
  await expect(revenueCard).toContainText("$2,940.00");
  await expect.poll(() => requestedDays).toEqual([30]);

  const summary = page.locator(".page-header-copy");
  await period.selectOption("LAST_7");
  await expect.poll(() => requestedDays).toEqual([30, 7]);
  await expect(page.getByText("Period 7 Hero", { exact: true })).toBeVisible();
  await expect(summary).toContainText("Last 7 days");

  await period.selectOption("LAST_90");
  await expect.poll(() => requestedDays).toEqual([30, 7, 90]);
  await expect(page.getByText("Period 90 Hero", { exact: true })).toBeVisible();
  await expect(summary).toContainText("Last 90 days");
});
