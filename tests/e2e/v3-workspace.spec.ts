import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const commerce = {
  orders: 90,
  units: 130,
  orderValue: 13_000,
  refunds: 500,
  netOrderValue: 12_500,
  discounts: 300,
  aov: 138.89,
  newOrders: 60,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const comparisonCommerce = {
  orders: 80,
  units: 112,
  orderValue: 10_400,
  refunds: 400,
  netOrderValue: 10_000,
  discounts: 240,
  aov: 125,
  newOrders: 50,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const commerceChange = {
  orders: 0.125,
  units: 0.161,
  orderValue: 0.25,
  refunds: 0.25,
  netOrderValue: 0.25,
  discounts: 0.25,
  aov: 0.111,
  newOrders: 0.2,
  returningOrders: 0,
  unknownCustomerOrders: 0,
};
const meta = { spend: 2_500, impressions: 100_000 };

const customerSegment = (current: typeof commerce, comparison: typeof commerce, change: typeof commerceChange) => ({
  current,
  comparison,
  change,
});

const dashboard = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-22", to: "2026-09-20" },
      comparison: { from: "2026-07-23", to: "2026-08-21" },
    },
    currency: "USD",
    commerce: {
      current: commerce,
      comparison: comparisonCommerce,
      change: commerceChange,
    },
    profitability: {
      current: { contributionAfterAds: 5_000, costCoverage: 0.95 },
      comparison: { contributionAfterAds: 3_900, costCoverage: 0.9 },
      change: { contributionAfterAds: 0.282 },
      sameCurrencyAdSpendAvailable: true,
      excludedMetaCurrencies: [],
    },
    advertising: [{
      currency: "USD",
      current: meta,
      comparison: { spend: 2_000, impressions: 90_000 },
      change: { spend: 0.25 },
    }],
    blended: {
      current: { mer: 5, metaSpend: 2_500 },
      comparison: { mer: 5, metaSpend: 2_000 },
      change: { mer: 0, metaSpend: 0.25 },
      sameCurrencySpendAvailable: true,
    },
    availability: {
      shopify: {
        connected: true,
        lastStoreSyncedAt: "2026-09-20T09:00:00.000Z",
        orderHistory: { syncReady: true },
      },
      meta: {
        connected: true,
        selectedAdAccounts: 1,
        lastInsightsSyncedAt: "2026-09-20T09:00:00.000Z",
      },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: {
      available: true,
      data: {
        evaluatedAt: "2026-09-20T09:00:00.000Z",
        highPriorityCount: 1,
        recommendations: [{
          ruleId: "campaign_efficiency_deterioration",
          category: "CAMPAIGN_EFFICIENCY",
          severity: "HIGH",
          entityId: "campaign_1",
          title: "Campaign efficiency weakened",
          suggestedAction: "Review the campaign.",
          decisionAction: "REDUCE",
          decisionMessage: "Cap further spend while you investigate.",
        }],
      },
    },
    inventory: {
      available: true,
      data: {
        inventoryMode: "TRUSTED",
        items: [{
          inventoryItemId: "inventory_1",
          product: { id: "product_1", title: "Hero Product" },
          variant: { id: "variant_1", title: "Default", displayName: "Default" },
          available: 12,
          incoming: 0,
          unitsSoldInWindow: 45,
          unitsPerDay: 1.5,
          daysCover: 8,
        }],
      },
    },
    recentOrders: { available: false, data: null },
    performance: {
      available: true,
      data: {
        points: [
          { date: "2026-09-18", commerce: { netOrderValue: 380, refunds: 12, orders: 28, units: 39 }, advertising: { spend: 80 }, blended: { mer: 4.75 } },
          { date: "2026-09-19", commerce: { netOrderValue: 450, refunds: 8, orders: 31, units: 45 }, advertising: { spend: 90 }, blended: { mer: 5 } },
          { date: "2026-09-20", commerce: { netOrderValue: 520, refunds: 10, orders: 35, units: 51 }, advertising: { spend: 105 }, blended: { mer: 4.95 } },
        ],
      },
    },
    topProducts: {
      available: true,
      data: [
        { product: { id: "product_1", title: "Hero Product" }, orderCount: 40, netUnits: 52, netRevenue: 6_800 },
        { product: { id: "product_2", title: "Runner-up Product" }, orderCount: 22, netUnits: 28, netRevenue: 3_400 },
      ],
    },
    customers: {
      available: true,
      data: {
        window: {
          days: 30,
          current: { from: "2026-08-22", to: "2026-09-20" },
          comparison: { from: "2026-07-23", to: "2026-08-21" },
        },
        currency: "USD",
        methodology: "SHOPIFY_CUSTOMER_ORDER_CLASSIFICATION",
        coverage: { current: 85 / 90, comparison: 75 / 80 },
        total: customerSegment(commerce, comparisonCommerce, commerceChange),
        segments: {
          new: customerSegment(
            { ...commerce, orders: 60, units: 84, netOrderValue: 8_100, aov: 135 },
            { ...comparisonCommerce, orders: 50, units: 70, netOrderValue: 6_400, aov: 128 },
            { ...commerceChange, orders: 0.2, units: 0.2, netOrderValue: 0.266, aov: 0.055 },
          ),
          returning: customerSegment(
            { ...commerce, orders: 25, units: 40, netOrderValue: 3_900, aov: 156 },
            { ...comparisonCommerce, orders: 25, units: 37, netOrderValue: 3_200, aov: 128 },
            { ...commerceChange, orders: 0, units: 0.081, netOrderValue: 0.219, aov: 0.219 },
          ),
          unknown: customerSegment(
            { ...commerce, orders: 5, units: 6, netOrderValue: 500, aov: 100 },
            { ...comparisonCommerce, orders: 5, units: 5, netOrderValue: 400, aov: 80 },
            { ...commerceChange, orders: 0, units: 0.2, netOrderValue: 0.25, aov: 0.25 },
          ),
        },
      },
    },
    acquisitionSources: {
      available: true,
      data: {
        methodology: "FIRST_TOUCH_PAID_PLATFORM",
        items: [
          { platform: "FACEBOOK", currentSessions: 2_600, comparisonSessions: 2_200, change: 0.1818 },
          { platform: "GOOGLE", currentSessions: 2_100, comparisonSessions: 1_900, change: 0.1053 },
          { platform: "INSTAGRAM", currentSessions: 1_600, comparisonSessions: 1_500, change: 0.0667 },
          { platform: "META", currentSessions: 300, comparisonSessions: 250, change: 0.2 },
        ],
      },
    },
  },
};

