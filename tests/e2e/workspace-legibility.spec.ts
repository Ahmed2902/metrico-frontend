import { expect, test, type Locator } from "@playwright/test";
import { installSignedInApiMock, testBillingState } from "./helpers/mock-api";

async function fontSize(locator: Locator) {
  return locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
}

async function box(locator: Locator) {
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
}

test("tablet workspace uses an explicit navigation drawer instead of a full-width sidebar", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": { json: { integrations: { shopify: null, meta: null, tiktok: null } } },
    "GET /v1/stores/store_test_1/billing": { json: testBillingState },
  });

  await page.goto("/app/settings");
  const shell = page.locator(".stride-workspace.app-shell");
  const sidebar = page.locator(".app-sidebar");
  const menu = page.getByRole("button", { name: "Open navigation" });
  const close = page.locator(".stride-v2-sidebar-close");

  expect(await shell.evaluate((element) => getComputedStyle(element).display)).toBe("block");
  await expect(menu).toBeVisible();
  await expect(sidebar).toBeHidden();

  await menu.click();
  await expect(sidebar).toBeVisible();
  const sidebarBox = await box(sidebar);
  expect(sidebarBox.width).toBeGreaterThanOrEqual(280);
  expect(sidebarBox.width).toBeLessThanOrEqual(320);
  await expect(page.locator(".stride-v2-sidebar-backdrop.open")).toBeVisible();
  await expect(close).toBeVisible();
  expect((await box(close)).height).toBeGreaterThanOrEqual(36);

  await page.keyboard.press("Escape");
  await expect(sidebar).toBeHidden();
});

