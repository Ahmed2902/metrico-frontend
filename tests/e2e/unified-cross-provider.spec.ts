import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const window = {
  current: { from: "2026-08-25", to: "2026-09-23" },
  comparison: { from: "2026-07-26", to: "2026-08-24" },
  days: 30,
};

const accounts = [
  { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_meta", name: "Meta Main", currency: "USD" },
  { id: "22222222-2222-4222-8222-222222222222", provider: "TIKTOK", providerEntityId: "tt_main", name: "TikTok Main", currency: "USD" },
  { id: "33333333-3333-4333-8333-333333333333", provider: "GOOGLE_ADS", providerEntityId: "1234567890", name: "Google Main", currency: "USD" },
  { id: "44444444-4444-4444-8444-444444444444", provider: "GOOGLE_ADS", providerEntityId: "0987654321", name: "Google EUR", currency: "EUR" },
];

function metrics(spend: number | null, impressions = 1000, clicks = 50, conversions: number | null = 5, value: number | null = 500) {
  return {
    evidenceAvailable: spend !== null,
    sourceRows: spend === null ? 0 : 1,
    spend,
    impressions: spend === null ? null : impressions,
    clicks: spend === null ? null : clicks,
    ctr: spend === null ? null : clicks / impressions,
    cpc: spend === null || !clicks ? null : spend / clicks,
    cpm: spend === null || !impressions ? null : (spend / impressions) * 1000,
    providerConversions: spend === null ? null : conversions,
    providerConversionValue: spend === null ? null : value,
    providerRoas: spend && value != null ? value / spend : null,
    reach: null,
    latestSyncedAt: "2026-09-23T07:00:00.000Z",
  };
}

const noChange = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  ctr: 0,
  cpc: 0,
  cpm: 0,
  providerConversions: 0,
  providerConversionValue: 0,
  providerRoas: 0,
  reach: null,
};

function providerEvidence(provider: "META" | "TIKTOK" | "GOOGLE_ADS", currency: string, spend: number) {
  return {
    provider,
    currency,
    accountIds: accounts.filter((account) => account.provider === provider && account.currency === currency).map((account) => account.id),
    current: metrics(spend),
    comparison: metrics(spend * 0.8),
    change: noChange,
    absoluteChange: noChange,
  };
}

function unifiedOverview(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: "ALL", accountId: null, currency: null },
    window,
    accounts,
    counts: { accounts: 4, campaigns: 4, groups: 4, ads: 3, creatives: 2 },
    providerEvidence: [providerEvidence("META", "USD", 100), providerEvidence("TIKTOK", "USD", 80), providerEvidence("GOOGLE_ADS", "USD", 120), providerEvidence("GOOGLE_ADS", "EUR", 60)],
    accountEvidence: [],
    commerce: { current: { netOrderValue: 2000 }, comparison: { netOrderValue: 1800 }, change: { netOrderValue: 0.111 } },
    blendedEconomics: {
      currency: "USD",
      current: { compatiblePaidSpend: 300, mer: 6.6667, adSpendRatio: 0.15, contributionBeforeAdvertising: 900, contributionAfterAdvertising: 600, evidenceAvailable: true, missingAccountIds: [], unknownCurrencyAccountIds: [], excludedCurrencyAccountIds: [accounts[3]!.id] },
      comparison: { compatiblePaidSpend: 240, mer: 7.5, adSpendRatio: 0.133, contributionBeforeAdvertising: 800, contributionAfterAdvertising: 560, evidenceAvailable: true, missingAccountIds: [], unknownCurrencyAccountIds: [], excludedCurrencyAccountIds: [accounts[3]!.id] },
      change: { compatiblePaidSpend: 0.25, mer: -0.111, adSpendRatio: 0.128, contributionBeforeAdvertising: 0.125, contributionAfterAdvertising: 0.071 },
      absoluteChange: {},
      limitations: ["EUR spend remains separate from USD Shopify economics."],
    },
    dataQuality: { confidence: "MEDIUM", items: [{ code: "CURRENCY_MISMATCH", status: "WARNING", surface: "PAID_MEDIA", message: "EUR advertising evidence is excluded from USD blended economics.", provider: "GOOGLE_ADS", accountId: accounts[3]!.id }], confidenceMethodology: "Deterministic evidence rubric." },
    capabilities: { reach: { available: false, reason: "Period reach is unavailable across the normalized provider contract." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider-attributed conversion value can overlap and is not Shopify revenue." } },
    methodology: { attribution: "Provider reported", missingEvidence: "Missing is not zero" },
    ...overrides,
  };
}

