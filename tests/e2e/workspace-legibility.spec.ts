import { expect, test, type Locator } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

async function fontSize(locator: Locator) {
  return locator.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
}

async function box(locator: Locator) {
  return locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
}

test("workspace navigation, settings metadata, and controls remain readable", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: {
        integrations: {
          shopify: {
            status: "ACTIVE",
            lastSyncedAt: "2026-09-09T00:00:00.000Z",
          },
          meta: {
            status: "ACTIVE",
            lastSyncedAt: "2026-09-09T00:00:00.000Z",
            adAccounts: [{ id: "act_1" }],
          },
          tiktok: {
            status: "DISCONNECTED",
            lastSyncedAt: null,
          },
        },
      },
    },
  });

  await page.goto("/app/settings");

  const firstNav = page.locator(".sidebar-nav a").first();
  const firstNavIcon = firstNav.locator("svg");
  const heading = page.getByRole("heading", { name: "Settings", exact: true });
  const action = page.getByRole("link", { name: "Manage integrations" });
  const settingsLabel = page.locator(".settings-list dt").first();
  const settingsValue = page.locator(".settings-list dd").first();
  const preferenceMeta = page.locator(".preference-grid small").first();
  const badge = page.locator(".status-badge").first();

  await expect(firstNav).toBeVisible();
  await expect(firstNavIcon).toBeVisible();
  await expect(heading).toBeVisible();
  await expect(action).toBeVisible();
  await expect(settingsLabel).toBeVisible();
  await expect(settingsValue).toBeVisible();
  await expect(preferenceMeta).toBeVisible();
  await expect(badge).toBeVisible();

  expect(await fontSize(firstNav)).toBeGreaterThanOrEqual(13);
  expect(await box(firstNav)).toMatchObject({ height: expect.any(Number) });
  expect((await box(firstNav)).height).toBeGreaterThanOrEqual(40);

  const iconBox = await box(firstNavIcon);
  expect(iconBox.width).toBeGreaterThanOrEqual(19);
  expect(iconBox.height).toBeGreaterThanOrEqual(19);

  expect(await fontSize(heading)).toBeGreaterThanOrEqual(28);
  expect(await fontSize(settingsLabel)).toBeGreaterThanOrEqual(11);
  expect(await fontSize(settingsValue)).toBeGreaterThanOrEqual(12);
  expect(await fontSize(preferenceMeta)).toBeGreaterThanOrEqual(11);
  expect(await fontSize(badge)).toBeGreaterThanOrEqual(10);
  expect((await box(action)).height).toBeGreaterThanOrEqual(36);
});

test("topbar icon controls keep a readable hit target across themes", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: { integrations: { shopify: null, meta: null, tiktok: null } },
    },
  });

  await page.goto("/app/settings");

  const health = page.getByRole("link", { name: "Integration health" });
  const theme = page.getByRole("button", { name: /switch to dark mode/i });
  const avatar = page.locator(".profile-avatar");

  for (const locator of [health, theme, avatar]) {
    await expect(locator).toBeVisible();
    const dimensions = await box(locator);
    expect(dimensions.width).toBeGreaterThanOrEqual(36);
    expect(dimensions.height).toBeGreaterThanOrEqual(36);
  }

  await theme.click();
  const lightTheme = page.getByRole("button", { name: /switch to light mode/i });
  await expect(lightTheme).toBeVisible();
  expect((await box(lightTheme)).height).toBeGreaterThanOrEqual(36);

  const healthStyle = await health.evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, opacity: Number(style.opacity), visibility: style.visibility };
  });
  expect(healthStyle.color).not.toBe("rgba(0, 0, 0, 0)");
  expect(healthStyle.opacity).toBeGreaterThan(0.5);
  expect(healthStyle.visibility).toBe("visible");
});

test("mobile workspace keeps the horizontal sidebar full width", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: { integrations: { shopify: null, meta: null, tiktok: null } },
    },
  });

  await page.goto("/app/settings");

  const shell = page.locator(".stride-workspace.app-shell");
  const sidebar = page.locator(".app-sidebar");
  const sidebarBox = await box(sidebar);
  const shellDisplay = await shell.evaluate((element) => getComputedStyle(element).display);

  expect(shellDisplay).toBe("block");
  expect(sidebarBox.width).toBeGreaterThanOrEqual(800);
  expect(sidebarBox.width).toBeLessThanOrEqual(820);
});
