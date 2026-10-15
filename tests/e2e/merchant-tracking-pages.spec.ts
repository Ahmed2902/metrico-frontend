import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const timestamp = "2026-10-14T12:00:00.000Z";
const coverage = { denominator: 0, clickId: 0, browserId: 0, email: 0, phone: 0, externalId: 0, userAgent: 0, ip: 0 };
async function setup(page: Page, role = "OWNER") {
  let mode = "SHADOW";
  const writes: Array<{ path: string; body: Record<string, unknown> }> = [];
  const destination = () => ({ id: "dest-meta", provider: "META", externalId: "123", displayName: "Store website pixel", status: "ACTIVE", configJson: { deliveryMode: mode, enhancedMatching: false, funnelEvents: true } });
  await installSignedInApiMock(page, {
    [`GET /v1/stores`]: { json: { stores: [{ ...testStore, role, pixelInstallation: { status: "ACTIVE", lastEventAt: timestamp, lastError: null } }] } },
    [`GET ${scope}/integrations/shopify/status`]: { json: { store: testStore, connection: { status: "ACTIVE", lastSyncedAt: timestamp, scopes: [] }, counts: { products: 2, variants: 2, inventoryLevels: 2, locations: 1, orders: 3 } } },
    [`GET ${scope}/pixel/status`]: { json: { status: "ACTIVE", lastEventAt: timestamp, installedAt: timestamp, collectorUrl: "https://api.example.test/v1/pixel/events", requiredShopifyScopes: [] } },
    [`GET ${scope}/integrations/meta/status`]: { json: { connected: true, configured: true, status: "ACTIVE", adAccounts: [{ metaAccountId: "account-a", name: "Store advertising account" }], catalogs: [], connection: { scopes: [], lastSyncedAt: timestamp } } },
    [`GET ${scope}/integrations/tiktok/status`]: { json: { status: "DISCONNECTED", selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [] } },
    [`GET ${scope}/conversion-delivery/destinations`]: () => ({ json: { items: [destination()] } }),
    [`GET ${scope}/conversion-delivery/setup-options`]: { json: { provider: "META", automaticSetupAvailable: true, needsPermission: false, needsAdAccountSelection: false, options: [{ id: "option-a", name: "Store website pixel", accountName: "Store advertising account" }] } },
    [`PATCH ${scope}/conversion-delivery/destinations/dest-meta/signals`]: request => {
      const body = request.postDataJSON(); writes.push({ path: new URL(request.url()).pathname, body }); mode = body.deliveryMode;
      return { json: { updated: true } };
    },
    [`GET ${scope}/conversion-delivery/delivery-health`]: { json: { items: [{ provider: "META", alerts: [] }] } },
    [`GET ${scope}/conversion-delivery/signal-health`]: () => ({ json: {
      commercePurchases: 3, enhancedMatchingApproved: false, providers: [{ provider: "META", connection: { status: "ACTIVE", permissionAvailable: true },
        destinations: [{ id: "dest-meta", name: "Store website pixel", active: true, deliveryMode: mode, enhancedMatching: false, funnelEvents: true }],
        facts: [
          { eventName: "PURCHASE", status: "DELIVERED", reasonCode: null, total: 1, lastDelivery: timestamp, coverage },
          { eventName: "PRODUCT_VIEW", status: "DELIVERED", reasonCode: null, total: 8, lastDelivery: timestamp, coverage },
          { eventName: "ADD_TO_CART", status: "RETRY", reasonCode: "PROVIDER_RETRY", total: 3, lastDelivery: null, coverage },
          { eventName: "BEGIN_CHECKOUT", status: "SKIPPED", reasonCode: "SHADOW_MODE", total: 2, lastDelivery: null, coverage },
        ], funnel: [{ eventName: "PRODUCT_VIEW", collected: 20 }, { eventName: "ADD_TO_CART", collected: 6 }, { eventName: "BEGIN_CHECKOUT", collected: 4 }],
      }],
    } }),
  });
  return { writes };
}

test("connections show four focused cards and do not mount testing or diagnostics", async ({ page }, info) => {
  await setup(page);
  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Connections", exact: true })).toBeVisible();
  for (const name of ["Shopify connection", "Metrico Pixel connection", "Meta connection", "TikTok connection"]) await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Test your ad channels" })).toHaveCount(0);
  await expect(page.getByText("Enable Shopify app embed (optional)", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion signals" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBe(true);
  await page.screenshot({ path: `artifacts/browser/tracking-pages/connections-${info.project.name}.png`, fullPage: true });
  await page.getByText("Enable Shopify app embed (optional)", { exact: true }).click();
  await expect(page.getByText("Enable the Shopify app embed for browser signals and cart recovery", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open Shopify theme editor", exact: true })).toBeVisible();
});

test("live activation requires a deliberate ownership confirmation", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/app/integrations");
  const meta = page.getByRole("region", { name: "Meta connection", exact: true });
  await meta.getByRole("button", { name: /Manage connection|Review sharing|Finish setup/ }).click();
  const activate = meta.getByRole("button", { name: "Enable live event sharing", exact: true });
  await expect(activate).toBeDisabled();
  expect(state.writes).toHaveLength(0);
  await meta.getByRole("checkbox", { name: "I checked other trackers and want Metrico to send events to this pixel." }).check();
  await activate.click();
  await expect(meta.getByText("Live sharing enabled", { exact: false })).toBeVisible();
  expect(state.writes).toEqual([{ path: `${scope}/conversion-delivery/destinations/dest-meta/signals`, body: { enhancedMatching: false, funnelEvents: true, overlapPolicy: "STRIDE_EXCLUSIVE", deliveryMode: "LIVE" } }]);
});

test("Events explain acceptance and preview without test controls", async ({ page }, info) => {
  await setup(page);
  await page.goto("/app/events");
  await expect(page.getByRole("heading", { name: "Events", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Delivery results", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preview is on", exact: true })).toBeVisible();
  const table = page.getByRole("table");
  expect(await table.locator("..").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  const purchaseCells = table.getByRole("row").filter({ hasText: "Purchases" }).getByRole("cell");
  await expect(purchaseCells.nth(1)).toHaveText("3");
  await expect(purchaseCells.nth(2)).toHaveText("1");
  await expect(page.getByRole("img", { name: "14 recorded event deliveries. Counts are listed beside the chart." })).toBeVisible();
  await expect(page.getByText("Customer matching is waiting for Shopify approval.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Meta test event" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Conversion signals" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBe(true);
  await page.screenshot({ path: `artifacts/browser/tracking-pages/events-${info.project.name}.png`, fullPage: true });
});

test("review checks appear only on Testing and do not send a test on page load", async ({ page }, info) => {
  await setup(page);
  const testRequests: string[] = [];
  page.on("request", request => { if (request.method() === "POST" && /conversion-delivery.*\/test/.test(request.url())) testRequests.push(request.url()); });
  await page.goto("/app/testing");
  await expect(page.getByRole("heading", { name: "Testing", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check storefront tracking", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Meta test event", exact: true })).toBeDisabled();
  await expect(page.getByRole("heading", { name: "Recent event deliveries" })).toHaveCount(0);
  expect(testRequests).toHaveLength(0);
  await page.screenshot({ path: `artifacts/browser/tracking-pages/testing-${info.project.name}.png`, fullPage: true });
});

test("members cannot open review test controls", async ({ page }) => {
  await setup(page, "MEMBER");
  await page.goto("/app/testing");
  await expect(page.getByText("Testing is available to store owners and admins.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Meta test event" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Tracking pages" }).getByRole("link", { name: "Testing", exact: true })).toHaveCount(0);
});
