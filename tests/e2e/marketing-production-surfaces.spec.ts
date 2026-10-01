import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const account = {
  id: "11111111-1111-4111-8111-111111111111",
  provider: "META",
  providerEntityId: "act_fixture",
  name: "Fixture account",
  currency: "USD",
};

const reportWindow = {
  days: 30,
  current: { from: "2026-09-01", to: "2026-09-30" },
  comparison: { from: "2026-08-02", to: "2026-08-31" },
};

const metrics = {
  evidenceAvailable: true,
  sourceRows: 1,
  spend: 120,
  impressions: 12_000,
  clicks: 360,
  ctr: 0.03,
  cpc: 120 / 360,
  cpm: 10,
  providerConversions: 12,
  providerConversionValue: 600,
  providerRoas: 5,
};

const change = {
  spend: 0.1,
  impressions: 0.08,
  clicks: 0.12,
  ctr: 0.03,
  cpc: -0.02,
  cpm: 0.02,
  providerConversions: 0.2,
  providerConversionValue: 0.25,
  providerRoas: 0.14,
};

function scopeOverview() {
  return {
    filters: { provider: "ALL", accountId: null, currency: null },
    window: reportWindow,
    accounts: [account],
    providerEvidence: [{
      provider: "META",
      currency: "USD",
      accountIds: [account.id],
      current: { ...metrics, reach: null, latestSyncedAt: "2026-09-30T10:00:00.000Z" },
      comparison: { ...metrics, spend: 109, reach: null, latestSyncedAt: "2026-08-31T10:00:00.000Z" },
      change: { ...change, reach: null },
    }],
    accountEvidence: [],
    counts: { accounts: 1, campaigns: 1, groups: 1, ads: 1, creatives: 1 },
    commerce: { current: {}, comparison: {}, change: {} },
    blendedEconomics: {
      currency: "USD",
      current: { compatiblePaidSpend: 120, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 300, contributionAfterAdvertising: 180, evidenceAvailable: true, missingAccountIds: [] },
      comparison: { compatiblePaidSpend: 109, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 280, contributionAfterAdvertising: 171, evidenceAvailable: true, missingAccountIds: [] },
      change: {},
    },
    dataQuality: { confidence: "HIGH", items: [] },
    capabilities: {
      reach: { available: false, reason: "Unavailable" },
      providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution can overlap" },
    },
    methodology: {},
  };
}

function hierarchy(kind: "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE") {
  return {
    schemaVersion: "2.0",
    entityKind: kind,
    filters: { provider: "ALL", accountId: null, currency: null },
    window: reportWindow,
    attributionMeaning: "Provider-reported attribution",
    items: [{
      entity: {
        id: `fixture-${kind.toLowerCase()}`,
        providerEntityId: `provider-${kind.toLowerCase()}`,
        kind,
        name: `${kind === "CREATIVE" ? "Creative" : kind[0] + kind.slice(1).toLowerCase()} fixture`,
        status: "ACTIVE",
        effectiveStatus: "ACTIVE",
        account,
        campaign: kind === "CAMPAIGN" ? undefined : { id: "campaign-1", providerEntityId: "provider-campaign", name: "Campaign fixture" },
        group: kind === "GROUP" || kind === "AD" || kind === "CREATIVE"
          ? { id: "group-1", providerEntityId: "provider-group", kind: "AD_SET", name: "Group fixture" }
          : null,
        metadata: kind === "GROUP" ? { groupKind: "AD_SET" } : {},
      },
      currency: "USD",
      current: metrics,
      comparison: { ...metrics, spend: 109 },
      change,
      intelligence: {
        confidence: "HIGH",
        signals: [{ code: "DELIVERY_STABLE", severity: "INFO", conclusion: "Delivery is stable", evidence: { spend: 120 } }],
        limitations: [],
      },
    }],
    pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    capabilities: {
      groupVocabulary: "GROUP",
      groupKinds: ["AD_SET", "AD_GROUP", "ASSET_GROUP"],
      providerSpecificCreativeEvidence: true,
      pmaxFakeAdsCreated: false,
    },
  };
}

