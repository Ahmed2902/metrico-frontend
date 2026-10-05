import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const storePrefix = "/v1/stores/store_test_1/";

const metrics = {
  orders: 2,
  units: 3,
  orderValue: 120,
  refunds: 0,
  netOrderValue: 120,
  discounts: 0,
  aov: 60,
  newOrders: 1,
  returningOrders: 1,
  unknownCustomerOrders: 0,
};

const reportFixture = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-08", to: "2026-09-06" },
      comparison: { from: "2026-07-09", to: "2026-08-07" },
    },
    currency: "USD",
    methodology: {
      commerce: "SHOPIFY_CURRENT_ORDER_VALUE_BY_ORDER_COHORT",
      productEconomics: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
      advertising: "META_PROVIDER_ATTRIBUTION_GROUPED_BY_CURRENCY",
      blendedMer: "SHOPIFY_CURRENT_ORDER_VALUE_DIVIDED_BY_SAME_CURRENCY_META_SPEND",
      profitLabel: "CONTRIBUTION_AFTER_ADS_NOT_NET_PROFIT",
    },
    commerce: {
      current: metrics,
      comparison: metrics,
      change: Object.fromEntries(Object.keys(metrics).map((key) => [key, 0])),
    },
    profitability: {
      current: {
        netProductRevenue: 120,
        cogs: 60,
        costCoverage: 1,
        contributionBeforeAds: 60,
        adSpend: 20,
        contributionAfterAds: 40,
      },
      comparison: {
        netProductRevenue: 120,
        cogs: 60,
        costCoverage: 1,
        contributionBeforeAds: 60,
        adSpend: 20,
        contributionAfterAds: 40,
      },
      change: {
        netProductRevenue: 0,
        cogs: 0,
        costCoverage: 0,
        contributionBeforeAds: 0,
        adSpend: 0,
        contributionAfterAds: 0,
      },
      excludedMetaCurrencies: [],
    },
    advertising: [],
    blended: {
      current: { mer: 6, metaSpend: 20 },
      comparison: { mer: 6, metaSpend: 20 },
      change: { mer: 0, metaSpend: 0 },
    },
    availability: {
      shopify: {
        connected: true,
        lastSyncedAt: "2026-09-06T22:00:00.000Z",
        lastStoreSyncedAt: "2026-09-06T22:00:00.000Z",
        fullOrderHistoryAuthorized: true,
        fullOrderHistory: true,
        orderHistory: {
          authorization: "ALL_ORDERS",
          syncReady: true,
          latestAttemptStatus: "SUCCEEDED",
          recordsRead: 100,
          recordsWritten: 100,
          finishedAt: "2026-09-06T22:00:00.000Z",
          fullCoverageVerified: false,
        },
      },
      meta: {
        connected: true,
        selectedAdAccounts: 1,
        lastInsightsSyncedAt: "2026-09-06T22:00:00.000Z",
      },
      inventoryMode: "DISABLED",
    },
  },
  sections: {
    intelligence: { available: false, data: null },
  },
};

test("Reports load and Refresh each spend exactly one business API request", async ({ page }) => {
  let reportCalls = 0;
  let authRefreshCalls = 0;
  const freshFlags: Array<string | null> = [];
  const businessRequests: string[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith(storePrefix)) return;
    businessRequests.push(`${request.method()} ${url.pathname}`);
  });

  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => {
      authRefreshCalls += 1;
      return { json: testSession };
    },
    "GET /v1/stores/store_test_1/analytics/report": (request) => {
      reportCalls += 1;
      freshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: reportFixture };
    },
  });

  await page.goto("/app/reports");
  await expect(page.getByRole("heading", { name: "Business brief" })).toBeVisible();
  await expect(page.getByText("Net order value", { exact: true }).first()).toBeVisible();
  await expect.poll(() => reportCalls).toBe(1);

  expect(authRefreshCalls).toBe(0);
  expect(freshFlags).toEqual([null]);
  expect(businessRequests).toEqual(["GET /v1/stores/store_test_1/analytics/report"]);

  await page.getByRole("button", { name: "Refresh brief" }).click();
  await expect.poll(() => reportCalls).toBe(2);

  expect(authRefreshCalls).toBe(0);
  expect(freshFlags).toEqual([null, "true"]);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/report",
    "GET /v1/stores/store_test_1/analytics/report",
  ]);
});
