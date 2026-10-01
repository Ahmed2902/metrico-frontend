import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const recommendation = {
  ruleId: "creative_fatigue_symptoms",
  ruleVersion: "1",
  category: "CREATIVE_FATIGUE",
  severity: "HIGH",
  entityType: "CREATIVE",
  entityId: "creative_1",
  externalEntityId: "meta_creative_1",
  entityName: "Creative one",
  title: "Creative efficiency deteriorated",
  summary: "CTR fell while spend stayed meaningful.",
  suggestedAction: "Inspect the creative and test a replacement.",
  impactScore: 0.8,
  confidenceScore: 0.9,
  urgencyScore: 0.7,
  evidenceQuality: "HIGH",
  attributionPrecision: "META_PROVIDER",
  limitations: [],
  observationStart: "2026-09-01T00:00:00.000Z",
  observationEnd: "2026-09-08T00:00:00.000Z",
  comparisonStart: "2026-08-25T00:00:00.000Z",
  comparisonEnd: "2026-08-31T00:00:00.000Z",
  evidence: { provider: "META", current: { spend: 120, ctr: 0.01 }, comparison: { spend: 110, ctr: 0.02 }, signal: { ctrChange: -0.5 }, currency: "USD" },
  priority: 0.504,
  decisionAction: "TEST",
  decisionConfidence: "HIGH",
  decisionBasis: "DETERMINISTIC_RULE",
  decisionMessage: "Prepare and test a replacement creative before the current fatigue symptoms worsen.",
  occurrenceKey: "creative_fatigue_symptoms:1:CREATIVE:creative_1:2026-09-01T00:00:00.000Z:2026-09-08T00:00:00.000Z",
  lifecycleState: "OPEN",
  lifecycleUpdatedAt: null as string | null,
};

