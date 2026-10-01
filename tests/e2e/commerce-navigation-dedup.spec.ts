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
