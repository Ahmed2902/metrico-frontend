export const unifiedWindow = {
  current: { from: "2026-09-01", to: "2026-09-23" },
  comparison: { from: "2026-08-09", to: "2026-08-31" },
  days: 23,
};

export const unifiedAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  provider: "META",
  providerEntityId: "act_meta",
  name: "Meta Main",
  currency: "USD",
};

const currentMetrics = {
  evidenceAvailable: true,
  sourceRows: 1,
  spend: 100,
  impressions: 1000,
  clicks: 50,
  ctr: 0.05,
  cpc: 2,
  cpm: 100,
  providerConversions: 5,
  providerConversionValue: 500,
  providerRoas: 5,
  reach: null,
  latestSyncedAt: "2026-09-23T08:00:00.000Z",
};

export const unifiedOverviewFixture = {
  schemaVersion: "2.0",
  truthModel: {
    commerce: "SHOPIFY",
    paidMedia: "PROVIDER_REPORTED_ATTRIBUTION",
    storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED",
    intelligence: "STRIDE_DETERMINISTIC_RULES",
  },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: unifiedWindow,
  accounts: [unifiedAccount],
  counts: { accounts: 1, campaigns: 1, groups: 1, ads: 1, creatives: 1 },
  providerEvidence: [{
    provider: "META",
    currency: "USD",
    accountIds: [unifiedAccount.id],
    current: currentMetrics,
    comparison: { ...currentMetrics, spend: 80, providerConversionValue: 400 },
    change: { spend: 0.25, impressions: 0, clicks: 0, ctr: 0, cpc: 0.25, cpm: 0.25, providerConversions: 0, providerConversionValue: 0.25, providerRoas: 0, reach: null },
  }],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 1000 }, comparison: { netOrderValue: 900 }, change: { netOrderValue: 0.111 } },
  blendedEconomics: {
    currency: "USD",
    current: { compatiblePaidSpend: 100, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 600, contributionAfterAdvertising: 500, evidenceAvailable: true, missingAccountIds: [] },
    comparison: { compatiblePaidSpend: 80, mer: 11.25, adSpendRatio: 0.089, contributionBeforeAdvertising: 550, contributionAfterAdvertising: 470, evidenceAvailable: true, missingAccountIds: [] },
    change: { compatiblePaidSpend: 0.25, mer: -0.111, adSpendRatio: 0.124, contributionAfterAdvertising: 0.064 },
    limitations: [],
  },
  dataQuality: { confidence: "HIGH", items: [] },
  capabilities: {
    reach: { available: false, reason: "Period reach is unavailable." },
    providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." },
  },
  methodology: {},
};

export function unifiedRecommendationFixture(overrides: Record<string, unknown> = {}) {
  return {
    ruleId: "paid_media_efficiency",
    ruleVersion: "1",
    category: "PAID_MEDIA_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "campaign_1",
    externalEntityId: "provider_campaign_1",
    entityName: "Unified campaign",
    title: "Paid-media efficiency deteriorated",
    summary: "Provider spend increased while provider-reported efficiency weakened.",
    suggestedAction: "Review delivery before changing budget.",
    impactScore: 0.8,
    confidenceScore: 0.9,
    urgencyScore: 0.8,
    evidenceQuality: "HIGH",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [],
    observationStart: "2026-09-01T00:00:00.000Z",
    observationEnd: "2026-09-23T00:00:00.000Z",
    comparisonStart: "2026-08-09T00:00:00.000Z",
    comparisonEnd: "2026-08-31T00:00:00.000Z",
    evidence: {
      provider: "GOOGLE_ADS",
      currency: "USD",
      current: { spend: 120, impressions: 1200, clicks: 60, ctr: 0.05, cpc: 2, cpm: 100, providerConversions: 6, providerConversionValue: 600, providerRoas: 5 },
      comparison: { spend: 80, impressions: 1000, clicks: 55, ctr: 0.055, cpc: 1.45, cpm: 80, providerConversions: 7, providerConversionValue: 700, providerRoas: 8.75 },
      signal: { spendChange: 0.5, providerRoasChange: -0.429 },
    },
    priority: 0.8,
    decisionAction: "HOLD",
    decisionConfidence: "HIGH",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Hold further scaling and inspect the deterioration.",
    occurrenceKey: "occ_paid_media_efficiency",
    lifecycleState: "OPEN",
    lifecycleUpdatedAt: null,
    ...overrides,
  };
}

export function unifiedDecisionResponse(recommendations: unknown[], overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "2.0",
    generatedAt: "2026-09-23T08:00:00.000Z",
    truthModel: unifiedOverviewFixture.truthModel,
    filters: { provider: "ALL", accountId: null, currency: null },
    window: unifiedWindow,
    recommendations,
    confidenceModel: {
      type: "DETERMINISTIC_ENUM",
      levels: ["LOW", "MEDIUM", "HIGH"],
      criteria: { LOW: "Limited evidence", MEDIUM: "Usable with limitations", HIGH: "Strong evidence" },
      rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 },
      weightsAreProbabilities: false,
    },
    dataQuality: { confidence: "HIGH", items: [] },
    evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
    limitations: [],
    ...overrides,
  };
}
