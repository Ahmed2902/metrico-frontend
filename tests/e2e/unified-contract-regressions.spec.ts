import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const accountId = "11111111-1111-4111-8111-111111111111";
const account = { id: accountId, provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" };
const window = { current: { from: "2026-09-01", to: "2026-09-23" }, comparison: { from: "2026-08-09", to: "2026-08-31" }, days: 23 };

const overview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "DETERMINISTIC" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  accounts: [account],
  counts: { accounts: 1 },
  providerEvidence: [{
    provider: "META",
    currency: "USD",
    accountIds: [accountId],
    current: { evidenceAvailable: true, sourceRows: 1, spend: 100, impressions: 1000, clicks: 50, ctr: 0.05, cpc: 2, cpm: 100, providerConversions: 5, providerConversionValue: 500, providerRoas: 5, reach: null, latestSyncedAt: "2026-09-23T08:00:00.000Z" },
    comparison: { evidenceAvailable: true, sourceRows: 1, spend: 80, impressions: 900, clicks: 40, ctr: 0.0444, cpc: 2, cpm: 88.89, providerConversions: 4, providerConversionValue: 400, providerRoas: 5, reach: null, latestSyncedAt: "2026-08-31T08:00:00.000Z" },
    change: { spend: 0.25, impressions: 0.111, clicks: 0.25, ctr: 0.125, cpc: 0, cpm: 0.125, providerConversions: 0.25, providerConversionValue: 0.25, providerRoas: 0, reach: null },
  }],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 1000 }, comparison: { netOrderValue: 900 }, change: { netOrderValue: 0.111 } },
  blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: 100, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 600, contributionAfterAdvertising: 500, evidenceAvailable: true, missingAccountIds: [] }, comparison: { compatiblePaidSpend: 80, mer: 11.25, adSpendRatio: 0.089, contributionBeforeAdvertising: 550, contributionAfterAdvertising: 470, evidenceAvailable: true, missingAccountIds: [] }, change: { compatiblePaidSpend: 0.25, mer: -0.111, adSpendRatio: 0.124, contributionAfterAdvertising: 0.064 } },
  dataQuality: { confidence: "HIGH", items: [] },
  capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." } },
  methodology: {},
};

const productItem = {
  product: { id: "product_1", shopifyProductId: "gid://shopify/Product/1", title: "Scope Product", status: "ACTIVE" },
  mapping: { confidence: 0.9, merchantConfirmed: false, exactMappedAdCount: 1, limitations: [], evidence: [] },
  current: { commerce: { evidenceAvailable: true, netProductRevenue: 500, contributionBeforeAds: 250, netUnits: 5, costCoverage: 1 }, advertising: { evidenceAvailable: true, spend: 50, impressions: 500, clicks: 25, providerConversions: 2, providerConversionValue: 200, byProvider: [{ provider: "META", spend: 50, impressions: 500, clicks: 25, providerConversions: 2, providerConversionValue: 200 }] }, storefront: { available: false, metrics: null }, inventory: { evidenceAvailable: true, available: 20, unitsPerDay: 1, daysCover: 20, state: "HEALTHY" }, intelligence: { contributionAfterAds: 200, inventoryPressure: "HEALTHY", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: [] } },
  comparison: { commerce: { netProductRevenue: 450, contributionBeforeAds: 225, netUnits: 4 }, advertising: { evidenceAvailable: true, spend: 40, impressions: 450, clicks: 20, providerConversions: 2, providerConversionValue: 180, byProvider: [] }, storefront: { available: false, metrics: null }, intelligence: { contributionAfterAds: 185 } },
  change: { commerce: { netProductRevenue: 0.111, netUnits: 0.25, contributionBeforeAds: 0.111 }, advertising: { spend: 0.25, impressions: 0.111, clicks: 0.25 }, contributionAfterAds: 0.081 },
};

const productList = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: { contributionAfterAds: "Backend owned" },
  summary: { currency: "USD", current: { evidenceAvailable: true, compatiblePaidSpend: 100, exactMappedSpend: 50, sharedSpend: 0, unmappedSpend: 50, ambiguousObservedSpend: 0, mappingCoverage: 0.5, missingAccountIds: [], exactMappedSpendByProvider: [{ provider: "META", spend: 50 }] }, comparison: {}, change: { compatiblePaidSpend: 0.25 }, limitations: [] },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true },
  items: [productItem],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
};

