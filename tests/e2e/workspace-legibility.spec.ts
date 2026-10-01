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

test("frontend v2 navigation, settings metadata, and controls remain readable", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: {
        integrations: {
          shopify: { status: "ACTIVE", lastSyncedAt: "2026-09-09T00:00:00.000Z" },
          meta: { status: "ACTIVE", lastSyncedAt: "2026-09-09T00:00:00.000Z", adAccounts: [{ id: "act_1" }] },
          tiktok: { status: "DISCONNECTED", lastSyncedAt: null, advertisers: [] },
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
  const action = page.getByRole("link", { name: "Manage connections" });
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
  expect(iconBox.width).toBeGreaterThanOrEqual(18);
  expect(iconBox.height).toBeGreaterThanOrEqual(18);

  expect(await fontSize(heading)).toBeGreaterThanOrEqual(28);
  expect(await fontSize(settingsLabel)).toBeGreaterThanOrEqual(11);
  expect(await fontSize(settingsValue)).toBeGreaterThanOrEqual(12);
  expect(await fontSize(preferenceMeta)).toBeGreaterThanOrEqual(11);
  expect(await fontSize(badge)).toBeGreaterThanOrEqual(11.5);
  expect((await box(action)).height).toBeGreaterThanOrEqual(36);
});

test("topbar controls keep production hit targets across themes", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": { json: { integrations: { shopify: null, meta: null, tiktok: null } } },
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

  await avatar.click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();

  await theme.click();
  const lightTheme = page.getByRole("button", { name: /switch to light mode/i });
  await expect(lightTheme).toBeVisible();
  expect((await box(lightTheme)).height).toBeGreaterThanOrEqual(36);

  const darkSurface = await page.locator(".app-content").evaluate((element) => getComputedStyle(element.closest(".stride-workspace")!).backgroundColor);
  expect(darkSurface).toBe("rgb(11, 16, 21)");
});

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

test("workspace navigation is the only commerce and marketing route navigation", async ({ page }) => {
  await installSignedInApiMock(page);

  await page.goto("/app/products");
  await expect(page.getByRole("navigation", { name: "Commerce views" })).toBeVisible();
  await expect(page.locator('nav[aria-label="Product workspace views"]')).toHaveCount(0);

  await page.goto("/app/ads?provider=TIKTOK&accountId=act_1&currency=USD&days=30");
  const marketingViews = page.getByRole("navigation", { name: "Marketing views" });
  await expect(marketingViews).toBeVisible();
  await expect(page.locator('nav[aria-label="Advertising views"]')).toHaveCount(0);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /provider=TIKTOK/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /accountId=act_1/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /currency=USD/);
  await expect(marketingViews.getByRole("link", { name: "Campaigns" })).toHaveAttribute("href", /days=30/);
});

test("dead stock is an explicit attention state instead of a washed-out neutral", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/inventory": {
      json: {
        window: { days: 30, current: { from: "2026-08-22", to: "2026-09-20" }, comparison: { from: "2026-07-23", to: "2026-08-21" } },
        inventoryMode: "TRUSTED",
        pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
        items: [{
          inventoryItemId: "inventory_1",
          product: { id: "product_1", shopifyProductId: "gid://shopify/Product/1", title: "Classic Hoodie" },
          variant: { id: "variant_1", shopifyVariantId: "gid://shopify/ProductVariant/1", title: "White / L", displayName: "Classic Hoodie - White / L", sku: "HOOD-WHT-L" },
          tracked: true,
          available: 30,
          incoming: 0,
          committed: 0,
          onHand: 30,
          unitsSoldInWindow: 0,
          unitsPerDay: 0,
          daysCover: null,
          locations: [{ available: 30, incoming: 0, committed: 0, onHand: 30, location: { id: "location_1", name: "Shop location" } }],
        }],
      },
    },
    "GET /v1/stores/store_test_1/intelligence/settings/inventory-planning": { json: { inventoryRestockLeadTimeDays: 14, inventoryLowStockThreshold: 20 } },
    "GET /v1/stores/store_test_1/integrations/shopify/summary": { json: { inventory: { available: 30, incoming: 0 } } },
    "GET /v1/stores/store_test_1/integrations/shopify/locations": { json: [{ id: "location_1", name: "Shop location" }] },
  });

  await page.goto("/app/inventory");
  const deadStock = page.locator('.status-badge[data-status="DEAD STOCK"]');
  await expect(deadStock).toBeVisible();
  await expect(deadStock).toHaveCSS("background-color", "rgb(255, 244, 216)");
  await expect(deadStock).toHaveCSS("color", "rgb(138, 90, 5)");
  await expect(deadStock).toHaveCSS("border-top-color", "rgb(233, 198, 118)");
  expect(await fontSize(deadStock)).toBeGreaterThanOrEqual(11.5);
});

