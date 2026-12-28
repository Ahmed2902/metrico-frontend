import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("old customers links keep landing on this screen", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/customers?days=14");
  await expect(page).toHaveURL(/\/app\/customers\?days=14/);
  await expect(page.getByTestId("customers-screen")).toBeVisible();
});
