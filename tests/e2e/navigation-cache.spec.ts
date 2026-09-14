import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const advertisingOverview = {
  window: {
    days: 30,
    current: { from: "2026-08-08", to: "2026-09-06" },
    comparison: { from: "2026-07-09", to: "2026-08-07" },
  },
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 1,
  entityCounts: { campaigns: 4, ads: 18 },
  lastInsightsSyncedAt: "2026-09-06T22:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [],
};

const emptyProducts = {
  window: {
    days: 30,
    current: { from: "2026-08-08", to: "2026-09-06" },
    comparison: { from: "2026-07-09", to: "2026-08-07" },
  },
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
  items: [],
  pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

test("returning to a recently visited analytics tab reuses its completed read", async ({ page }) => {
  let advertisingCalls = 0;
  let productCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": () => {
      advertisingCalls += 1;
      return { json: advertisingOverview };
    },
    "GET /v1/stores/store_test_1/analytics/products": () => {
      productCalls += 1;
      return { json: emptyProducts };
    },
  });

  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Advertising" })).toBeVisible();
  await expect(page.getByText("No Meta Insights in this window.")).toBeVisible();
  expect(advertisingCalls).toBe(1);

  await page.getByRole("link", { name: "Products", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
  await expect(page.getByText("No products match this page.")).toBeVisible();
  expect(productCalls).toBe(1);

  await page.getByRole("link", { name: "Advertising", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Advertising" })).toBeVisible();
  await expect(page.getByText("No Meta Insights in this window.")).toBeVisible();

  // Give an accidental remount refetch enough time to hit the mocked endpoint.
  await page.waitForTimeout(250);
  expect(advertisingCalls).toBe(1);
  expect(productCalls).toBe(1);
});