function entity(kind: "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE", id: string, provider: "META" | "TIKTOK" | "GOOGLE_ADS", name: string, groupKind?: string) {
  const account = accounts.find((value) => value.provider === provider)!;
  return {
    entity: {
      id,
      providerEntityId: `external_${id}`,
      kind,
      name,
      status: "ENABLED",
      effectiveStatus: "ACTIVE",
      account,
      campaign: kind === "CAMPAIGN" ? undefined : { id: "campaign_parent", providerEntityId: "parent", name: "Parent campaign" },
      group: kind === "AD" ? { id: "group_parent", providerEntityId: "group_ext", kind: groupKind ?? "AD_GROUP", name: "Parent group" } : null,
      metadata: groupKind ? { groupKind } : {},
    },
    currency: "USD",
    current: metrics(100),
    comparison: metrics(80),
    change: noChange,
    intelligence: { confidence: "HIGH", signals: [], limitations: [] },
  };
}

function entityList(kind: "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE", items: unknown[]) {
  return { schemaVersion: "2.0", entityKind: kind, filters: { provider: "ALL", accountId: null, currency: null }, window, attributionMeaning: "Provider evidence, not Shopify revenue.", items, pagination: { page: 1, limit: 50, total: items.length, totalPages: 1 }, capabilities: { groupVocabulary: "GROUP", groupKinds: ["AD_SET", "AD_GROUP", "ASSET_GROUP"], providerSpecificCreativeEvidence: true, pmaxFakeAdsCreated: false } };
}