function unifiedHome(available = true) {
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: "ALL", accountId: null, currency: null },
    window: dashboard.overview.window,
    accounts: [{ id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" }],
    counts: { accounts: 1 },
    providerEvidence: [{
      provider: "META",
      currency: "USD",
      accountIds: ["11111111-1111-4111-8111-111111111111"],
      current: { evidenceAvailable: available, sourceRows: available ? 1 : 0, spend: available ? 2_500 : null, impressions: available ? 100_000 : null, clicks: available ? 2_000 : null, ctr: available ? 0.02 : null, cpc: available ? 1.25 : null, cpm: available ? 25 : null, providerConversions: available ? 23.42 : null, providerConversionValue: available ? 5_500 : null, providerRoas: available ? 2.2 : null, reach: null },
      comparison: { evidenceAvailable: true, sourceRows: 1, spend: 2_000, impressions: 90_000, clicks: 1_800, ctr: 0.02, cpc: 1.111, cpm: 22.22, providerConversions: 20, providerConversionValue: 5_000, providerRoas: 2.5, reach: null },
      change: { spend: 0.25, impressions: 0.111, clicks: 0.111, ctr: 0, cpc: 0.125, cpm: 0.125, providerConversions: 0.171, providerConversionValue: 0.1, providerRoas: -0.12, reach: null },
      absoluteChange: {},
    }],
    accountEvidence: [],
    commerce: { current: { netOrderValue: 12_500 }, comparison: { netOrderValue: 10_000 }, change: { netOrderValue: 0.25 } },
    blendedEconomics: {
      currency: "USD",
      current: { compatiblePaidSpend: available ? 2_500 : null, mer: available ? 5 : null, adSpendRatio: available ? 0.2 : null, contributionBeforeAdvertising: 7_500, contributionAfterAdvertising: available ? 5_000 : null, evidenceAvailable: available, missingAccountIds: available ? [] : ["11111111-1111-4111-8111-111111111111"] },
      comparison: { compatiblePaidSpend: 2_000, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 5_900, contributionAfterAdvertising: 3_900, evidenceAvailable: true, missingAccountIds: [] },
      change: { compatiblePaidSpend: available ? 0.25 : null, mer: available ? 0 : null, adSpendRatio: available ? 0 : null, contributionBeforeAdvertising: 0.271, contributionAfterAdvertising: available ? 0.282 : null },
      limitations: available ? [] : ["Required selected-account paid-media evidence is incomplete."],
    },
    dataQuality: { confidence: available ? "HIGH" : "LOW", items: available ? [] : [{ code: "CURRENCY_MISMATCH", status: "BLOCKED", surface: "PAID_MEDIA", message: "USD paid-media evidence is unavailable for the selected scope.", provider: "META", accountId: "11111111-1111-4111-8111-111111111111" }] },
    capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." } },
    methodology: {},
  };
}

const unifiedDecisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-20T09:00:00.000Z",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: dashboard.overview.window,
  recommendations: [{
    ruleId: "campaign_efficiency_deterioration",
    ruleVersion: "1",
    category: "CAMPAIGN_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "campaign_1",
    externalEntityId: "provider_campaign_1",
    entityName: "Campaign 1",
    title: "Campaign efficiency weakened",
    summary: "Provider efficiency weakened.",
    suggestedAction: "Review the campaign.",
    impactScore: 0.8,
    confidenceScore: 0.8,
    urgencyScore: 0.8,
    evidenceQuality: "HIGH",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [],
    evidence: { provider: "META", current: { spend: 2_500, providerRoas: 2.2 }, comparison: { spend: 2_000, providerRoas: 2.5 } },
    priority: 0.8,
    decisionAction: "REDUCE",
    decisionConfidence: "HIGH",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Cap further spend while you investigate.",
    occurrenceKey: "campaign_efficiency_deterioration:campaign_1",
    lifecycleState: "OPEN",
    lifecycleUpdatedAt: "2026-09-20T09:00:00.000Z",
  }],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "limited", MEDIUM: "usable", HIGH: "sufficient" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "HIGH", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

test("V3 advertising preserves fractional Meta attributed purchases", async ({ page }) => {
  const current = {
    spend: 562.18,
    impressions: 43_335,
    clicks: 913,
    purchases: 23.42,
    purchaseValue: 1_288.32,
    providerRoas: 2.29,
    cpa: 24,
    ctr: 0.0211,
    cpc: 0.62,
    cpm: 12.97,
    averageDailyFrequency: null,
  };
  const comparison = {
    spend: 434.3,
    impressions: 41_530,
    clicks: 1_539,
    purchases: 73.73,
    purchaseValue: 5_460.48,
    providerRoas: 12.57,
    cpa: 5.89,
    ctr: 0.0371,
    cpc: 0.28,
    cpm: 10.46,
    averageDailyFrequency: null,
  };
  const change = {
    spend: 0.29,
    impressions: 0.04,
    clicks: -0.41,
    purchases: -0.68,
    purchaseValue: -0.76,
    providerRoas: -0.82,
    cpa: 3.07,
    ctr: -0.43,
    cpc: 1.21,
    cpm: 0.24,
    averageDailyFrequency: null,
  };

  const unified = unifiedHome(true);
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: { ...unified,
      providerEvidence: [{ provider: "META", currency: "USD", accountIds: [], current: { ...current, evidenceAvailable: true, providerConversions: current.purchases, providerConversionValue: current.purchaseValue }, comparison: { ...comparison, evidenceAvailable: true, providerConversions: comparison.purchases, providerConversionValue: comparison.purchaseValue }, change }],
    } },
  });
  await page.goto("/app/ads?provider=META");
  await expect(page.getByRole("cell", { name: "23.42", exact: true })).toBeVisible();
});

