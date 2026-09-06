import { expect, test } from "@playwright/test";
import { installApiMock, testSession, testStore } from "./helpers/mock-api";

const shopifyStatus = {
  store: {
    id: testStore.id,
    name: testStore.name,
    myshopifyDomain: testStore.myshopifyDomain,
    currencyCode: testStore.currencyCode,
    ianaTimezone: testStore.ianaTimezone,
  },
  connection: {
    status: "ACTIVE",
    scopes: ["read_products", "read_inventory", "read_locations", "read_orders"],
    apiVersion: "2026-07",
    installedAt: "2026-09-01T00:00:00.000Z",
    uninstalledAt: null,
    lastSyncedAt: "2026-09-06T12:00:00.000Z",
    lastReconciledAt: null,
    nextReconciliationAt: null,
    reconciliationIntervalMinutes: 60,
  },
  counts: {
    products: 12,
    variants: 24,
    inventoryLevels: 48,
    locations: 2,
    orders: 7,
  },
  orderHistory: null,
  reconciliation: null,
};

const pixelNotInstalled = {
  status: "NOT_INSTALLED",
  collectorUrl: "https://backend.example.com/v1/pixel/collect",
  requiredShopifyScopes: ["write_pixels"],
};

const metaDisconnected = {
  connected: false,
  configured: false,
  status: "DISCONNECTED",
  connection: null,
  adAccounts: [],
  catalogs: [],
};

function providerOverrides(store = testStore) {
  return {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [store] } },
    "GET /v1/stores/store_test_1/integrations/shopify/status": { json: shopifyStatus },
    "GET /v1/stores/store_test_1/pixel/status": { json: pixelNotInstalled },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaDisconnected },
  } as const;
}

test("owner can see explicit Pixel and Meta setup actions", async ({ page }) => {
  await installApiMock(page, providerOverrides());

  await page.goto("/app/integrations");

  await expect(page.getByRole("button", { name: "Install Stride Pixel" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Connect Meta Ads" })).toBeEnabled();
});

test("member access stays read-only for provider installation and connection", async ({ page }) => {
  const memberStore = { ...testStore, role: "MEMBER" };
  await installApiMock(page, providerOverrides(memberStore));

  await page.goto("/app/integrations");

  await expect(page.getByRole("button", { name: "Install Stride Pixel" })).toBeDisabled();
  await expect(page.getByText(/only store owners\/admins can install or repair the pixel/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Meta Ads" })).toHaveCount(0);
  const providerReadOnlyNotes = page.getByText(/an owner or admin must connect providers/i);
  await expect(providerReadOnlyNotes).toHaveCount(2);
  await expect(providerReadOnlyNotes.first()).toBeVisible();
});

test("Pixel installation failure remains a recoverable integration error", async ({ page }) => {
  await installApiMock(page, {
    ...providerOverrides(),
    "POST /v1/stores/store_test_1/pixel/install": {
      status: 503,
      json: { message: "Shopify Web Pixel API unavailable", code: "PIXEL_INSTALL_UNAVAILABLE" },
    },
  });

  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Install Stride Pixel" }).click();

  await expect(page.getByText("Pixel installation was not changed.")).toBeVisible();
  await expect(page.getByText("Shopify Web Pixel API unavailable")).toBeVisible();
});
