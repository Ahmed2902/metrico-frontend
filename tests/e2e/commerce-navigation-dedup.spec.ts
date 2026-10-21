import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

test("Commerce child routes do not render the legacy product workspace bar", async ({ page }) => {
  await installSignedInApiMock(page);

  for (const route of ["/app/products", "/app/collections", "/app/inventory"]) {
    await page.goto(route);
    await expect(page.getByRole("navigation", { name: "Commerce views" })).toBeVisible();
    await expect(page.locator('nav[aria-label="Product workspace views"]')).toHaveCount(0);
  }
});

test("every Analytics route uses the same compact navigation and secondary views remain reachable", async ({ page }) => {
  await installSignedInApiMock(page);

  for (const route of [
    "/app/analytics",
    "/app/analytics/products",
    "/app/analytics/acquisition",
    "/app/analytics/inventory",
    "/app/analytics/sales",
    "/app/analytics/merchandising",
    "/app/analytics/refunds",
    "/app/analytics/discounts",
  ]) {
    await page.goto(route);
    const nav = page.getByRole("navigation", { name: "Analytics sections" });
    await expect(nav).toBeVisible();
    for (const label of ["Performance", "Products", "Acquisition", "Inventory"]) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("combobox", { name: "More analytics views" })).toBeVisible();
    await expect(nav.getByRole("link")).toHaveCount(4);
  }

  await page.getByRole("combobox", { name: "More analytics views" }).selectOption("/app/analytics/refunds");
  await expect(page).toHaveURL(new RegExp("/app/analytics/refunds"));
});
