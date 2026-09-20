import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("decision cards hide internal scoring labels and render readable evidence", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/intelligence/snapshot": () => ({
      json: {
        evaluatedAt: "2026-09-20T06:00:00.000Z",
        windows: {
          decision: { from: "2026-09-13", to: "2026-09-20" },
          comparison: { from: "2026-09-06", to: "2026-09-13" },
          product: { from: "2026-08-21", to: "2026-09-20" },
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
        dataQuality: [],
        recommendations: [{
          ruleId: "creative_fatigue_symptoms",
          ruleVersion: "1",
          category: "CREATIVE_FATIGUE",
          severity: "HIGH",
          entityType: "CREATIVE",
          entityId: "creative_1",
          externalEntityId: "meta_creative_1",
          entityName: "Launch creative",
          title: "Creative efficiency deteriorated",
          summary: "CTR fell while spend stayed meaningful.",
          suggestedAction: "Test a replacement creative.",
          impactScore: 0.8,
          confidenceScore: 0.9,
          urgencyScore: 0.7,
          evidenceQuality: "HIGH",
          attributionPrecision: "META_PROVIDER",
          limitations: [],
          observationStart: "2026-09-13T00:00:00.000Z",
          observationEnd: "2026-09-20T00:00:00.000Z",
          comparisonStart: "2026-09-06T00:00:00.000Z",
          comparisonEnd: "2026-09-13T00:00:00.000Z",
          evidence: { ctrDelta: -0.22, metaCampaignId: "cmp_123" },
          priority: 0.504,
          decisionAction: "TEST",
          decisionConfidence: "HIGH",
          decisionBasis: "DETERMINISTIC_RULE",
          decisionMessage: "Prepare and test a replacement creative.",
          occurrenceKey: "creative_fatigue_symptoms:1:CREATIVE:creative_1:2026-09-13:2026-09-20",
          lifecycleState: "OPEN",
          lifecycleUpdatedAt: null,
        }],
      },
    }),
  });

  await page.goto("/app/recommendations");
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: "Creative efficiency deteriorated" });
  await expect(card.getByText("Confidence", { exact: true })).toHaveCount(0);
  await expect(card.getByText("Decision basis", { exact: true })).toHaveCount(0);
  await card.getByText("View evidence").click();
  await expect(card.getByText("CTR delta", { exact: true })).toBeVisible();
  await expect(card.getByText("Meta campaign ID", { exact: true })).toBeVisible();
});