const productAds = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window: reportWindow,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: {
    minimumAutomaticConfidence: 0.8,
    merchantConfirmedOverridesAutomatic: true,
    exactSingleProductOnlyAffectsDirectEconomics: true,
    sharedAndAmbiguousSpendAllocated: false,
    pmaxSpendGuessedAcrossProducts: false,
  },
  methodology: {},
  summary: {
    currency: "USD",
    current: {
      evidenceAvailable: true,
      compatiblePaidSpend: 120,
      exactMappedSpend: 80,
      sharedSpend: 20,
      unmappedSpend: 20,
      ambiguousObservedSpend: 0,
      mappingCoverage: 2 / 3,
      missingAccountIds: [],
      exactMappedSpendByProvider: [{ provider: "META", spend: 80 }],
    },
    comparison: {},
    change: { compatiblePaidSpend: 0.1 },
    limitations: [],
  },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true },
  items: [{
    product: { id: "product-1", shopifyProductId: "1001", title: "Production-ready product", status: "ACTIVE" },
    mapping: {
      confidence: 0.92,
      merchantConfirmed: false,
      exactMappedAdCount: 1,
      limitations: [],
      evidence: [{
        provider: "META",
        account,
        mappingType: "EXACT",
        granularity: "PRODUCT",
        source: "LANDING_PAGE",
        confidence: 0.92,
        evidence: null,
        merchantConfirmed: false,
        ad: { id: "ad-1", providerEntityId: "provider-ad", name: "Ad fixture", targetScope: "PRODUCT" },
        campaign: { id: "campaign-1", providerEntityId: "provider-campaign", name: "Campaign fixture" },
        group: { id: "group-1", providerEntityId: "provider-group", kind: "AD_SET", name: "Group fixture" },
      }],
    },
    current: {
      commerce: { evidenceAvailable: true, netProductRevenue: 600, contributionBeforeAds: 250, netUnits: 20, costCoverage: 1 },
      advertising: { evidenceAvailable: true, spend: 80, impressions: 8_000, clicks: 240, providerConversions: 8, providerConversionValue: 400, byProvider: [{ provider: "META", spend: 80, impressions: 8_000, clicks: 240, providerConversions: 8, providerConversionValue: 400 }] },
      storefront: { available: true, metrics: { sessions: 300 } },
      inventory: { evidenceAvailable: true, available: 42, unitsPerDay: 2, daysCover: 21, state: "HEALTHY" },
      intelligence: { contributionAfterAds: 170, inventoryPressure: "NORMAL", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: [] },
    },
    comparison: {
      commerce: { netProductRevenue: 520, contributionBeforeAds: 215, netUnits: 18 },
      advertising: { evidenceAvailable: true, spend: 72, impressions: 7_000, clicks: 210, providerConversions: 7, providerConversionValue: 350, byProvider: [{ provider: "META", spend: 72, impressions: 7_000, clicks: 210, providerConversions: 7, providerConversionValue: 350 }] },
      storefront: { available: true, metrics: { sessions: 280 } },
      intelligence: { contributionAfterAds: 143 },
    },
    change: {
      commerce: { netProductRevenue: 0.154, netUnits: 0.111, contributionBeforeAds: 0.163 },
      advertising: { spend: 0.111, impressions: 0.143, clicks: 0.143 },
      contributionAfterAds: 0.189,
    },
  }],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
};

const mappingSummary = {
  totalAds: 1,
  scopes: { PRODUCT: 1, UNKNOWN: 0 },
  merchantConfirmedMappings: 1,
  merchantConfirmedCollectionMappings: 0,
};

