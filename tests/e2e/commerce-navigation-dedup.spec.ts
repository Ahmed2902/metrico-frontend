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

test("all eight Analytics routes render exactly one complete navigation row", async ({ page }) => {
  await installSignedInApiMock(page);

  const allViews = [
    ["Performance", "/app/analytics"],
    ["Products", "/app/analytics/products"],
    ["Acquisition", "/app/analytics/acquisition"],
    ["Inventory", "/app/analytics/inventory"],
    ["Sales changes", "/app/analytics/sales"],
    ["Product health", "/app/analytics/merchandising"],
    ["Refunds", "/app/analytics/refunds"],
    ["Discounts", "/app/analytics/discounts"],
  ] as const;

  for (const [, route] of allViews) {
    await page.goto(route);
    const nav = page.getByRole("navigation", { name: "Analytics sections" });
    await expect(nav).toHaveCount(1);
    await expect(nav).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Analytics views" })).toHaveCount(0);
    await expect(nav.getByRole("link")).toHaveCount(allViews.length);
    await expect(nav.getByRole("combobox")).toHaveCount(0);
    for (const [label, href] of allViews) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", new RegExp(`^${href.replaceAll("/", "\\/")}`));
    }
    await expect(nav.getByRole("link", { name: allViews.find(([, href]) => href === route)![0], exact: true })).toHaveAttribute("aria-current", "page");
  }

  const nav = page.getByRole("navigation", { name: "Analytics sections" });
  await nav.getByRole("link", { name: "Refunds", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/app/analytics/refunds"));
  await expect(page.getByRole("navigation", { name: "Analytics sections" })).toHaveCount(1);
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
