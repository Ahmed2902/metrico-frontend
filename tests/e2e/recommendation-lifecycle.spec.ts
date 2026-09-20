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
  comparisonEnd: "2026-09-01T00:00:00.000Z",
  evidence: { ctrDelta: -0.22 },
  priority: 0.504,
  decisionAction: "TEST",
  decisionConfidence: "HIGH",
  decisionBasis: "DETERMINISTIC_RULE",
  decisionMessage: "Prepare and test a replacement creative before the current fatigue symptoms worsen.",
  occurrenceKey: "creative_fatigue_symptoms:1:CREATIVE:creative_1:2026-09-01T00:00:00.000Z:2026-09-08T00:00:00.000Z",
  lifecycleState: "OPEN",
  lifecycleUpdatedAt: null,
};

const snapshot = {
  evaluatedAt: "2026-09-08T12:00:00.000Z",
  windows: {
    decision: { from: "2026-09-01", to: "2026-09-08" },
    comparison: { from: "2026-08-25", to: "2026-09-01" },
    product: { from: "2026-08-09", to: "2026-09-08" },
  },
  evidence: {
    campaigns: 1,
    creatives: 1,
    products: 1,
    sharedExposures: 0,
    metaRows: 10,
    commerceRows: 10,
    shopifyCommerceUsable: true,
    mappingCoverage: 1,
    costCoverage: 1,
  },
  recommendations: [recommendation],
  dataQuality: [],
};

test("recommendation lifecycle persists through the backend for the same store and occurrence", async ({ page }) => {
  let lifecycleState = "OPEN";
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => ({
      json: {
        ...snapshot,
        recommendations: [{ ...recommendation, lifecycleState }],
      },
    }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      return {
        json: {
          occurrenceKey: body.occurrenceKey,
          state: body.state,
          reviewedAt: body.state === "REVIEWED" ? "2026-09-08T12:01:00.000Z" : null,
          dismissedAt: body.state === "DISMISSED" ? "2026-09-08T12:02:00.000Z" : null,
          resolvedAt: body.state === "RESOLVED" ? "2026-09-08T12:03:00.000Z" : null,
          reopenedAt: body.state === "OPEN" ? "2026-09-08T12:04:00.000Z" : null,
          updatedAt: "2026-09-08T12:04:00.000Z",
        },
      };
    },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await expect(page.getByText("Test", { exact: true })).toBeVisible();
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: recommendation.title });
  await expect(card.getByText("Confidence", { exact: true })).toHaveCount(0);
  await expect(card.getByText("Decision basis", { exact: true })).toHaveCount(0);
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
  let current = snapshot;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => ({
      json: {
        ...current,
        recommendations: current.recommendations.map((item) => ({
          ...item,
          lifecycleState: lifecycleByOccurrence.get(item.occurrenceKey) ?? "OPEN",
        })),
      },
    }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleByOccurrence.set(body.occurrenceKey, body.state);
      return {
        json: {
          occurrenceKey: body.occurrenceKey,
          state: body.state,
          reviewedAt: null,
          dismissedAt: body.state === "DISMISSED" ? "2026-09-08T12:02:00.000Z" : null,
          resolvedAt: null,
          reopenedAt: body.state === "OPEN" ? "2026-09-08T12:04:00.000Z" : null,
          updatedAt: "2026-09-08T12:04:00.000Z",
        },
      };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  current = {
    ...snapshot,
    evaluatedAt: "2026-09-15T12:00:00.000Z",
    recommendations: [{
      ...recommendation,
      observationStart: "2026-09-08T00:00:00.000Z",
      observationEnd: "2026-09-15T00:00:00.000Z",
      occurrenceKey: "creative_fatigue_symptoms:1:CREATIVE:creative_1:2026-09-08T00:00:00.000Z:2026-09-15T00:00:00.000Z",
      lifecycleState: "OPEN",
      lifecycleUpdatedAt: null,
    }],
  };

  await page.getByRole("button", { name: "Refresh evidence" }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
});

test("authoritative lifecycle state wins when a PATCH response is lost", async ({ page }) => {
  let lifecycleState = "OPEN";
  let lifecycleUpdatedAt: string | null = null;
  let snapshotReads = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => {
      snapshotReads += 1;
      return {
        json: {
          ...snapshot,
          recommendations: [{
            ...recommendation,
            lifecycleState,
            lifecycleUpdatedAt,
          }],
        },
      };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = "2026-09-08T12:05:00.000Z";

      return {
        status: 503,
        json: { message: "Response lost after persistence", code: "TEST_RESPONSE_LOST" },
      };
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
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => ({
      json: {
        ...snapshot,
        recommendations: [{
          ...recommendation,
          lifecycleState,
          lifecycleUpdatedAt,
        }],
      },
    }),
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = "2026-09-08T12:05:00.000Z";
      return {
        json: {
          occurrenceKey: body.occurrenceKey,
          state: body.state,
          reviewedAt: body.state === "REVIEWED" ? lifecycleUpdatedAt : null,
          dismissedAt: null,
          resolvedAt: null,
          reopenedAt: null,
          updatedAt: lifecycleUpdatedAt,
        },
      };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  lifecycleState = "RESOLVED";
  lifecycleUpdatedAt = "2026-09-08T12:10:00.000Z";
  await page.getByRole("button", { name: "Refresh evidence" }).click();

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
  const delayedSnapshot = new Promise<void>((resolve) => {
    releaseDelayedSnapshot = resolve;
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": async () => {
      snapshotReads += 1;
      const capturedState = lifecycleState;
      const capturedUpdatedAt = lifecycleUpdatedAt;

      if (snapshotReads === 2) await delayedSnapshot;

      return {
        json: {
          ...snapshot,
          recommendations: [{
            ...recommendation,
            lifecycleState: capturedState,
            lifecycleUpdatedAt: capturedUpdatedAt,
          }],
        },
      };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      lifecycleState = body.state;
      lifecycleUpdatedAt = body.state === "REVIEWED"
        ? "2026-09-08T12:05:00.000Z"
        : "2026-09-08T12:06:00.000Z";

      return {
        json: {
          occurrenceKey: body.occurrenceKey,
          state: body.state,
          reviewedAt: body.state === "REVIEWED" ? lifecycleUpdatedAt : null,
          dismissedAt: null,
          resolvedAt: null,
          reopenedAt: body.state === "OPEN" ? lifecycleUpdatedAt : null,
          updatedAt: lifecycleUpdatedAt,
        },
      };
    },
  });

  await page.goto("/app/recommendations");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Refresh evidence" }).click();
  await expect.poll(() => snapshotReads).toBe(2);

  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: /Open · 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();

  releaseDelayedSnapshot();
  await expect(page.getByRole("button", { name: /Open · 1/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
});