test("location capability states remain unmistakable from their surface", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/shopify/locations": {
      json: [{
        id: "location_1",
        shopifyLocationId: "gid://shopify/Location/1",
        name: "My Custom Location",
        isActive: true,
        fulfillsOnlineOrders: true,
        shipsInventory: false,
        hasActiveInventory: true,
        deactivatedAt: null,
        addressJson: { address1: "123 Main St", city: "Toronto", province: "Ontario", zip: "A1A 1A1", country: "Canada" },
        shopifyUpdatedAt: "2026-08-22T00:00:00.000Z",
        availableInventory: 50,
        incomingInventory: 0,
        onHandInventory: 50,
        inventoryLevelCount: 1,
      }],
    },
  });

  await page.goto("/app/locations");
  const chips = page.locator(".location-capabilities span");
  await expect(chips).toHaveCount(3);
  const enabled = chips.filter({ hasText: "Fulfills online orders" });
  const disabled = chips.filter({ hasText: "Ships inventory" });

  await expect(enabled).toHaveCSS("background-color", "rgb(232, 246, 239)");
  await expect(enabled).toHaveCSS("color", "rgb(8, 121, 85)");
  await expect(disabled).toHaveCSS("background-color", "rgb(237, 241, 244)");
  await expect(disabled).toHaveCSS("color", "rgb(63, 75, 87)");
  expect(await fontSize(enabled)).toBeGreaterThanOrEqual(11.5);
  expect(await fontSize(disabled)).toBeGreaterThanOrEqual(11.5);
});

test("marketing overview exposes visual provider comparisons instead of only raw tables", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": {
      json: {
        schemaVersion: "1",
        truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED", storefront: "PIXEL", intelligence: "DETERMINISTIC" },
        filters: { provider: "ALL", accountId: null, currency: null },
        window: { current: { from: "2026-08-30", to: "2026-09-28" }, comparison: { from: "2026-07-31", to: "2026-08-29" }, days: 30 },
        accounts: [],
        counts: {},
        providerEvidence: [
          {
            provider: "META",
            currency: "USD",
            accountIds: ["meta_1"],
            current: { evidenceAvailable: true, sourceRows: 30, spend: 12000, impressions: 500000, clicks: 14000, ctr: 0.028, cpc: 0.86, cpm: 24, providerConversions: 620, providerConversionValue: 42000, providerRoas: 3.5 },
            comparison: { evidenceAvailable: true, sourceRows: 30, spend: 10000, impressions: 430000, clicks: 12000, ctr: 0.0279, cpc: 0.83, cpm: 23.2, providerConversions: 500, providerConversionValue: 35000, providerRoas: 3.5 },
            change: { spend: 0.2, impressions: 0.16, clicks: 0.17, ctr: 0.004, cpc: 0.03, cpm: 0.03, providerConversions: 0.24, providerConversionValue: 0.2, providerRoas: 0 },
          },
          {
            provider: "TIKTOK",
            currency: "USD",
            accountIds: ["tt_1"],
            current: { evidenceAvailable: true, sourceRows: 30, spend: 7000, impressions: 410000, clicks: 11000, ctr: 0.0268, cpc: 0.64, cpm: 17.1, providerConversions: 300, providerConversionValue: 18000, providerRoas: 2.57 },
            comparison: { evidenceAvailable: true, sourceRows: 30, spend: 6500, impressions: 390000, clicks: 10000, ctr: 0.0256, cpc: 0.65, cpm: 16.7, providerConversions: 280, providerConversionValue: 16000, providerRoas: 2.46 },
            change: { spend: 0.08, impressions: 0.05, clicks: 0.1, ctr: 0.05, cpc: -0.02, cpm: 0.02, providerConversions: 0.07, providerConversionValue: 0.12, providerRoas: 0.04 },
          },
        ],
        accountEvidence: [],
        commerce: { current: { netOrderValue: 93020 }, comparison: { netOrderValue: 80000 }, change: { netOrderValue: 0.16 } },
        blendedEconomics: {
          currency: "USD",
          current: { compatiblePaidSpend: 19000, mer: 4.9, adSpendRatio: 0.2, contributionBeforeAdvertising: 60000, contributionAfterAdvertising: 41000, evidenceAvailable: true, missingAccountIds: [] },
          comparison: { compatiblePaidSpend: 16500, mer: 4.85, adSpendRatio: 0.21, contributionBeforeAdvertising: 52000, contributionAfterAdvertising: 35500, evidenceAvailable: true, missingAccountIds: [] },
          change: { compatiblePaidSpend: 0.15, mer: 0.01, contributionAfterAdvertising: 0.15 },
        },
        dataQuality: { confidence: "HIGH", items: [] },
        capabilities: { reach: { available: false, reason: "provider-specific" }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "provider attribution overlaps" } },
        methodology: {},
      },
    },
  });

  await page.goto("/app/ads?provider=ALL&days=30");
  await expect(page.getByRole("heading", { name: "Marketing overview" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Paid spend by provider" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reported ROAS by provider" })).toBeVisible();
  await expect(page.locator(".v3-ranked-row")).toHaveCount(4);
  await expect(page.getByText("Meta", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok", { exact: true }).first()).toBeVisible();
});
