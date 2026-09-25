import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const analyticsWindow = {
  days: 30,
  current: { from: "2026-08-26", to: "2026-09-24" },
  comparison: { from: "2026-07-27", to: "2026-08-25" },
};

const productMetrics = {
  orderCount: 1,
  soldUnits: 1,
  refundedUnits: 0,
  netUnits: 1,
  productRevenue: 200,
  refunds: 0,
  netProductRevenue: 200,
  cogs: 80,
  costCoverage: 1,
  contributionBeforeAds: 120,
};

const productList = {
  window: analyticsWindow,
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{
    product: {
      id: "product_1",
      shopifyProductId: "gid://shopify/Product/1",
      title: "Cross-provider Product",
      handle: "cross-provider-product",
      status: "ACTIVE",
      vendor: "Stride",
      productType: "Apparel",
      tracksInventory: true,
      totalInventory: 10,
    },
    current: productMetrics,
    comparison: productMetrics,
    change: Object.fromEntries(Object.keys(productMetrics).map((key) => [key, 0])),
  }],
};

const productDetail = {
  window: analyticsWindow,
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  product: {
    ...productList.items[0].product,
    tags: [],
    variants: [{ id: "variant_1", shopifyVariantId: "gid://shopify/ProductVariant/1", title: "Default", displayName: "Default", sku: "SKU-1", price: 200, compareAtPrice: null, availableForSale: true, inventoryQuantity: 10 }],
    collections: [],
  },
  current: productMetrics,
  comparison: productMetrics,
  change: Object.fromEntries(Object.keys(productMetrics).map((key) => [key, 0])),
  daily: [],
};

const unifiedProductAds = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window: analyticsWindow,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: {},
  summary: { currency: "USD", current: { evidenceAvailable: true, compatiblePaidSpend: 75, exactMappedSpend: 75, sharedSpend: 0, unmappedSpend: 0, ambiguousObservedSpend: 0, mappingCoverage: 1, missingAccountIds: [], exactMappedSpendByProvider: [{ provider: "GOOGLE_ADS", spend: 75 }] }, comparison: {}, change: {}, limitations: [] },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true },
  product: { id: "product_1", shopifyProductId: "gid://shopify/Product/1", title: "Cross-provider Product", status: "ACTIVE" },
  mapping: { confidence: 0.95, merchantConfirmed: false, exactMappedAdCount: 1, limitations: [], evidence: [{ provider: "GOOGLE_ADS", account: { id: "google_account_1", provider: "GOOGLE_ADS", providerEntityId: "123", name: "Google Main", currency: "USD" }, mappingType: "EXACT", granularity: "AD", source: "FINAL_URL", confidence: 0.95, evidence: null, merchantConfirmed: false, ad: { id: "google_ad_1", providerEntityId: "google-ad-1", name: "Google Search Ad", targetScope: "PRODUCT" }, campaign: null, group: null }] },
  current: {
    commerce: { evidenceAvailable: true, netProductRevenue: 200, contributionBeforeAds: 120, netUnits: 1, costCoverage: 1 },
    advertising: { evidenceAvailable: true, spend: 75, impressions: 1000, clicks: 50, providerConversions: 2, providerConversionValue: 300, byProvider: [{ provider: "GOOGLE_ADS", spend: 75, impressions: 1000, clicks: 50, providerConversions: 2, providerConversionValue: 300 }] },
    storefront: { available: false, metrics: null },
    inventory: { evidenceAvailable: true, available: 10, unitsPerDay: 1, daysCover: 10, state: "HEALTHY" },
    intelligence: { contributionAfterAds: 45, inventoryPressure: "HEALTHY", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: [] },
  },
  comparison: {
    commerce: { netProductRevenue: 180, contributionBeforeAds: 100, netUnits: 1 },
    advertising: { evidenceAvailable: true, spend: 50, impressions: 800, clicks: 40, providerConversions: 1, providerConversionValue: 180, byProvider: [{ provider: "GOOGLE_ADS", spend: 50, impressions: 800, clicks: 40, providerConversions: 1, providerConversionValue: 180 }] },
    storefront: { available: false, metrics: null },
    intelligence: { contributionAfterAds: 50 },
  },
  change: { commerce: { netProductRevenue: 0.111, netUnits: 0, contributionBeforeAds: 0.2 }, advertising: { spend: 0.5, impressions: 0.25, clicks: 0.25 }, contributionAfterAds: -0.1 },
};

const metaMetrics = {
  spend: 25,
  impressions: 1000,
  clicks: 50,
  purchases: 2,
  purchaseValue: 100,
  providerRoas: 4,
  cpa: 12.5,
  ctr: 0.05,
  cpc: 0.5,
  cpm: 25,
  averageDailyFrequency: 1.2,
};
const metaChange = Object.fromEntries(Object.keys(metaMetrics).map((key) => [key, 0]));
const adSetEntity = {
  id: "adset_internal_1",
  metaAdSetId: "238500000001",
  name: "Retargeting Ad Set",
  effectiveStatus: "ACTIVE",
  configuredStatus: "ACTIVE",
  optimizationGoal: "OFFSITE_CONVERSIONS",
  billingEvent: "IMPRESSIONS",
  bidStrategy: "LOWEST_COST_WITHOUT_CAP",
  bidAmountMinor: null,
  dailyBudgetMinor: "5000",
  lifetimeBudgetMinor: null,
  budgetRemainingMinor: null,
  startTime: null,
  endTime: null,
  campaign: { id: "campaign_internal_1", name: "Retargeting Campaign", metaCampaignId: "238400000001" },
};

const metaStatus = {
  connected: true,
  status: "ACTIVE",
  configured: true,
  connection: { id: "meta_connection_1", metaUserId: "meta_user_1", metaBusinessId: null, scopes: [], apiVersion: "v24.0", tokenExpiresAt: null, lastSyncedAt: "2026-09-24T12:00:00.000Z" },
  adAccounts: [{ metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

const adSetList = {
  window: analyticsWindow,
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{ entity: adSetEntity, currency: "USD", current: metaMetrics, comparison: metaMetrics, change: metaChange }],
};
const adSetDetail = { ...adSetList.items[0], window: analyticsWindow, daily: [], attributionSettings: ["7d_click_1d_view"] };

test("product quick view uses unified ALL-provider paid evidence even without Meta", async ({ page }) => {
  const unifiedRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, metaConnection: { status: "DISCONNECTED", lastSyncedAt: null } }] } },
    "GET /v1/stores/store_test_1/analytics/products": { json: productList },
    "GET /v1/stores/store_test_1/analytics/products/product_1": { json: productDetail },
    "GET /v1/stores/store_test_1/integrations/shopify/products/product_1/sales": { json: { product: { id: "product_1", title: "Cross-provider Product" }, window: analyticsWindow.current, currencyCode: "USD", summary: {}, variants: [], daily: [] } },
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

test("Meta ad-set quick view full-detail link uses the existing ad-sets route", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/adsets": { json: adSetList },
    "GET /v1/stores/store_test_1/analytics/adsets/adset_internal_1": { json: adSetDetail },
  });

  await page.goto("/app/ads/ad-sets?provider=META");
  await page.getByRole("button", { name: "Quick view →" }).click();
  const drawer = page.getByRole("dialog", { name: "Retargeting Ad Set" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Open full detail" })).toHaveAttribute("href", "/app/ads/ad-sets/adset_internal_1");
});