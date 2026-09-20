import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const commerce = {
  orders: 12,
  units: 18,
  orderValue: 12_000,
  refunds: 600,
  netOrderValue: 12_000,
  discounts: 450,
  aov: 1_000,
  newOrders: 7,
  returningOrders: 4,
  unknownCustomerOrders: 1,
};

const meta = {
  spend: 3_000,
  impressions: 120_000,
  clicks: 2_400,
  purchases: 30,
  purchaseValue: 9_000,
  providerRoas: 3,
  cpa: 100,
  ctr: 0.02,
  cpc: 1.25,
  cpm: 25,
  averageDailyFrequency: 1.8,
};

const zeroChange = Object.fromEntries(Object.keys(commerce).map((key) => [key, 0]));
const zeroMetaChange = Object.fromEntries(Object.keys(meta).map((key) => [key, 0]));

const dashboard = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-19", to: "2026-09-17" },
      comparison: { from: "2026-07-20", to: "2026-08-18" },
    },
    currency: "USD",
    methodology: {
      commerce: "SHOPIFY_CURRENT_ORDER_VALUE_BY_ORDER_COHORT",
      productEconomics: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
      advertising: "META_PROVIDER_ATTRIBUTION_GROUPED_BY_CURRENCY",
      blendedMer: "SHOPIFY_ORDER_VALUE_DIVIDED_BY_META_SPEND",
      profitLabel: "CONTRIBUTION_AFTER_ADS_NOT_NET_PROFIT",
    },
    commerce: { current: commerce, comparison: commerce, change: zeroChange },
    profitability: {
      current: {
        netProductRevenue: 11_400,
        cogs: 4_000,
        costCoverage: 1,
        contributionBeforeAds: 7_400,
        adSpend: 3_000,
        contributionAfterAds: 4_400,
      },
      comparison: {
        netProductRevenue: 11_400,
        cogs: 4_000,
        costCoverage: 1,
        contributionBeforeAds: 7_400,
        adSpend: 3_000,
        contributionAfterAds: 4_400,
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
    advertising: [{ currency: "USD", current: meta, comparison: meta, change: zeroMetaChange }],
    blended: {
      current: { mer: 4, metaSpend: 3_000 },
      comparison: { mer: 4, metaSpend: 3_000 },
      change: { mer: 0, metaSpend: 0 },
    },
    availability: {
      shopify: {
        connected: true,
        lastSyncedAt: "2026-09-17T12:00:00.000Z",
        lastStoreSyncedAt: "2026-09-17T12:00:00.000Z",
        fullOrderHistoryAuthorized: true,
        fullOrderHistory: true,
        orderHistory: {
          authorization: "ALL_ORDERS",
          syncReady: true,
          latestAttemptStatus: "SUCCEEDED",
          recordsRead: 100,
          recordsWritten: 100,
          finishedAt: "2026-09-17T12:00:00.000Z",
          fullCoverageVerified: false,
        },
      },
      meta: {
        connected: true,
        selectedAdAccounts: 1,
        lastInsightsSyncedAt: "2026-09-17T12:00:00.000Z",
      },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: { available: false, data: null },
    inventory: { available: false, data: null },
    recentOrders: { available: false, data: null },
    performance: {
      available: true,
      data: {
        window: {
          days: 30,
          current: { from: "2026-08-19", to: "2026-09-17" },
          comparison: { from: "2026-07-20", to: "2026-08-18" },
        },
        methodology: {
          commerceDate: "SHOPIFY_MERCHANT_LOCAL_DATE",
          advertisingDate: "META_PROVIDER_REPORT_DATE",
          currency: "STORE_CURRENCY_ONLY",
          mer: "SHOPIFY_ORDER_VALUE_DIVIDED_BY_META_SPEND",
        },
        granularity: "DAY",
        currency: "USD",
        advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
        excludedMetaCurrencies: [],
        alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
        summary: { commerce, advertising: meta, blended: { mer: 4 } },
        points: [
          { date: "2026-09-16", commerce: { ...commerce, netOrderValue: 5_000 }, advertising: { ...meta, spend: 1_200, clicks: 900 }, blended: { mer: 4.17 } },
          { date: "2026-09-17", commerce: { ...commerce, netOrderValue: 7_000 }, advertising: { ...meta, spend: 1_800, clicks: 1_500 }, blended: { mer: 3.89 } },
        ],
      },
    },
  },
};

const tiktokMonitor = {
  connection: { status: "DISCONNECTED", configured: false, selectedAdvertisers: 0, lastSyncedAt: null },
  window: { days: 30, from: "2026-08-19", to: "2026-09-17" },
  counts: { campaigns: 0, groups: 0, ads: 0 },
  summary: { rowCount: 0, currencies: [] },
  hierarchy: { level: "campaigns", page: 1, limit: 50, total: 0, totalPages: 0, items: [] },
};

const productMetrics = {
  orderCount: 5,
  soldUnits: 8,
  refundedUnits: 1,
  netUnits: 7,
  productRevenue: 5_500,
  refunds: 500,
  netProductRevenue: 5_000,
  cogs: 1_500,
  costCoverage: 1,
  contributionBeforeAds: 3_500,
};
const productChange = Object.fromEntries(Object.keys(productMetrics).map((key) => [key, 0]));

const products = {
  window: dashboard.overview.window,
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
  ranking: {
    scope: "STORE_WIDE_WINDOW_ACTIVITY",
    metric: "NET_PRODUCT_REVENUE",
    limit: 100,
    windowActiveProducts: 3,
    catalogProducts: 4,
  },
  totals: {
    current: productMetrics,
    comparison: productMetrics,
    change: productChange,
  },
  items: [{
    rank: 1,
    product: {
      id: "product_1",
      shopifyProductId: "gid://shopify/Product/1",
      title: "Server Product",
      handle: "server-product",
      status: "ACTIVE",
      vendor: "Stride",
      productType: "Apparel",
      tracksInventory: true,
      totalInventory: 20,
    },
    current: productMetrics,
    comparison: productMetrics,
    change: productChange,
  }],
};

test("analytics uses backend analytical read models without cross-view request fan-out", async ({ page }) => {
  let dashboardCalls = 0;
  let tiktokCalls = 0;
  let productAnalyticsCalls = 0;
  let pageScopedProductCalls = 0;
  let legacyShopifyCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": () => {
      dashboardCalls += 1;
      return { json: dashboard };
    },
    "GET /v1/stores/store_test_1/analytics/tiktok-monitor": () => {
      tiktokCalls += 1;
      return { json: tiktokMonitor };
    },
    "GET /v1/stores/store_test_1/analytics/products/leaderboard": () => {
      productAnalyticsCalls += 1;
      return { json: products };
    },
    "GET /v1/stores/store_test_1/analytics/products": () => {
      pageScopedProductCalls += 1;
      return { status: 500, json: { message: "page-scoped analytics should not power the leaderboard" } };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/summary": () => {
      legacyShopifyCalls += 1;
      return { status: 500, json: { message: "legacy summary should not be used" } };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/orders": () => {
      legacyShopifyCalls += 1;
      return { status: 500, json: { message: "legacy orders should not be used" } };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/products": () => {
      legacyShopifyCalls += 1;
      return { status: 500, json: { message: "legacy products should not be used" } };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/inventory": () => {
      legacyShopifyCalls += 1;
      return { status: 500, json: { message: "legacy inventory should not be used" } };
    },
  });

  await page.goto("/app/analytics");
  await expect(page.getByRole("heading", { name: "Performance analytics" })).toBeVisible();
  await expect(page.getByText("Daily Shopify order value", { exact: true })).toBeVisible();
  await expect(page.getByText("4.00×", { exact: true })).toBeVisible();
  expect(dashboardCalls).toBe(1);
  expect(tiktokCalls).toBe(1);
  expect(legacyShopifyCalls).toBe(0);

  await page.locator(".analytics-tabs").getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Product analytics" })).toBeVisible();
  await expect(page.getByText("Store-wide products ranked by net product revenue", { exact: true })).toBeVisible();
  await expect(page.getByText("Server Product", { exact: true })).toBeVisible();
  await expect(page.getByText("Store-wide product revenue", { exact: true })).toBeVisible();
  expect(productAnalyticsCalls).toBe(1);
  expect(pageScopedProductCalls).toBe(0);
  expect(dashboardCalls).toBe(1);
  expect(tiktokCalls).toBe(1);
  expect(legacyShopifyCalls).toBe(0);
});
