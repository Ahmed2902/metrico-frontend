import { expect, test } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";
const recommendation = {
  occurrenceKey: "decision-1",
  category: "COMMERCE_HEALTH",
  title: "Review winter discounts",
  summary: "Discounted sales rose this period.",
  suggestedAction: "Review the active offer.",
  lifecycleState: "OPEN",
};
test("brief and actions are integrated into Overview and can be marked reviewed", async ({
  page,
}) => {
  let state = "OPEN";
  await setupApproved(page, {
    [`GET ${scope}/analytics/unified/decisions`]: () => ({
      json: { recommendations: [{ ...recommendation, lifecycleState: state }] },
    }),
    [`PATCH ${scope}/intelligence/recommendations/lifecycle`]: (request) => {
      state = request.postDataJSON().state;
      return { json: { state } };
    },
  });
  await page.goto("/app/intelligence");
  await expect(page).toHaveURL(/app\/overview$/);
  await expect(
    page.getByRole("heading", { name: "What changed" }),
  ).toBeVisible();
  await expect(
    page.getByText("Review winter discounts", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(
    page.getByRole("button", { name: "Mark as open" }),
  ).toBeVisible();
});
test("failed review saves remain retryable and members have no review writes", async ({
  page,
}) => {
  await setupApproved(page, {
    [`GET ${scope}/analytics/unified/decisions`]: {
      json: { recommendations: [recommendation] },
    },
    [`PATCH ${scope}/intelligence/recommendations/lifecycle`]: {
      status: 503,
      json: { message: "Unavailable" },
    },
  });
  await page.goto("/app/overview");
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not save your review" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mark reviewed" }),
  ).toBeEnabled();
});
test("read-only members see actions without management controls", async ({
  page,
}) => {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    [`GET ${scope}/analytics/unified/decisions`]: {
      json: { recommendations: [recommendation] },
    },
  });
  await page.goto("/app/overview");
  await expect(
    page.getByText("Review winter discounts", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark reviewed" })).toHaveCount(
    0,
  );
});
