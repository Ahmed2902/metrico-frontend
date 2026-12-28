import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("current order routes redirect here and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders/%231050?days=14");
  await expect(page).toHaveURL(/\/app\/orders\?.*orderId=%231050/);
  await expect(page).toHaveURL(/days=14/);
  // The demo store has no such order: the panel says so, and nothing of the real store is in it.
  await expect(page.getByTestId("order-drawer-live")).toBeVisible();
});