const productAdsList = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: { contributionAfterAds: "SHOPIFY_CONTRIBUTION_BEFORE_ADS_MINUS_EXACT_MAPPED_PAID_SPEND" },
  summary: {
    currency: "USD",
    current: { evidenceAvailable: true, compatiblePaidSpend: 300, exactMappedSpend: 140, sharedSpend: 60, unmappedSpend: 100, ambiguousObservedSpend: 25, mappingCoverage: 140 / 300, missingAccountIds: [], exactMappedSpendByProvider: [{ provider: "META", spend: 40 }, { provider: "GOOGLE_ADS", spend: 100 }] },
    comparison: {},
    change: { compatiblePaidSpend: 0.1, exactMappedSpend: 0.2, sharedSpend: 0, unmappedSpend: -0.1, mappingCoverage: 0.05 },
    limitations: ["Shared and ambiguous spend is never allocated to Shopify products.", "Performance Max or Shopping spend without defensible product-level canonical mappings remains unmapped."],
  },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true },
  items: [{
    product: { id: "product_1", shopifyProductId: "gid://shopify/Product/1", title: "Unified Hero", status: "ACTIVE" },
    mapping: { confidence: 0.92, merchantConfirmed: false, exactMappedAdCount: 2, limitations: ["SHARED_MAPPING_SPEND_UNALLOCATED"], evidence: [{ provider: "META", account: accounts[0], mappingType: "EXACT", granularity: "PRODUCT", source: "FINAL_URL", confidence: 0.92, evidence: {}, merchantConfirmed: false, ad: { id: "ad_meta", providerEntityId: "meta_ad", name: "Meta exact", targetScope: "SINGLE_PRODUCT" }, campaign: { id: "campaign_meta", providerEntityId: "c_meta", name: "Meta campaign" }, group: { id: "group_meta", providerEntityId: "g_meta", kind: "AD_SET", name: "Meta set" } }, { provider: "GOOGLE_ADS", account: accounts[2], mappingType: "EXACT", granularity: "PRODUCT", source: "FINAL_URL", confidence: 0.95, evidence: {}, merchantConfirmed: false, ad: { id: "ad_google", providerEntityId: "google_ad", name: "Google exact", targetScope: "SINGLE_PRODUCT" }, campaign: { id: "campaign_google", providerEntityId: "c_google", name: "Google campaign" }, group: { id: "group_google", providerEntityId: "g_google", kind: "AD_GROUP", name: "Google group" } }] },
    current: { commerce: { evidenceAvailable: true, netProductRevenue: 1000, contributionBeforeAds: 500, netUnits: 10, costCoverage: 1 }, advertising: { evidenceAvailable: true, spend: 140, impressions: 2000, clicks: 100, providerConversions: 8, providerConversionValue: 900, byProvider: [{ provider: "META", spend: 40, impressions: 700, clicks: 35, providerConversions: 3, providerConversionValue: 300 }, { provider: "GOOGLE_ADS", spend: 100, impressions: 1300, clicks: 65, providerConversions: 5, providerConversionValue: 600 }] }, storefront: { available: true, metrics: { sessions: 120, viewToCartRate: 0.15 } }, inventory: { evidenceAvailable: true, available: 30, unitsPerDay: 1, daysCover: 30, state: "HEALTHY" }, intelligence: { contributionAfterAds: 360, inventoryPressure: "HEALTHY", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: ["SHARED_MAPPING_SPEND_UNALLOCATED"] } },
    comparison: { commerce: { netProductRevenue: 900, contributionBeforeAds: 450, netUnits: 9 }, advertising: { evidenceAvailable: true, spend: 120, impressions: 1800, clicks: 90, providerConversions: 7, providerConversionValue: 800, byProvider: [] }, storefront: { available: true, metrics: {} }, intelligence: { contributionAfterAds: 330 } },
    change: { commerce: { netProductRevenue: 0.111, netUnits: 0.111, contributionBeforeAds: 0.111 }, advertising: { spend: 0.167, impressions: 0.111, clicks: 0.111 }, contributionAfterAds: 0.091 },
  }],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
};

const productAdsDetail = { ...productAdsList, ...productAdsList.items[0] };

function recommendation(id: string, confidence: "LOW" | "MEDIUM" | "HIGH", state: "OPEN" | "REVIEWED" | "DISMISSED" | "RESOLVED") {
  return {
    ruleId: id,
    ruleVersion: "1",
    category: "PAID_MEDIA_EFFICIENCY",
    severity: confidence === "HIGH" ? "HIGH" : confidence === "MEDIUM" ? "MEDIUM" : "LOW",
    entityType: "CAMPAIGN",
    entityId: `campaign_${id}`,
    externalEntityId: `ext_${id}`,
    entityName: `${confidence} campaign`,
    title: `${confidence} evidence finding`,
    summary: "Provider evidence changed versus the comparison period.",
    suggestedAction: "Investigate the evidence before changing budget.",
    impactScore: 0.6,
    confidenceScore: confidence === "HIGH" ? 0.9 : confidence === "MEDIUM" ? 0.65 : 0.35,
    urgencyScore: 0.5,
    evidenceQuality: confidence,
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: confidence === "LOW" ? [{ code: "CURRENT_PROVIDER_EVIDENCE_MISSING", message: "Current provider evidence is limited." }] : [],
    observationStart: "2026-08-25T00:00:00.000Z",
    observationEnd: "2026-09-23T00:00:00.000Z",
    comparisonStart: "2026-07-26T00:00:00.000Z",
    comparisonEnd: "2026-08-24T00:00:00.000Z",
    evidence: { provider: "META", current: { spend: 100 }, comparison: { spend: 80 }, signal: { spendChange: 0.25 } },
    priority: 0.6,
    decisionAction: "INVESTIGATE",
    decisionConfidence: confidence,
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Investigate current provider evidence.",
    occurrenceKey: `occ_${id}`,
    lifecycleState: state,
    lifecycleUpdatedAt: "2026-09-23T07:00:00.000Z",
  };
}

const decisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-23T07:00:00.000Z",
  truthModel: unifiedOverview().truthModel,
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  recommendations: [recommendation("low", "LOW", "OPEN"), recommendation("medium", "MEDIUM", "REVIEWED"), recommendation("high", "HIGH", "RESOLVED")],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Missing/limited evidence.", MEDIUM: "Usable with limitations.", HIGH: "Sufficient current and comparison evidence." }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "MEDIUM", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: ["Provider attribution remains provider-reported evidence."],
};

const quality = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  confidence: "LOW",
  items: [
    { code: "PROVIDER_NOT_SELECTED", status: "BLOCKED", surface: "PAID_MEDIA", message: "A provider account must be selected.", provider: "TIKTOK" },
    { code: "PARTIAL_SYNC", status: "WARNING", surface: "PAID_MEDIA", message: "The latest provider sync completed partially.", provider: "GOOGLE_ADS", accountId: accounts[2]!.id },
    { code: "CURRENCY_MISMATCH", status: "WARNING", surface: "PAID_MEDIA", message: "Some selected advertising evidence uses another currency." },
    { code: "PIXEL_STALE", status: "WARNING", surface: "STOREFRONT", message: "Stride Pixel has not observed an event recently." },
    { code: "AMBIGUOUS_MAPPING", status: "WARNING", surface: "PRODUCT_ADS", message: "Ambiguous product mapping remains unallocated." },
    { code: "PMAX_PRODUCT_ALLOCATION_LIMITATION", status: "WARNING", surface: "PRODUCT_ADS", message: "PMax spend without exact mapping remains shared or unmapped.", provider: "GOOGLE_ADS" },
    { code: "QUALITY_AUDIT_BOUNDED", status: "WARNING", surface: "DATA_QUALITY", message: "Entity-level inspection is bounded.", metrics: { maxPerEntityType: 100 } },
  ],
  evaluationBounds: { maxPerEntityType: 100, truncated: true },
  capabilities: {},
  methodology: { confidence: "Deterministic evidence quality.", missingEvidence: "Missing evidence is never treated as zero.", attribution: "Provider attribution stays provider-reported evidence; Shopify remains commerce truth." },
};

test("Advertising supports All/TikTok/Google unified filters while Meta keeps the stabilized compatibility view", async ({ page }) => {
  const requests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      requests.push(new URL(request.url()));
      return { json: unifiedOverview() };
    },
  });

  await page.goto("/app/ads?provider=ALL");
  await expect(page.getByRole("heading", { name: "Paid-media overview" })).toBeVisible();
  await expect(page.getByText("$300.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Unavailable", exact: true }).first()).toBeVisible();
  await expect(page.getByText("Provider conversion value is attribution data, not Shopify revenue.")).toBeVisible();

  await page.getByLabel("Advertising currency").selectOption("USD");
  await expect.poll(() => requests.at(-1)?.searchParams.get("currency")).toBe("USD");
  await page.getByLabel("Advertising account").selectOption(accounts[0]!.id);
  await expect.poll(() => requests.at(-1)?.searchParams.get("accountId")).toBe(accounts[0]!.id);

  const readsBeforeMeta = requests.length;
  await page.goto("/app/ads?provider=META");
  await expect.poll(() => requests.length).toBe(readsBeforeMeta);

  for (const provider of ["TIKTOK", "GOOGLE_ADS"] as const) {
    await page.goto(`/app/ads?provider=${provider}`);
    await expect.poll(() => requests.at(-1)?.searchParams.get("provider")).toBe(provider);
  }
});

