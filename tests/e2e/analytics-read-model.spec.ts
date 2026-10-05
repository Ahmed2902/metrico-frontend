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
const zeroChange = Object.fromEntries(Object.keys(commerce).map((key) => [key, 0]));
const analyticsWindow = {
  days: 30,
  current: { from: "2026-08-19", to: "2026-09-17" },
  comparison: { from: "2026-07-20", to: "2026-08-18" },
};

const dashboard = {
  overview: {
    window: analyticsWindow,
    currency: "USD",
    methodology: {},
    commerce: { current: commerce, comparison: commerce, change: zeroChange },
    profitability: {
      current: { netProductRevenue: 11_400, cogs: 4_000, costCoverage: 1, contributionBeforeAds: 7_400, adSpend: 3_000, contributionAfterAds: 4_400 },
      comparison: { netProductRevenue: 11_400, cogs: 4_000, costCoverage: 1, contributionBeforeAds: 7_400, adSpend: 3_000, contributionAfterAds: 4_400 },
      change: { netProductRevenue: 0, cogs: 0, costCoverage: 0, contributionBeforeAds: 0, adSpend: 0, contributionAfterAds: 0 },
      excludedMetaCurrencies: [],
    },
    advertising: [],
    blended: { current: { mer: 4, metaSpend: 3_000 }, comparison: { mer: 4, metaSpend: 3_000 }, change: { mer: 0, metaSpend: 0 } },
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
      meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-17T12:00:00.000Z" },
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
        window: analyticsWindow,
        methodology: {},
        granularity: "DAY",
        currency: "USD",
        advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
        excludedMetaCurrencies: [],
        alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
        summary: {},
        points: [
          { date: "2026-09-16", commerce: { ...commerce, netOrderValue: 5_000 }, advertising: { spend: 1_200 }, blended: { mer: 4.17 } },
          { date: "2026-09-17", commerce: { ...commerce, netOrderValue: 7_000 }, advertising: { spend: 1_800 }, blended: { mer: 3.89 } },
        ],
      },
    },
  },
};

const paidMetrics = {
  evidenceAvailable: true,
  sourceRows: 2,
  spend: 3_000,
  impressions: 120_000,
  clicks: 2_400,
  ctr: 0.02,
  cpc: 1.25,
  cpm: 25,
  providerConversions: 30,
  providerConversionValue: 9_000,
  providerRoas: 3,
  reach: null,
  latestSyncedAt: "2026-09-17T12:00:00.000Z",
};
const paidChange = { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, providerConversions: 0, providerConversionValue: 0, providerRoas: 0, reach: null };
const account = { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta USD", currency: "USD" };
const unifiedOverview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: analyticsWindow,
  accounts: [account],
  counts: { accounts: 1, campaigns: 4, groups: 8, ads: 12, creatives: 12 },
  providerEvidence: [{ provider: "META", currency: "USD", accountIds: [account.id], current: paidMetrics, comparison: paidMetrics, change: paidChange, absoluteChange: paidChange }],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 12_000 }, comparison: { netOrderValue: 12_000 }, change: { netOrderValue: 0 } },
  blendedEconomics: {
    currency: "USD",
    current: { compatiblePaidSpend: 3_000, mer: 4, adSpendRatio: 0.25, contributionBeforeAdvertising: 7_400, contributionAfterAdvertising: 4_400, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [] },
    comparison: { compatiblePaidSpend: 3_000, mer: 4, adSpendRatio: 0.25, contributionBeforeAdvertising: 7_400, contributionAfterAdvertising: 4_400, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [] },
    change: { compatiblePaidSpend: 0, mer: 0, adSpendRatio: 0, contributionBeforeAdvertising: 0, contributionAfterAdvertising: 0 },
    limitations: [],
  },
  dataQuality: { confidence: "HIGH", items: [] },
  capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution can overlap." } },
  methodology: {},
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
  ranking: { scope: "STORE_WIDE_WINDOW_ACTIVITY", metric: "NET_PRODUCT_REVENUE", limit: 100, windowActiveProducts: 3, catalogProducts: 4 },
  totals: { current: productMetrics, comparison: productMetrics, change: productChange },
  items: [{
    rank: 1,
    product: {
      id: "product_1",
      shopifyProductId: "gid://shopify/Product/1",
      title: "Server Product",
      handle: "server-product",
      status: "ACTIVE",
      vendor: "Metrico",
      productType: "Apparel",
      tracksInventory: true,
      totalInventory: 20,
    },
    current: productMetrics,
    comparison: productMetrics,
    change: productChange,
  }],
};

const daily = {
  window: analyticsWindow,
  provider: "ALL",
  accounts: [account],
  points: [],
  methodology: "CANONICAL_PROVIDER_DAILY_FACTS_NO_CURRENCY_CONVERSION",
};

test("analytics uses Shopify and provider-neutral analytical read models without legacy request fan-out", async ({ page }) => {
  let dashboardCalls = 0;
  let unifiedCalls = 0;
  let productAnalyticsCalls = 0;
  let pageScopedProductCalls = 0;
  let legacyShopifyCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": () => {
      dashboardCalls += 1;
      return { json: dashboard };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": () => {
      unifiedCalls += 1;
      return { json: unifiedOverview };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/daily": { json: daily },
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
  expect(unifiedCalls).toBe(2); // scoped evidence + unfiltered scope catalog
  expect(legacyShopifyCalls).toBe(0);

  await page.locator(".analytics-tabs").getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Product analytics" })).toBeVisible();
  await expect(page.getByText("Store-wide products ranked by net product revenue", { exact: true })).toBeVisible();
  await expect(page.getByText("Server Product", { exact: true })).toBeVisible();
  await expect(page.getByText("Store-wide product revenue", { exact: true })).toBeVisible();
  expect(productAnalyticsCalls).toBe(1);
  expect(pageScopedProductCalls).toBe(0);
  expect(dashboardCalls).toBe(1);
  expect(unifiedCalls).toBe(2);
  expect(legacyShopifyCalls).toBe(0);
});
