import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("returning to a recently visited commerce tab reuses its completed read", async ({ page }) => {
  let productCalls = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/products": () => { productCalls++; return { json: { window: { days: 30, current: { from: "2026-09-01", to: "2026-09-30" }, comparison: { from: "2026-08-02", to: "2026-08-31" } }, currency: "USD", summary: { collections: 0, products: 0 }, items: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } } }; },
    "GET /v1/stores/store_test_1/analytics/collections": { json: { window: { days: 30, current: { from: "2026-09-01", to: "2026-09-30" }, comparison: { from: "2026-08-02", to: "2026-08-31" } }, currency: "USD", summary: { collections: 0, products: 0 }, items: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 } } },
  });
  await page.goto("/app/products");
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  await expect.poll(() => productCalls).toBe(1);
  await page.locator('a[href="/app/collections"]').first().click();
  await expect(page.getByRole("heading", { name: "Collections", exact: true })).toBeVisible();
  await page.locator('a[href="/app/products"]').first().click();
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  await expect(page.getByText("Products could not be loaded.")).toHaveCount(0);
  await page.waitForTimeout(250);
  expect(productCalls).toBe(1);
});