test("hierarchy preserves provider-native group labels and never fabricates PMax Ads", async ({ page }) => {
  const groups = entityList("GROUP", [
    entity("GROUP", "group_meta", "META", "Meta set", "AD_SET"),
    entity("GROUP", "group_tt", "TIKTOK", "TikTok group", "AD_GROUP"),
    entity("GROUP", "group_google", "GOOGLE_ADS", "Google group", "AD_GROUP"),
    entity("GROUP", "group_pmax", "GOOGLE_ADS", "PMax assets", "ASSET_GROUP"),
  ]);
  const ads = entityList("AD", [entity("AD", "ad_google_standard", "GOOGLE_ADS", "Responsive search ad", "AD_GROUP")]);
  const creatives = entityList("CREATIVE", []);
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified/groups": { json: groups },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/ads": { json: ads },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/creatives": { json: creatives },
  });

  await page.goto("/app/ads/groups?provider=ALL");
  await expect(page.getByText("Ad Set", { exact: true })).toBeVisible();
  await expect(page.getByText("Ad Group", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Asset Group · Performance Max", { exact: true })).toBeVisible();

  await page.goto("/app/ads/ads?provider=GOOGLE_ADS");
  await expect(page.getByText("Performance Max has no fabricated Ad layer.")).toBeVisible();
  await expect(page.getByText("Responsive search ad", { exact: true })).toBeVisible();
  await expect(page.getByText("PMax assets", { exact: true })).toHaveCount(0);

  await page.goto("/app/ads/creatives?provider=TIKTOK");
  await expect(page.getByText("Creative and asset data is provider-specific.")).toBeVisible();
  await expect(page.getByText("No creatives / assets exist for this scope and range.")).toBeVisible();
});

test("Product Ads keeps exact, shared, ambiguous and PMax allocation semantics and preserves quick-view scope", async ({ page }) => {
  const detailRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverview() },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: productAdsList },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified/product_1": (request) => {
      detailRequests.push(new URL(request.url()));
      return { json: productAdsDetail };
    },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });

  await page.goto(`/app/intelligence/product-ads?provider=ALL&accountId=${accounts[0]!.id}&currency=USD`);
  await expect(page.getByText("$140.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("$60.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("$100.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Performance Max or Shopping spend/)).toBeVisible();
  await expect(page.getByText(/Meta \$40\.00 · Google Ads \$100\.00/)).toBeVisible();

  await page.getByRole("button", { name: "Quick view →" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(() => detailRequests.at(-1)?.searchParams.get("provider")).toBe("ALL");
  await expect.poll(() => detailRequests.at(-1)?.searchParams.get("accountId")).toBe(accounts[0]!.id);
  await expect.poll(() => detailRequests.at(-1)?.searchParams.get("currency")).toBe("USD");
  await expect.poll(() => detailRequests.at(-1)?.searchParams.get("days")).toBe("30");
});

test("Findings hide internal confidence scores while preserving lifecycle state", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverview() },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });

  await page.goto("/app/intelligence?provider=ALL");
  await expect(page.getByText("Threshold model", { exact: true })).toBeVisible();
  await expect(page.getByText("Deterministic rules", { exact: true })).toBeVisible();
  await expect(page.getByText("Evidence quality, not probability.")).toHaveCount(0);
  await expect(page.getByText(/% confidence/i)).toHaveCount(0);
  await expect(page.getByText("LOW evidence finding")).toBeVisible();
  await expect(page.getByText("MEDIUM evidence finding")).toBeVisible();
  await expect(page.getByText("HIGH evidence finding")).toHaveCount(0);
  await page.getByRole("button", { name: "All · 3" }).click();
  await expect(page.getByText("HIGH evidence finding")).toBeVisible();
  await expect(page.locator('article[data-lifecycle-state="REVIEWED"]')).toBeVisible();
  await expect(page.locator('article[data-lifecycle-state="RESOLVED"]')).toBeVisible();
});

test("Data Quality distinguishes provider, sync, currency, Pixel, mapping, PMax and bounded-audit limitations", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverview() },
    "GET /v1/stores/store_test_1/analytics/unified/data-quality": { json: quality },
  });

  await page.goto("/app/settings/data-quality?provider=ALL");
  for (const label of ["Provider Not Selected", "Partial Sync", "Currency Mismatch", "Pixel Stale", "Ambiguous Mapping", "Pmax Product Allocation Limitation", "Quality Audit Bounded"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Entity-level quality inspection was truncated.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Integrations →" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Storefront →" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Product × Ads →" }).first()).toBeVisible();
});
