import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const storePrefix = "/v1/stores/store_test_1/";

const advertisingOverview = {
  window: {
    days: 30,
    current: { from: "2026-08-08", to: "2026-09-06" },
    comparison: { from: "2026-07-09", to: "2026-08-07" },
  },
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 1,
  entityCounts: { campaigns: 4, ads: 18 },
  lastInsightsSyncedAt: "2026-09-06T22:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [],
};

const commerceCurrent = {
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

const commerceComparison = {
  ...commerceCurrent,
  orders: 1,
  units: 2,
  orderValue: 100,
  netOrderValue: 100,
  aov: 100,
  returningOrders: 0,
};

const overviewFixture = {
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
    current: commerceCurrent,
    comparison: commerceComparison,
    change: Object.fromEntries(Object.keys(commerceCurrent).map((key) => [key, 0])),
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
      netProductRevenue: 100,
      cogs: 50,
      costCoverage: 1,
      contributionBeforeAds: 50,
      adSpend: 20,
      contributionAfterAds: 30,
    },
    change: {
      netProductRevenue: 0.2,
      cogs: 0.2,
      costCoverage: 0,
      contributionBeforeAds: 0.2,
      adSpend: 0,
      contributionAfterAds: 1 / 3,
    },
    excludedMetaCurrencies: [],
  },
  advertising: [],
  blended: {
    current: { mer: 6, metaSpend: 20 },
    comparison: { mer: 5, metaSpend: 20 },
    change: { mer: 0.2, metaSpend: 0 },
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
};

const performanceFixture = {
  window: overviewFixture.window,
  methodology: {
    commerceDate: "SHOPIFY_ORDER_DATE_IN_MERCHANT_TIMEZONE",
    advertisingDate: "META_PROVIDER_REPORT_DATE",
    currency: "PERFORMANCE_ADVERTISING_FILTERED_TO_STORE_CURRENCY",
    mer: "SHOPIFY_CURRENT_ORDER_VALUE_DIVIDED_BY_SAME_CURRENCY_META_SPEND",
  },
  granularity: "DAY",
  currency: "USD",
  advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
  excludedMetaCurrencies: [],
  alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
  summary: {
    commerce: commerceCurrent,
    advertising: {
      spend: 20,
      impressions: 0,
      clicks: 0,
      purchases: 0,
      purchaseValue: 0,
      providerRoas: null,
      cpa: null,
      ctr: null,
      cpc: null,
      cpm: null,
      averageDailyFrequency: null,
    },
    blended: { mer: 6 },
  },
  points: [],
};

const dashboardFixture = {
  overview: overviewFixture,
  sections: {
    intelligence: {
      available: true,
      data: {
        evaluatedAt: "2026-09-07T12:00:00.000Z",
        recommendations: [],
        highPriorityCount: 0,
      },
    },
    inventory: {
      available: true,
      data: { inventoryMode: "DISABLED", items: [] },
    },
    recentOrders: {
      available: true,
      data: [],
    },
    performance: {
      available: true,
      data: performanceFixture,
    },
  },
};

const advertisingReadSet = [
  "GET /v1/stores/store_test_1/integrations/meta/status",
  "GET /v1/stores/store_test_1/analytics/advertising",
  "GET /v1/stores/store_test_1/analytics/performance",
  "GET /v1/stores/store_test_1/analytics/campaigns",
  "GET /v1/stores/store_test_1/intelligence/snapshot",
];

function requestCount(requests: string[], expected: string) {
  return requests.filter((request) => request === expected).length;
}

test("Advertising load and Refresh each stay within the five-read workspace budget", async ({ page }) => {
  let advertisingCalls = 0;
  let authRefreshCalls = 0;
  const businessRequests: string[] = [];
  const advertisingFreshFlags: Array<string | null> = [];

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
    "GET /v1/stores/store_test_1/analytics/advertising": (request) => {
      advertisingCalls += 1;
      advertisingFreshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: advertisingOverview };
    },
  });

  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Meta performance" })).toBeVisible();
  await expect(page.getByText("No delivery data has arrived yet.")).toBeVisible();

  expect(authRefreshCalls).toBe(1);
  expect(advertisingCalls).toBe(1);
  expect(advertisingFreshFlags).toEqual([null]);
  expect(businessRequests).toHaveLength(advertisingReadSet.length);
  for (const request of advertisingReadSet) expect(requestCount(businessRequests, request)).toBe(1);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => advertisingCalls).toBe(2);
  await expect.poll(() => businessRequests.length).toBe(advertisingReadSet.length * 2);

  expect(authRefreshCalls).toBe(1);
  expect(advertisingFreshFlags).toEqual([null, "true"]);
  for (const request of advertisingReadSet) expect(requestCount(businessRequests, request)).toBe(2);
});

test("Overview load and Refresh each spend exactly one dashboard request", async ({ page }) => {
  let dashboardCalls = 0;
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
    "GET /v1/stores/store_test_1/analytics/dashboard": (request) => {
      dashboardCalls += 1;
      freshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: dashboardFixture };
    },
  });

  await page.goto("/app/overview");
  await expect(page.getByText("Net order value").first()).toBeVisible();
  await expect.poll(() => dashboardCalls).toBe(1);

  expect(authRefreshCalls).toBe(1);
  expect(freshFlags).toEqual([null]);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/dashboard",
  ]);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => dashboardCalls).toBe(2);

  expect(authRefreshCalls).toBe(1);
  expect(freshFlags).toEqual([null, "true"]);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/dashboard",
    "GET /v1/stores/store_test_1/analytics/dashboard",
  ]);
});
