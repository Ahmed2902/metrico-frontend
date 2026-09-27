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
            advertisers: [],
          },
        },
      },
    },
    "GET /v1/stores/store_test_1/billing": { json: testBillingState },
  });

  await page.goto("/app/settings");

  const workspace = page.locator(".stride-workspace");
  const firstNav = page.locator(".stride-v2-nav-item").first();
  const firstNavIcon = firstNav.locator("svg");
  const heading = page.getByRole("heading", { name: "Settings", exact: true });
  const action = page.getByRole("link", { name: "Manage integrations" });
  const settingsLabel = page.locator(".settings-list dt").first();
  const settingsValue = page.locator(".settings-list dd").first();
  const preferenceMeta = page.locator(".preference-grid small").first();
  const badge = page.locator(".status-badge").first();

  await expect(workspace).toBeVisible();
  await expect(page.locator(".stride-workspace-tabs")).toHaveCount(0);
  await expect(firstNav).toBeVisible();
  await expect(firstNavIcon).toBeVisible();
  await expect(heading).toBeVisible();
  await expect(action).toBeVisible();
  await expect(settingsLabel).toBeVisible();
  await expect(settingsValue).toBeVisible();
  await expect(preferenceMeta).toBeVisible();
  await expect(badge).toBeVisible();

  const workspaceFontFamily = await workspace.evaluate((element) => getComputedStyle(element).fontFamily.toLowerCase());
  expect(workspaceFontFamily).toContain("geist");
  expect(await fontSize(firstNav)).toBeGreaterThanOrEqual(13);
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

test("topbar controls keep a readable hit target across themes", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: { integrations: { shopify: null, meta: null, tiktok: null } },
    },
    "GET /v1/stores/store_test_1/billing": { json: testBillingState },
  });

  await page.goto("/app/settings");

  const sync = page.locator(".stride-v2-sync-button");
  const theme = page.getByRole("button", { name: /switch to dark mode/i });
  const avatar = page.locator(".stride-v2-profile-avatar");

  for (const locator of [sync, theme, avatar]) {
    await expect(locator).toBeVisible();
    const dimensions = await box(locator);
    expect(dimensions.width).toBeGreaterThanOrEqual(36);
    expect(dimensions.height).toBeGreaterThanOrEqual(36);
  }

  await theme.click();
  const lightTheme = page.getByRole("button", { name: /switch to light mode/i });
  await expect(lightTheme).toBeVisible();
  expect((await box(lightTheme)).height).toBeGreaterThanOrEqual(36);

  const avatarStyle = await avatar.evaluate((element) => {
    const style = getComputedStyle(element);
    return { color: style.color, opacity: Number(style.opacity), visibility: style.visibility };
  });
  expect(avatarStyle.color).not.toBe("rgba(0, 0, 0, 0)");
  expect(avatarStyle.opacity).toBeGreaterThan(0.5);
  expect(avatarStyle.visibility).toBe("visible");
});

test("mobile workspace keeps the recovery sidebar full width and wrapped", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 900 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: { integrations: { shopify: null, meta: null, tiktok: null } },
    },
    "GET /v1/stores/store_test_1/billing": { json: testBillingState },
  });

  await page.goto("/app/settings");

  const shell = page.locator(".stride-workspace.app-shell");
  const sidebar = page.locator(".app-sidebar");
  const nav = page.locator(".stride-v2-nav");
  const sidebarBox = await box(sidebar);
  const shellDisplay = await shell.evaluate((element) => getComputedStyle(element).display);
  const navStyle = await nav.evaluate((element) => {
    const style = getComputedStyle(element);
    return { display: style.display, overflowX: style.overflowX };
  });

  expect(shellDisplay).toBe("block");
  expect(sidebarBox.width).toBeGreaterThanOrEqual(800);
  expect(sidebarBox.width).toBeLessThanOrEqual(820);
  expect(navStyle.display).toBe("grid");
  expect(navStyle.overflowX).toBe("hidden");
});

test("consolidated workspace tabs replace duplicate product and advertising view bars", async ({ page }) => {
  await installSignedInApiMock(page);

  await page.goto("/app/products");
  await expect(page.getByRole("navigation", { name: "Commerce views" })).toBeVisible();
  await expect(page.locator('nav[aria-label="Product workspace views"]')).toBeHidden();

  await page.goto("/app/ads?provider=TIKTOK&accountId=act_1&currency=USD&days=30");
  const marketingViews = page.getByRole("navigation", { name: "Marketing views" });
  await expect(marketingViews).toBeVisible();
  await expect(page.locator('nav[aria-label="Advertising views"]')).toBeHidden();
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /provider=TIKTOK/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /accountId=act_1/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /currency=USD/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /days=30/);
});
