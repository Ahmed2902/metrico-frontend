import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const recommendation = {
  ruleId: "creative-fatigue",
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

test("recommendation lifecycle persists locally for the same store and occurrence", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": { json: snapshot },
  });

  await page.goto("/app/recommendations");
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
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
  let current = snapshot;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => ({ json: current }),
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
    }],
  };

  await page.getByRole("button", { name: "Refresh evidence" }).click();
  await expect(page.getByText("Creative efficiency deteriorated")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toBeVisible();
});
