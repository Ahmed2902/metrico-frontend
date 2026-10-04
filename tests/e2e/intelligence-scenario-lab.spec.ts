import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const expectedCards = [
  "Spend increased while efficiency deteriorated",
  "Efficiency softened after budget expansion",
  "Creative is showing fatigue symptoms",
  "Strong commerce product has relatively low paid exposure",
  "Paid exposure is high relative to commerce contribution",
  "Provider ROAS looks healthy but contribution is negative",
  "Paid spend is pushing a low-stock product",
  "Shared ad exposes at least one low-stock product",
];

test("scenario lab renders the current deterministic recommendation actions in the UI", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/intelligence/scenarios");

  await expect(page.getByRole("heading", { name: "Decision Engine Scenario Lab" })).toBeVisible();
  await expect(page.getByText("Synthetic Test Data", { exact: true })).toBeVisible();
  await expect(page.getByText("SCALE and PAUSE intentionally remain at zero in V1.")).toBeVisible();

  for (const title of expectedCards) {
    await expect(page.getByText(title, { exact: true })).toBeVisible();
  }

  // Each action also appears once in the action-summary grid above the recommendation cards.
  await expect(page.getByText("Reduce", { exact: true })).toHaveCount(3);
  await expect(page.getByText("Hold", { exact: true })).toHaveCount(4);
  await expect(page.getByText("Test", { exact: true })).toHaveCount(3);
  await expect(page.getByText("Investigate", { exact: true })).toHaveCount(2);
  await expect(page.getByText("Scale", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Pause", { exact: true })).toHaveCount(1);

  // Recommendation cards intentionally hide internal scoring/rule metadata from merchants.
  const recommendationCards = page.locator("article.v1-recommendation-example");
  await expect(recommendationCards).toHaveCount(expectedCards.length);
  await expect(recommendationCards.getByText("Confidence", { exact: true })).toHaveCount(0);
  await expect(recommendationCards.getByText("Mapping Confidence", { exact: true })).toHaveCount(0);
  await expect(recommendationCards.getByText("Scope Confidence", { exact: true })).toHaveCount(0);
  await expect(recommendationCards.getByText("Decision basis", { exact: true })).toHaveCount(0);
  await expect(recommendationCards.getByText("Deterministic rule · no AI/ML", { exact: false })).toHaveCount(0);
  await expect(recommendationCards.getByText("Shared spend not allocated", { exact: false })).toBeVisible();

  // Scenario cards reuse the production card renderer but must not expose fake entity navigation or
  // claim that synthetic lifecycle state is persisted to a merchant store.
  await expect(page.getByText("Synthetic scenario only · no merchant workflow state is written.")).toHaveCount(
    expectedCards.length,
  );
  await expect(page.getByText("Open entity evidence →")).toHaveCount(0);
  await expect(page.getByText("Workflow state is saved to this store and shared across sessions.")).toHaveCount(0);

  const firstCard = recommendationCards.first();
  await firstCard.getByText("Why Metrico flagged this", { exact: true }).click();
  await expect(firstCard.getByText("Evidence translated", { exact: true })).toBeVisible();
  await expect(firstCard.getByText("Previous spend", { exact: true })).toBeVisible();
  await expect(firstCard.getByText("Current ROAS", { exact: true })).toBeVisible();
  await expect(firstCard.getByText("Previous CTR", { exact: true })).toBeVisible();
});