import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture, unifiedRecommendationFixture } from "./helpers/unified-intelligence";

test("decision cards hide internal scoring and explain provider-neutral comparison values", async ({ page }) => {
  const recommendation = unifiedRecommendationFixture({
    title: "Campaign efficiency weakened while spend increased",
    summary: "Observed spend increased versus the comparison period while provider-reported efficiency weakened.",
    decisionAction: "REDUCE",
    decisionMessage: "Reduce or cap further spend while you investigate the efficiency deterioration.",
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([recommendation]) },
  });

  await page.goto("/app/recommendations");
  const card = page.locator("article.v1-recommendation-example").filter({ hasText: "Campaign efficiency weakened while spend increased" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Confidence score", { exact: true })).toHaveCount(0);
  await expect(card.getByText("Evidence quality", { exact: true })).toHaveCount(0);
  await expect(card.getByText("Decision basis", { exact: true })).toHaveCount(0);
  await expect(card.getByText("High", { exact: true })).toBeVisible();
  await expect(card.getByText(/% confidence/i)).toHaveCount(0);

  await card.getByText("Values behind this finding", { exact: true }).click();
  await expect(card.getByText("Current period", { exact: true })).toBeVisible();
  await expect(card.getByText("Comparison period", { exact: true })).toBeVisible();
  await expect(card.getByText("Provider ROAS", { exact: true }).first()).toBeVisible();
  await expect(card.getByText("Provider conversions", { exact: true }).first()).toBeVisible();
  await expect(card.getByText("Provider-attributed value", { exact: true }).first()).toBeVisible();
  await expect(card.getByText("Thresholds and signals", { exact: true })).toBeVisible();
  await expect(card.getByText(/Meta-attributed purchases|tracked Meta spend/)).toHaveCount(0);
});