const currentWindow = { current: { from: "2026-09-01", to: "2026-09-08" }, comparison: { from: "2026-08-25", to: "2026-08-31" }, days: 8 };
const overview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: currentWindow,
  accounts: [{ id: "account_1", provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" }],
  counts: { accounts: 1 },
  providerEvidence: [{ provider: "META", currency: "USD", accountIds: ["account_1"], current: { evidenceAvailable: true, sourceRows: 1, spend: 120, impressions: 1000, clicks: 10, ctr: 0.01, cpc: 12, cpm: 120, providerConversions: 2, providerConversionValue: 200, providerRoas: 1.67, reach: null }, comparison: { evidenceAvailable: true, sourceRows: 1, spend: 110, impressions: 1000, clicks: 20, ctr: 0.02, cpc: 5.5, cpm: 110, providerConversions: 3, providerConversionValue: 300, providerRoas: 2.73, reach: null }, change: {} }],
  accountEvidence: [], commerce: { current: {}, comparison: {}, change: {} },
  blendedEconomics: { currency: "USD", current: { evidenceAvailable: true, compatiblePaidSpend: 120, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 300, contributionAfterAdvertising: 180, missingAccountIds: [] }, comparison: { evidenceAvailable: true, compatiblePaidSpend: 110, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 280, contributionAfterAdvertising: 170, missingAccountIds: [] }, change: {}, limitations: [] },
  dataQuality: { confidence: "HIGH", items: [] },
  capabilities: { reach: { available: false, reason: "Unavailable" }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Not Shopify revenue" } }, methodology: {},
};

function unifiedDecisions(recommendations: Array<typeof recommendation>, generatedAt = "2026-09-08T12:00:00.000Z") {
  return {
    schemaVersion: "2.0",
    generatedAt,
    truthModel: overview.truthModel,
    filters: { provider: "ALL", accountId: null, currency: null },
    window: currentWindow,
    recommendations,
    confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited evidence", MEDIUM: "Usable with limitations", HIGH: "Strong evidence" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
    dataQuality: { confidence: "HIGH", items: [] },
    evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
    limitations: [],
  };
}

function lifecycleRecord(body: { occurrenceKey: string; state: string }, updatedAt = "2026-09-08T12:04:00.000Z") {
  return {
    occurrenceKey: body.occurrenceKey,
    state: body.state,
    reviewedAt: body.state === "REVIEWED" ? updatedAt : null,
    dismissedAt: body.state === "DISMISSED" ? updatedAt : null,
    resolvedAt: body.state === "RESOLVED" ? updatedAt : null,
    reopenedAt: body.state === "OPEN" ? updatedAt : null,
    updatedAt,
  };
}

test("recommendation lifecycle persists through the backend for the same store and occurrence", async ({ page }) => {
  let lifecycleState = "OPEN";
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": () => ({ json: unifiedDecisions([{ ...recommendation, lifecycleState }]) }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      return { json: lifecycleRecord(body) };
    },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await expect(page.getByText("Test", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeHidden();
  await page.getByRole("button", { name: /Dismissed · 1/ }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await page.getByRole("button", { name: "Reopen" }).click();
  await page.getByRole("button", { name: /Active · 1/ }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
});

test("a new evidence window is a new recommendation occurrence", async ({ page }) => {
  const lifecycleByOccurrence = new Map<string, string>();
  let currentRecommendation = recommendation;
  let generatedAt = "2026-09-08T12:00:00.000Z";

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": () => ({ json: unifiedDecisions([{ ...currentRecommendation, lifecycleState: lifecycleByOccurrence.get(currentRecommendation.occurrenceKey) ?? "OPEN" }], generatedAt) }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleByOccurrence.set(body.occurrenceKey, body.state);
      return { json: lifecycleRecord(body) };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  generatedAt = "2026-09-15T12:00:00.000Z";
  currentRecommendation = {
    ...recommendation,
    observationStart: "2026-09-08T00:00:00.000Z",
    observationEnd: "2026-09-15T00:00:00.000Z",
    occurrenceKey: "creative_fatigue_symptoms:1:CREATIVE:creative_1:2026-09-08T00:00:00.000Z:2026-09-15T00:00:00.000Z",
    lifecycleState: "OPEN",
    lifecycleUpdatedAt: null,
  };

  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
});

test("authoritative lifecycle state wins when a PATCH response is lost", async ({ page }) => {
  let lifecycleState = "OPEN";
  let lifecycleUpdatedAt: string | null = null;
  let snapshotReads = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": () => {
      snapshotReads += 1;
      return { json: unifiedDecisions([{ ...recommendation, lifecycleState, lifecycleUpdatedAt }]) };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = "2026-09-08T12:05:00.000Z";
      return { status: 503, json: { message: "Response lost after persistence", code: "TEST_RESPONSE_LOST" } };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect.poll(() => snapshotReads).toBeGreaterThanOrEqual(2);
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Reviewed · 1/ })).toBeVisible();
  await expect(page.getByText("Workflow state could not be saved.", { exact: true })).toBeVisible();
});

test("a refreshed snapshot supersedes an optimistic state changed in another session", async ({ page }) => {
  let lifecycleState = "OPEN";
  let lifecycleUpdatedAt: string | null = null;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": () => ({ json: unifiedDecisions([{ ...recommendation, lifecycleState, lifecycleUpdatedAt }]) }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = "2026-09-08T12:05:00.000Z";
      return { json: lifecycleRecord(body, lifecycleUpdatedAt) };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  lifecycleState = "RESOLVED";
  lifecycleUpdatedAt = "2026-09-08T12:10:00.000Z";
  await page.getByRole("button", { name: "Refresh", exact: true }).click();

  await expect(page.getByRole("button", { name: /Resolved · 1/ })).toBeVisible();
  await expect(page.getByText(recommendation.title, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /Resolved · 1/ }).click();
  await expect(page.getByText("Resolved", { exact: true })).toBeVisible();
  await expect(page.getByText(recommendation.title, { exact: true })).toBeVisible();
});

test("a delayed older snapshot cannot roll back a newer lifecycle write", async ({ page }) => {
  let lifecycleState = "OPEN";
  let lifecycleUpdatedAt: string | null = null;
  let snapshotReads = 0;
  let releaseDelayedSnapshot!: () => void;
  const delayedSnapshot = new Promise<void>((resolve) => { releaseDelayedSnapshot = resolve; });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": async () => {
      snapshotReads += 1;
      const capturedState = lifecycleState;
      const capturedUpdatedAt = lifecycleUpdatedAt;
      if (snapshotReads === 2) await delayedSnapshot;
      return { json: unifiedDecisions([{ ...recommendation, lifecycleState: capturedState, lifecycleUpdatedAt: capturedUpdatedAt }]) };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = body.state === "REVIEWED" ? "2026-09-08T12:05:00.000Z" : "2026-09-08T12:06:00.000Z";
      return { json: lifecycleRecord(body, lifecycleUpdatedAt) };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  // A successful lifecycle write now automatically starts the authoritative refresh. Hold that
  // older REVIEWED snapshot in flight, then issue a newer OPEN write before releasing it.
  await expect.poll(() => snapshotReads).toBe(2);
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: /Open · 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();

  releaseDelayedSnapshot();
  await expect(page.getByRole("button", { name: /Open · 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
});
