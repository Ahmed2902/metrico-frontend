import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture, unifiedRecommendationFixture } from "./helpers/unified-intelligence";

test("decision values never invent a currency or expose internal mapping confidence", async ({ page }) => {
  const recommendation = unifiedRecommendationFixture({
    ruleId: "underexposed_commerce_winner",
    category: "UNDEREXPOSED_PRODUCT",
    entityType: "PRODUCT",
    entityId: "product_1",
    externalEntityId: "gid://shopify/Product/1",
    entityName: "Classic hoodie",
    title: "Strong commerce contribution with relatively low mapped paid exposure",
    summary: "This product contributes more Shopify revenue than its exact mapped paid exposure would suggest.",
    attributionPrecision: "EXACT_PRODUCT",
    decisionAction: "TEST",
    decisionMessage: "Run a controlled paid-traffic test.",
    evidence: {
      current: { netProductRevenue: 35000, mappedPaidSpend: 8000, revenueShare: 0.35, mappedSpendShare: 0.08, mappingConfidence: 0.91 },
      comparison: { netProductRevenue: 30000, mappedPaidSpend: 7500, revenueShare: 0.32, mappedSpendShare: 0.09, mappingConfidence: 0.9 },
    },
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([recommendation]) },
  });

  await page.goto("/app/recommendations");
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: "Strong commerce contribution" });
  await card.getByText("Values behind this finding", { exact: true }).click();

  await expect(card.getByText("Net Product Revenue", { exact: true }).first()).toBeVisible();
  await expect(card.getByText("35,000 · currency unavailable", { exact: true })).toBeVisible();
  await expect(card.getByText("Exact mapped paid spend", { exact: true }).first()).toBeVisible();
  await expect(card.getByText("8,000 · currency unavailable", { exact: true })).toBeVisible();
  await expect(card.getByText("35%", { exact: true })).toBeVisible();
  await expect(card.getByText("8%", { exact: true })).toBeVisible();
  await expect(card.getByText("Mapping Confidence", { exact: true })).toHaveCount(0);
  await expect(card.getByText("91%", { exact: true })).toHaveCount(0);
  await expect(card.getByText(/confidence/i)).toHaveCount(0);
  await expect(card.getByText(/\$35,000|USD 35,000/)).toHaveCount(0);
});
