import { expect, test } from "@playwright/test";
import { openWorkspaceNavigation, installSignedInApiMock } from "./helpers/mock-api";

test("Commerce child routes do not render the legacy product workspace bar", async ({ page }) => {
  await installSignedInApiMock(page);

  for (const route of ["/app/products", "/app/collections", "/app/inventory"]) {
    await page.goto(route);
    await openWorkspaceNavigation(page);
    await expect(page.getByRole("navigation", { name: "Commerce views" })).toBeVisible();
    await expect(page.locator('nav[aria-label="Product workspace views"]')).toHaveCount(0);
  }
});

test("Analytics uses three sidebar pages without in-page link menus", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/analytics");
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Analytics views" });
  await expect(nav.getByRole("link")).toHaveCount(3);
  await expect(nav.getByRole("link", { name: "Overview", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Products", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Customers", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Analytics sections" })).toHaveCount(0);
});

test("Events shows only Tracking pages, not the Pixel workspace tabs", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/events");
  await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();
  const trackingNav = page.getByRole("navigation", { name: "Tracking pages" });
  await expect(trackingNav).toBeVisible();
  await expect(trackingNav.getByRole("link", { name: "Connections" })).toBeVisible();
  await expect(trackingNav.getByRole("link", { name: "Events" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "Pixels views" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Storefront views" })).toHaveCount(0);
});
