import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("decision evidence never invents a currency when the source omits it", async ({ page }) => {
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
          campaigns: 0,
          creatives: 0,
          products: 1,
          sharedExposures: 0,
          metaRows: 0,
          commerceRows: 10,
          shopifyCommerceUsable: true,
          mappingCoverage: 1,
          costCoverage: 1,
        },
        dataQuality: [],
        recommendations: [{
          ruleId: "underexposed_commerce_winner",
          ruleVersion: "2",
          category: "UNDEREXPOSED_PRODUCT",
          severity: "HIGH",
          entityType: "PRODUCT",
          entityId: "product_1",
          externalEntityId: "gid://shopify/Product/1",
          entityName: "Classic hoodie",
          title: "Strong commerce contribution with relatively low mapped paid exposure",
          summary: "This product contributes more Shopify revenue than its mapped paid exposure would suggest.",
          suggestedAction: "Consider a controlled paid-traffic test.",
          impactScore: 0.8,
          confidenceScore: 0.9,
          urgencyScore: 0.6,
          evidenceQuality: "HIGH",
          attributionPrecision: "EXACT_PRODUCT",
          limitations: [],
          observationStart: "2026-08-21T00:00:00.000Z",
          observationEnd: "2026-09-20T00:00:00.000Z",
          comparisonStart: null,
          comparisonEnd: null,
          evidence: {
            source: "SHOPIFY_PLUS_MAPPED_META",
            shopifyRevenue: 35000,
            revenueShare: 0.35,
            mappedMetaSpend: 8000,
            mappedSpendShare: 0.08,
            mappingConfidence: 0.91,
          },
          priority: 0.432,
          decisionAction: "TEST",
          decisionConfidence: "HIGH",
          decisionBasis: "DETERMINISTIC_RULE",
          decisionMessage: "Run a controlled paid-traffic test.",
          occurrenceKey: "underexposed_commerce_winner:2:PRODUCT:product_1:2026-08-21:2026-09-20",
          lifecycleState: "OPEN",
          lifecycleUpdatedAt: null,
        }],
      },
    }),
  });

  await page.goto("/app/recommendations");
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: "Strong commerce contribution" });
  await card.getByText("Why Stride flagged this", { exact: true }).click();

  await expect(card.getByText("Shopify revenue", { exact: true })).toBeVisible();
  await expect(card.getByText("35,000 · currency not provided", { exact: true })).toBeVisible();
  await expect(card.getByText("35%", { exact: true })).toBeVisible();
  await expect(card.getByText("8,000 · currency not provided", { exact: true })).toBeVisible();
  await expect(card.getByText("8%", { exact: true })).toBeVisible();
  await expect(card.getByText("91%", { exact: true })).toBeVisible();
  await expect(card.getByText(/\$35,000|USD 35,000/)).toHaveCount(0);
});
