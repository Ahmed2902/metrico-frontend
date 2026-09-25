import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture } from "./helpers/unified-intelligence";

const metaWindow = {
  days: 30,
  current: { from: "2026-08-27", to: "2026-09-25" },
  comparison: { from: "2026-07-28", to: "2026-08-26" },
};

const metaMetrics = {
  spend: 100,
  impressions: 10_000,
  clicks: 250,
  purchases: 8,
  purchaseValue: 400,
  providerRoas: 4,
  cpa: 12.5,
  ctr: 0.025,
  cpc: 0.4,
  cpm: 10,
  averageDailyFrequency: null,
};

const metaReport = {
  window: metaWindow,
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 1,
  entityCounts: { campaigns: 1, ads: 2 },
  lastInsightsSyncedAt: "2026-09-25T08:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [{
    currency: "USD",
    current: metaMetrics,
    comparison: metaMetrics,
    change: Object.fromEntries(Object.keys(metaMetrics).map((key) => [key, 0])),
  }],
};

const metaStatus = {
  connected: true,
  status: "ACTIVE",
  configured: true,
  connection: {
    id: "meta_connection_1",
    metaUserId: "meta_user_1",
    metaBusinessId: null,
    scopes: ["ads_read"],
    apiVersion: "v24.0",
    tokenExpiresAt: null,
    lastSyncedAt: "2026-09-25T08:00:00.000Z",
  },
  adAccounts: [{ metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

const commerce = {
  orders: 10,
  units: 12,
  orderValue: 1_100,
  refunds: 100,
  netOrderValue: 1_000,
  discounts: 0,
  aov: 100,
  newOrders: 6,
  returningOrders: 4,
  unknownCustomerOrders: 0,
};

const commerceChange = Object.fromEntries(Object.keys(commerce).map((key) => [key, 0]));

const dashboard = {
  overview: {
    window: metaWindow,
    currency: "USD",
    commerce: { current: commerce, comparison: commerce, change: commerceChange },
    profitability: {
      current: { contributionAfterAds: 500, costCoverage: 1 },
      comparison: { contributionAfterAds: 500, costCoverage: 1 },
      change: { contributionAfterAds: 0 },
      sameCurrencyAdSpendAvailable: true,
      excludedMetaCurrencies: [],
    },
    advertising: [],
    blended: {
      current: { mer: null, metaSpend: 0 },
      comparison: { mer: null, metaSpend: 0 },
      change: { mer: null, metaSpend: null },
      sameCurrencySpendAvailable: false,
    },
    availability: {
      shopify: {
        connected: true,
        lastStoreSyncedAt: "2026-09-25T08:00:00.000Z",
        orderHistory: { syncReady: true },
      },
      meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-25T08:00:00.000Z" },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: { available: false, data: null },
    inventory: { available: false, data: null },
    recentOrders: { available: false, data: null },
    performance: { available: false, data: null },
    topProducts: { available: false, data: null },
    customers: { available: false, data: null },
    acquisitionSources: { available: false, data: null },
  },
};

const pixelMetrics = {
  sessions: 20,
  pageViews: 30,
  productViews: 15,
  collectionViews: 0,
  searches: 0,
  addToCartEvents: 5,
  removeFromCartEvents: 0,
  cartViews: 4,
  productViewSessions: 12,
  collectionViewSessions: 0,
  searchSessions: 0,
  addToCartSessions: 5,
  cartViewSessions: 4,
  cartViewCheckoutSessions: 3,
  cartViewPurchaseSessions: 2,
  checkoutStartSessions: 3,
  checkoutCompletedSessions: 2,
  linkedPurchaseSessions: 2,
  productViewRate: 0.6,
  addToCartRate: 0.25,
  cartViewRate: 0.2,
  viewToCartRate: 5 / 12,
  cartViewToCheckoutRate: 0.75,
  checkoutStartRate: 0.15,
  linkedPurchaseRate: 0.1,
  cartToPurchaseRate: 0.4,
  cartViewToPurchaseRate: 0.5,
  checkoutToPurchaseRate: 2 / 3,
  averageSessionToPurchaseMs: null,
  exactResolutionSessions: 20,
  partialResolutionSessions: 0,
  unresolvedResolutionSessions: 0,
  conflictResolutionSessions: 0,
};

const pixelWithoutUnderstanding = {
  window: metaWindow,
  current: pixelMetrics,
  comparison: pixelMetrics,
  change: {},
  dataQuality: { state: "READY", limitations: [], latestPixelEventAt: "2026-09-25T08:00:00.000Z" },
  methodology: {
    source: "STRIDE_PIXEL",
    sessionCohort: "FIRST_PARTY_OBSERVED",
    purchaseTruth: "SHOPIFY_LINKED_PURCHASE",
    interpretation: "Observed first-party storefront behavior.",
  },
};

test("single-currency Meta overview keeps its selected period and does not show a false no-delivery warning", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": { json: metaReport },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/campaigns": { json: { window: metaWindow, pagination: { page: 1, limit: 8, total: 0, totalPages: 0 }, items: [] } },
  });

  await page.goto("/app/ads?provider=META");
  await expect(page.getByText("$100.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("No delivery data has arrived yet.", { exact: true })).toHaveCount(0);

  await page.getByLabel("Analytics period").selectOption("LAST_7");
  await expect(page).toHaveURL(/days=7/);
  const advertisingViews = page.getByRole("navigation", { name: "Advertising views" });
  const campaignsHref = await advertisingViews.getByRole("link", { name: "Campaigns", exact: true }).getAttribute("href");
  expect(new URL(campaignsHref!, "http://stride.test").searchParams.get("days")).toBe("7");
});

test("Home renders completed missing checkout-abandonment understanding as unavailable instead of loading", async ({ page }) => {
  const storeWithPixel = {
    ...testStore,
    pixelInstallation: { status: "ACTIVE", lastEventAt: "2026-09-25T08:00:00.000Z" },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [storeWithPixel] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([]) },
    "GET /v1/stores/store_test_1/pixel/analytics/overview": { json: pixelWithoutUnderstanding },
  });

  await page.goto("/app/overview");
  const abandonment = page.locator(".v3-metric-card").filter({ has: page.getByText("Checkout abandonment", { exact: true }) });
  await expect(abandonment).toContainText("Unavailable");
  await expect(abandonment).toContainText("Checkout abandonment evidence is unavailable for this period");
  await expect(abandonment).not.toContainText("Loading");
});
