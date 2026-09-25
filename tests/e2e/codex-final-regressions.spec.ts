import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const productMetrics = {
  orderCount: 12,
  soldUnits: 18,
  refundedUnits: 2,
  netUnits: 16,
  productRevenue: 2400,
  refunds: 220,
  netProductRevenue: 2180,
  cogs: 900,
  costCoverage: 0.95,
  contributionBeforeAds: 1280,
};

const productList = {
  window: {
    days: 30,
    current: { from: "2026-08-22", to: "2026-09-20" },
    comparison: { from: "2026-07-23", to: "2026-08-21" },
  },
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{
    product: {
      id: "product_1",
      shopifyProductId: "gid://shopify/Product/111",
      title: "Cross-provider Product",
      handle: "cross-provider-product",
      status: "ACTIVE",
      vendor: "Stride Goods",
      productType: "Hoodies",
      tracksInventory: true,
      totalInventory: 21,
    },
    current: productMetrics,
    comparison: { ...productMetrics, netProductRevenue: 1800, orderCount: 10 },
    change: {
      orderCount: 0.2,
      soldUnits: 0.2,
      refundedUnits: 0,
      netUnits: 0.2,
      productRevenue: 0.2,
      refunds: 0,
      netProductRevenue: 0.211,
      cogs: 0,
      costCoverage: 0,
      contributionBeforeAds: 0.1,
    },
  }],
};

const productDetail = {
  window: productList.window,
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  product: {
    ...productList.items[0].product,
    tags: ["core"],
    tracksInventory: true,
    totalInventory: 21,
    variants: [],
    collections: [],
  },
  current: productMetrics,
  comparison: productList.items[0].comparison,
  change: productList.items[0].change,
  daily: [],
};

const unifiedProductAds = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window: productList.window,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: {},
  summary: { currency: "USD", current: { evidenceAvailable: true, compatiblePaidSpend: 75, exactMappedSpend: 75, sharedSpend: 0, unmappedSpend: 0, ambiguousObservedSpend: 0, mappingCoverage: 1, missingAccountIds: [], exactMappedSpendByProvider: [{ provider: "GOOGLE_ADS", spend: 75 }] }, comparison: {}, change: {}, limitations: [] },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true },
  product: { id: "product_1", shopifyProductId: "gid://shopify/Product/111", title: "Cross-provider Product", status: "ACTIVE" },
  mapping: { confidence: 0.9, merchantConfirmed: false, exactMappedAdCount: 1, limitations: [], evidence: [{ provider: "GOOGLE_ADS", account: { id: "google_account_1", provider: "GOOGLE_ADS", providerEntityId: "123", name: "Google Main", currency: "USD" }, mappingType: "EXACT", granularity: "PRODUCT", source: "FINAL_URL", confidence: 0.9, evidence: null, merchantConfirmed: false, ad: { id: "google_ad_1", providerEntityId: "ad_1", name: "Google Product Ad", targetScope: "PRODUCT" }, campaign: null, group: null }] },
  current: { commerce: { evidenceAvailable: true, netProductRevenue: 2180, contributionBeforeAds: 1280, netUnits: 16, costCoverage: 0.95 }, advertising: { evidenceAvailable: true, spend: 75, impressions: 1000, clicks: 50, providerConversions: 4, providerConversionValue: 300, byProvider: [{ provider: "GOOGLE_ADS", spend: 75, impressions: 1000, clicks: 50, providerConversions: 4, providerConversionValue: 300 }] }, storefront: { available: false, metrics: null }, inventory: { evidenceAvailable: true, available: 21, unitsPerDay: 1, daysCover: 21, state: "HEALTHY" }, intelligence: { contributionAfterAds: 1205, inventoryPressure: "HEALTHY", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: [] } },
  comparison: { commerce: { netProductRevenue: 1800, contributionBeforeAds: 1100, netUnits: 14 }, advertising: { evidenceAvailable: true, spend: 60, impressions: 900, clicks: 45, providerConversions: 3, providerConversionValue: 240, byProvider: [] }, storefront: { available: false, metrics: null }, intelligence: { contributionAfterAds: 1040 } },
  change: { commerce: { netProductRevenue: 0.211, netUnits: 0.143, contributionBeforeAds: 0.164 }, advertising: { spend: 0.25, impressions: 0.111, clicks: 0.111 }, contributionAfterAds: 0.159 },
};

