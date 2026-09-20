import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("decision cards hide internal scoring and translate comparison evidence for merchants", async ({ page }) => {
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
          creatives: 0,
          products: 0,
          sharedExposures: 0,
          metaRows: 10,
          commerceRows: 10,
          shopifyCommerceUsable: true,
          mappingCoverage: 1,
          costCoverage: 1,
        },
        dataQuality: [],
        recommendations: [{
          ruleId: "campaign_efficiency_deterioration",
          ruleVersion: "2",
          category: "CAMPAIGN_EFFICIENCY",
          severity: "HIGH",
          entityType: "CAMPAIGN",
          entityId: "campaign_1",
          externalEntityId: "meta_campaign_1",
          entityName: "Efficiency alert",
          title: "Campaign efficiency weakened while spend increased",
          summary: "Observed spend increased versus the comparison period while provider-reported efficiency weakened.",
          suggestedAction: "Review campaign delivery before increasing spend further.",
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
          evidence: {
            source: "META_PROVIDER_ATTRIBUTION",
            currency: "USD",
            spendShare: 0.22,
            current: {
              spend: 562.18,
              impressions: 43335,
              reach: null,
              clicks: 913,
              purchases: 23.42,
              purchaseValue: 1288.32,
              roas: 2.29,
              cpa: 24,
              ctr: 0.0211,
              cpm: 12.97,
            },
            comparison: {
              spend: 434.3,
              impressions: 41530,
              reach: null,
              clicks: 1539,
              purchases: 73.73,
              purchaseValue: 5460.48,
              roas: 12.57,
              cpa: 5.89,
              ctr: 0.0371,
              cpm: 10.46,
            },
            changes: {
              spend: 0.29,
              roas: -0.82,
              cpa: 3.07,
              ctr: -0.43,
              cpm: 0.24,
            },
          },
          priority: 0.504,
          decisionAction: "REDUCE",
          decisionConfidence: "HIGH",
          decisionBasis: "DETERMINISTIC_RULE",
          decisionMessage: "Reduce or cap further spend while you investigate the efficiency deterioration.",
          occurrenceKey: "campaign_efficiency_deterioration:2:CAMPAIGN:campaign_1:2026-09-13:2026-09-20",
          lifecycleState: "OPEN",
          lifecycleUpdatedAt: null,
        }],
      },
    }),
  });

  await page.goto("/app/recommendations");
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: "Campaign efficiency weakened while spend increased" });
  await expect(card.getByText("Confidence", { exact: true })).toHaveCount(0);
  await expect(card.getByText("Decision basis", { exact: true })).toHaveCount(0);

  await card.getByText("Why Stride flagged this", { exact: true }).click();
  await expect(card.getByText("In plain English", { exact: true })).toBeVisible();
  await expect(card.getByText("Spend increased 29%, ROAS fell 82%, and CPA increased 307% versus the previous period.", { exact: true })).toBeVisible();
  await expect(card.getByText("This campaign used 22% of tracked Meta spend.", { exact: true })).toBeVisible();
  await expect(card.getByText("Metric", { exact: true })).toBeVisible();
  await expect(card.getByText("Current", { exact: true })).toBeVisible();
  await expect(card.getByText("Previous", { exact: true })).toBeVisible();
  await expect(card.getByText("Change", { exact: true })).toBeVisible();
  await expect(card.getByText("ROAS", { exact: true })).toBeVisible();
  await expect(card.getByText("CTR", { exact: true })).toBeVisible();
  await expect(card.getByText("CPA", { exact: true })).toBeVisible();
  await expect(card.getByText("CPM", { exact: true })).toBeVisible();
  await expect(card.getByText("↑ 29%", { exact: true })).toBeVisible();
  await expect(card.getByText("↓ 82%", { exact: true })).toBeVisible();
  await expect(card.getByText("↑ 307%", { exact: true })).toBeVisible();
});
