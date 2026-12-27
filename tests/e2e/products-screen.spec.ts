import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("old products, product and inventory links open here, and a product opens on its own page", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/inventory?days=7");
  await expect(page).toHaveURL(/\/app\/business\?.*tab=products.*view=inventory/);
  await expect(page).toHaveURL(/days=7/);
  await page.goto("/app/products/some-product?days=7");
  await expect(page).toHaveURL(/\/app\/business\/products\/some-product\?.*days=7/);
  await page.goto("/app/products/some-product/economics");
  await expect(page).toHaveURL(/\/app\/business\/products\/some-product/);
  await expect(page.getByRole("link", { name: /All products/ })).toHaveAttribute("href", /\/app\/business\?.*tab=products/);
});