function unifiedRecommendation() {
  return {
    ruleId: "unified_campaign_efficiency",
    ruleVersion: "1",
    category: "PAID_MEDIA_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "campaign_1",
    externalEntityId: "provider_campaign_1",
    entityName: "Unified campaign",
    title: "Provider efficiency deteriorated",
    summary: "Provider spend increased while provider-reported efficiency deteriorated.",
    suggestedAction: "Review the entity before changing budget.",
    impactScore: 0.8,
    confidenceScore: 0.9,
    urgencyScore: 0.8,
    evidenceQuality: "HIGH",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [{ code: "COMPARISON_PROVIDER_EVIDENCE_MISSING", message: "Example limitation" }],
    observationStart: "2026-09-01T00:00:00.000Z",
    observationEnd: "2026-09-23T00:00:00.000Z",
    comparisonStart: "2026-08-09T00:00:00.000Z",
    comparisonEnd: "2026-08-31T00:00:00.000Z",
    evidence: {
      provider: "GOOGLE_ADS",
      current: { spend: 120, impressions: 1200, clicks: 60, ctr: 0.05, cpc: 2, cpm: 100, providerConversions: 6, providerConversionValue: 600, providerRoas: 5 },
      comparison: { spend: 80, impressions: 1000, clicks: 55, ctr: 0.055, cpc: 1.45, cpm: 80, providerConversions: 7, providerConversionValue: 700, providerRoas: 8.75 },
      signal: { spendChange: 0.5, providerRoasChange: -0.429 },
    },
    priority: 0.8,
    decisionAction: "HOLD",
    decisionConfidence: "HIGH",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Hold further scaling and inspect the deterioration.",
    occurrenceKey: "occ_unified_campaign_efficiency",
    lifecycleState: "REVIEWED",
    lifecycleUpdatedAt: "2026-09-23T08:00:00.000Z",
  };
}

const decisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-23T08:00:00.000Z",
  truthModel: overview.truthModel,
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  recommendations: [unifiedRecommendation()],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited", MEDIUM: "Usable with limits", HIGH: "Complete evidence" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "HIGH", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

test("Product Ads full-detail link preserves the selected provider/account/currency/custom date scope", async ({ page }) => {
  const listRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": (request) => {
      listRequests.push(new URL(request.url()));
      return { json: productList };
    },
  });

  await page.goto(`/app/intelligence/product-ads?provider=ALL&accountId=${accountId}&currency=USD`);
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-01");
  await custom.getByLabel("To").fill("2026-09-15");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => listRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-01");
  await expect.poll(() => listRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-15");
  const detail = page.getByRole("link", { name: "Full detail ↗" });
  await expect(detail).toHaveAttribute("href", new RegExp(`provider=ALL.*accountId=${accountId}.*currency=USD.*from=2026-09-01.*to=2026-09-15`));
});

test("unified findings render provider-neutral current/comparison values without merchant-facing confidence scores", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });

  await page.goto("/app/intelligence?provider=ALL");
  const decisionCard = page.locator("article.v1-recommendation-example").filter({ hasText: "Provider efficiency deteriorated" });
  await expect(decisionCard.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();
  await expect(page.getByText("Provider attributed", { exact: true })).toBeVisible();
  await decisionCard.getByText("Values behind this finding", { exact: true }).click();
  await expect(decisionCard.getByText("Current period", { exact: true })).toBeVisible();
  await expect(decisionCard.getByText("Comparison period", { exact: true })).toBeVisible();
  await expect(decisionCard.getByText("Provider ROAS", { exact: true }).first()).toBeVisible();
  await expect(decisionCard.getByText("Provider conversions", { exact: true }).first()).toBeVisible();
  await expect(decisionCard.getByText("Google Ads", { exact: true })).toBeVisible();
  await expect(decisionCard.getByText("HIGH", { exact: true }).first()).toBeVisible();
  await expect(decisionCard.getByText("Evidence quality", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/% confidence|Meta-attributed purchases|tracked Meta spend/)).toHaveCount(0);
});