const metaStatus = {
  connected: true,
  configured: true,
  status: "ACTIVE",
  connection: { id: "meta_connection_1", metaUserId: "meta_user_1", metaBusinessId: null, scopes: ["ads_read"], apiVersion: "v24.0", tokenExpiresAt: null, lastSyncedAt: "2026-09-20T00:00:00.000Z" },
  adAccounts: [{ metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

const adSetEntity = {
  id: "adset_internal_1",
  metaAdSetId: "adset_meta_1",
  name: "Retargeting Ad Set",
  configuredStatus: "ACTIVE",
  effectiveStatus: "ACTIVE",
  campaign: { id: "campaign_internal_1", metaCampaignId: "campaign_meta_1", name: "Retargeting Campaign" },
  optimizationGoal: "OFFSITE_CONVERSIONS",
  billingEvent: "IMPRESSIONS",
  dailyBudgetMinor: "5000",
  lifetimeBudgetMinor: null,
};
const metaMetrics = { spend: 50, impressions: 1000, clicks: 50, purchases: 5, purchaseValue: 250, providerRoas: 5, cpa: 10, ctr: 0.05, cpc: 1, cpm: 50, averageDailyFrequency: 1.2 };
const metricChange = Object.fromEntries(Object.keys(metaMetrics).map((key) => [key, 0]));
const adSetList = { window: productList.window, pagination: { page: 1, limit: 50, total: 1, totalPages: 1 }, items: [{ entity: adSetEntity, currency: "USD", current: metaMetrics, comparison: metaMetrics, change: metricChange }] };
const adSetDetail = { entity: adSetEntity, currency: "USD", current: metaMetrics, comparison: metaMetrics, change: metricChange, window: productList.window, daily: [], attributionSettings: [] };

test("product quick view consumes unified ALL-provider paid evidence without Meta", async ({ page }) => {
  const unifiedRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/products": { json: productList },
    "GET /v1/stores/store_test_1/analytics/products/product_1": { json: productDetail },
    "GET /v1/stores/store_test_1/integrations/shopify/products/product_1/sales": { json: { product: { id: "product_1", title: "Cross-provider Product" }, window: productList.window.current, currencyCode: "USD", summary: {}, variants: [], daily: [] } },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified/product_1": (request) => {
      unifiedRequests.push(new URL(request.url()));
      return { json: unifiedProductAds };
    },
  });

  await page.goto("/app/products");
  await page.getByRole("button", { name: "Quick view →" }).click();
  const drawer = page.getByRole("dialog", { name: "Cross-provider Product" });
  await expect(drawer).toBeVisible();
  await expect.poll(() => unifiedRequests.at(-1)?.searchParams.get("provider")).toBe("ALL");
  await expect(drawer.getByText("$75.00", { exact: true }).first()).toBeVisible();
  await expect(drawer.getByText("Google Ads", { exact: false }).first()).toBeVisible();
  await expect(drawer.getByText(/Meta ROAS|Mapped Meta exposure/)).toHaveCount(0);
});

test("Meta ad-set quick view full-detail link uses the existing ad-sets route and keeps its period", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/adsets": { json: adSetList },
    "GET /v1/stores/store_test_1/analytics/adsets/adset_internal_1": { json: adSetDetail },
  });

  await page.goto("/app/ads/ad-sets?provider=META");
  await page.getByRole("button", { name: "Quick view →" }).click();
  const drawer = page.getByRole("dialog", { name: "Retargeting Ad Set" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Open full detail" })).toHaveAttribute("href", "/app/ads/ad-sets/adset_internal_1?days=30");
});
