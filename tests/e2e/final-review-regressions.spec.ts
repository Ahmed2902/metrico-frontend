import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const accountId = "11111111-1111-4111-8111-111111111111";
const account = { id: accountId, provider: "META", providerEntityId: "act_meta", name: "Meta EUR", currency: "EUR" };
const window = { current: { from: "2026-09-01", to: "2026-09-24" }, comparison: { from: "2026-08-08", to: "2026-08-31" }, days: 24 };

const metrics = {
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
  latestSyncedAt: "2026-09-24T12:00:00.000Z",
};

const change = { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, providerConversions: 0, providerConversionValue: 0, providerRoas: 0, reach: null };

const overview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "META", accountId, currency: "EUR" },
  window,
  accounts: [account],
  counts: { accounts: 1, campaigns: 1, groups: 1, ads: 1, creatives: 1 },
  providerEvidence: [{ provider: "META", currency: "EUR", accountIds: [accountId], current: metrics, comparison: metrics, change, absoluteChange: change }],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 1000 }, comparison: { netOrderValue: 900 }, change: { netOrderValue: 0.111 } },
  blendedEconomics: {
    currency: "EUR",
    current: { compatiblePaidSpend: 100, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 600, contributionAfterAdvertising: 500, evidenceAvailable: true, missingAccountIds: [], unknownCurrencyAccountIds: [], excludedCurrencyAccountIds: [] },
    comparison: { compatiblePaidSpend: 100, mer: 9, adSpendRatio: 0.111, contributionBeforeAdvertising: 550, contributionAfterAdvertising: 450, evidenceAvailable: true, missingAccountIds: [], unknownCurrencyAccountIds: [], excludedCurrencyAccountIds: [] },
    change: { compatiblePaidSpend: 0, mer: 0.111, adSpendRatio: -0.1, contributionBeforeAdvertising: 0.091, contributionAfterAdvertising: 0.111 },
    absoluteChange: {},
    limitations: [],
  },
  dataQuality: { confidence: "HIGH", items: [], confidenceMethodology: "Deterministic evidence rubric." },
  capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." } },
  methodology: { attribution: "Provider reported", missingEvidence: "Missing is not zero" },
};

const campaigns = {
  schemaVersion: "2.0",
  entityKind: "CAMPAIGN",
  filters: { provider: "META", accountId, currency: "EUR" },
  window,
  attributionMeaning: "Provider evidence, not Shopify revenue.",
  items: [{
    entity: { id: "campaign_1", providerEntityId: "meta_campaign_1", kind: "CAMPAIGN", name: "Scoped Meta campaign", status: "ENABLED", effectiveStatus: "ACTIVE", account, metadata: {} },
    currency: "EUR",
    current: metrics,
    comparison: metrics,
    change,
    intelligence: { confidence: "HIGH", signals: [], limitations: [] },
  }],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  capabilities: { groupVocabulary: "GROUP", groupKinds: ["AD_SET"], providerSpecificCreativeEvidence: true, pmaxFakeAdsCreated: false },
};

const recommendation = {
  ruleId: "product_scope",
  ruleVersion: "1",
  category: "PRODUCT_ECONOMICS",
  severity: "MEDIUM",
  entityType: "PRODUCT",
  entityId: "product_1",
  externalEntityId: "gid://shopify/Product/1",
  entityName: "Scoped Product",
  title: "Scoped product finding",
  summary: "This finding must keep its evidence window when inspected.",
  suggestedAction: "Inspect the scoped product evidence.",
  impactScore: 0.6,
  confidenceScore: 0.65,
  urgencyScore: 0.5,
  evidenceQuality: "MEDIUM",
  attributionPrecision: "EXACT_PRODUCT",
  limitations: [],
  observationStart: "2026-09-01T00:00:00.000Z",
  observationEnd: "2026-09-24T00:00:00.000Z",
  comparisonStart: "2026-08-08T00:00:00.000Z",
  comparisonEnd: "2026-08-31T00:00:00.000Z",
  evidence: { provider: "META", currency: "EUR", current: { netProductRevenue: 500, mappedPaidSpend: 50 }, comparison: { netProductRevenue: 450, mappedPaidSpend: 40 } },
  priority: 0.6,
  decisionAction: "INVESTIGATE",
  decisionConfidence: "MEDIUM",
  decisionBasis: "DETERMINISTIC_RULE",
  decisionMessage: "Inspect the scoped product evidence.",
  occurrenceKey: "opaque_scope_handle",
  lifecycleState: "OPEN",
  lifecycleUpdatedAt: "2026-09-24T12:00:00.000Z",
};

const decisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-24T12:00:00.000Z",
  truthModel: overview.truthModel,
  filters: { provider: "META", accountId, currency: "EUR" },
  window,
  recommendations: [recommendation],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited", MEDIUM: "Usable with limitations", HIGH: "Complete" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "HIGH", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

test("scoped Meta overview and hierarchy use canonical unified reads and expose one provider selector", async ({ page }) => {
  const overviewRequests: URL[] = [];
  const campaignRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      overviewRequests.push(new URL(request.url()));
      return { json: overview };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/campaigns": (request) => {
      campaignRequests.push(new URL(request.url()));
      return { json: campaigns };
    },
  });

  await page.goto(`/app/ads?provider=META&accountId=${accountId}&currency=EUR`);
  await expect(page.getByRole("heading", { name: "Meta performance" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Advertising provider" })).toHaveCount(1);
  await expect.poll(() => overviewRequests.at(-1)?.searchParams.get("provider")).toBe("META");
  await expect.poll(() => overviewRequests.findLast((url) => url.searchParams.has("accountId"))?.searchParams.get("accountId")).toBe(accountId);
  await expect.poll(() => overviewRequests.findLast((url) => url.searchParams.has("currency"))?.searchParams.get("currency")).toBe("EUR");

  await page.goto(`/app/ads/campaigns?provider=META&accountId=${accountId}&currency=EUR`);
  await expect(page.getByText("Scoped Meta campaign", { exact: true })).toBeVisible();
  await expect(page.getByRole("group", { name: "Advertising provider" })).toHaveCount(1);
  await expect.poll(() => campaignRequests.at(-1)?.searchParams.get("provider")).toBe("META");
  await expect.poll(() => campaignRequests.at(-1)?.searchParams.get("accountId")).toBe(accountId);
  await expect.poll(() => campaignRequests.at(-1)?.searchParams.get("currency")).toBe("EUR");
});

test("Decision inspection links preserve provider/account/currency and exact custom date scope", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });

  await page.goto(`/app/intelligence?provider=META&accountId=${accountId}&currency=EUR`);
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  const inspect = page.getByRole("link", { name: "Inspect Scoped Product →" });
  await expect(inspect).toBeVisible();
  const href = await inspect.getAttribute("href");
  expect(href).toContain("/app/intelligence/product-ads/product_1?");
  const parsed = new URL(href!, "http://stride.test");
  expect(parsed.searchParams.get("provider")).toBe("META");
  expect(parsed.searchParams.get("accountId")).toBe(accountId);
  expect(parsed.searchParams.get("currency")).toBe("EUR");
  expect(parsed.searchParams.get("from")).toBe("2026-09-05");
  expect(parsed.searchParams.get("to")).toBe("2026-09-20");
});
