import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { dashboard, decisions, unifiedHome } from "./helpers/home-fixture";

test("mobile navigation contains focus, isolates the workspace and restores the trigger", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page);
  await page.goto("/app/settings");
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const drawer = page.getByRole("dialog", { name: "Primary workspace navigation" });
  await expect(drawer).toBeVisible();
  await expect(page.locator(".app-workspace")).toHaveAttribute("inert", "");
  const first = drawer.locator("a").first();
  const last = drawer.locator("a").last();
  await expect(first).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.locator(".app-workspace")).not.toHaveAttribute("inert", "");
  await trigger.click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(drawer).toHaveCount(0);
  await expect(page.locator(".app-workspace")).not.toHaveAttribute("inert", "");
});

test("keyboard users can skip the workspace chrome", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/settings");
  const skip = page.getByRole("link", { name: "Skip to workspace" });
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#workspace-content")).toBeFocused();
});

test("public demo tabs have a single tab stop and support arrows, Home and End", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("#product");
  const overview = demo.getByRole("tab", { name: "Overview" });
  await overview.focus();
  await page.keyboard.press("ArrowRight");
  await expect(demo.getByRole("tab", { name: "Decisions" })).toBeFocused();
  await expect(demo.getByRole("tabpanel")).toHaveAccessibleName("Decisions");
  await page.keyboard.press("End");
  await expect(demo.getByRole("tab", { name: "Storefront" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(overview).toBeFocused();
  await expect(demo.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
  await expect(demo.getByRole("tabpanel")).toHaveAccessibleName("Overview");
});

test("setup progress describes available checks without treating a failed insight as ready", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { status: 503, json: { message: "Try again later" } },
  });
  await page.goto("/app/overview");
  const setup = page.getByRole("region", { name: "Get started with Metrico" });
  await expect(setup.getByLabel("2 of 3 setup checks ready")).toBeVisible();
  await expect(setup.locator('li[data-state="blocked"]')).toContainText("Insights need attention");
  // A later successful request must not require changing setup state independently.
  await page.route("**/v1/stores/store_test_1/analytics/unified/decisions*", route => route.fulfill({ json: decisions }));
  await page.reload();
  await expect(setup.getByLabel("3 of 3 setup checks ready")).toBeVisible();
});