const mappingList = {
  items: [{
    metaAdId: "provider-ad",
    name: "Mapped Meta ad",
    targetScope: "PRODUCT",
    targetScopeConfidence: 0.95,
    targetScopeEvidence: {},
    effectiveStatus: "ACTIVE",
    creative: { thumbnailUrl: null, imageUrl: null, title: "Creative fixture", productSetId: null },
    productMappings: [{
      id: "mapping-1",
      granularity: "PRODUCT",
      optionSelector: null,
      source: "LANDING_PAGE",
      confidence: 0.95,
      evidenceJson: {},
      landingUrl: "https://example.test/products/fixture",
      isMerchantConfirmed: true,
      product: { id: "product-1", shopifyProductId: "1001", title: "Production-ready product", handle: "production-ready-product" },
      variant: null,
      catalogItem: null,
    }],
    collectionMappings: [],
  }],
  total: 1,
  page: 1,
  limit: 50,
};

async function installMarketingMocks(page: Page) {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: scopeOverview() },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/campaigns": { json: hierarchy("CAMPAIGN") },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/groups": { json: hierarchy("GROUP") },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/ads": { json: hierarchy("AD") },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/creatives": { json: hierarchy("CREATIVE") },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: productAds },
    "GET /v1/stores/store_test_1/integrations/meta/mappings/summary": { json: mappingSummary },
    "GET /v1/stores/store_test_1/integrations/meta/mappings/ads": { json: mappingList },
  });
}

async function expectContainedOperatingTable(page: Page) {
  const table = page.locator(".v1-data-surface .v1-analytics-table").first();
  await expect(table).toBeVisible();
  const wrap = table.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' table-wrap ')][1]");
  await expect(wrap).toBeVisible();
  const layout = await wrap.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      overflowX: style.overflowX,
      wrapWidth: element.clientWidth,
      contentWidth: element.scrollWidth,
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });
  expect(["auto", "scroll"]).toContain(layout.overflowX);
  expect(layout.contentWidth).toBeGreaterThanOrEqual(layout.wrapWidth);
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth + 1);
}

for (const route of [
  "/app/ads/campaigns",
  "/app/ads/groups",
  "/app/ads/ads",
  "/app/ads/creatives",
] as const) {
  test(`${route} renders as a contained production operating table`, async ({ page }) => {
    await installMarketingMocks(page);
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto(route);
    await expect(page.locator(".marketing-entity-page")).toBeVisible();
    await expectContainedOperatingTable(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
}

test("Product × Ads uses the hardened operating surface and keeps the page itself overflow-safe", async ({ page }) => {
  await installMarketingMocks(page);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/app/intelligence/product-ads");
  await expect(page.locator(".product-ads-page")).toBeVisible();
  await expect(page.getByText("Production-ready product", { exact: true }).first()).toBeVisible();
  await expectContainedOperatingTable(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("Mappings renders mapping health and a contained production review table", async ({ page }) => {
  await installMarketingMocks(page);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/app/mappings");
  await expect(page.locator(".mappings-page")).toBeVisible();
  await expect(page.locator(".stride-v2-mapping-health")).toBeVisible();
  await expect(page.getByText("Mapped Meta ad", { exact: true })).toBeVisible();
  await expectContainedOperatingTable(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("paid-media trend uses a structured empty state instead of loose raw copy", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: scopeOverview() },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/daily": { json: { window: reportWindow, provider: "ALL", accounts: [account], points: [], methodology: "CANONICAL_PROVIDER_DAILY_FACTS_NO_CURRENCY_CONVERSION" } },
  });
  await page.goto("/app/ads?currency=USD");
  const state = page.locator(".paid-trend-state-empty");
  await expect(state).toBeVisible();
  await expect(state.getByText("No delivery recorded for this scope.", { exact: true })).toBeVisible();
  await expect(page.locator(".paid-trend-methodology")).toContainText("Provider attribution");
  await expect(page.getByText("No daily delivery recorded for this currency and period.", { exact: true })).toHaveCount(0);
});
