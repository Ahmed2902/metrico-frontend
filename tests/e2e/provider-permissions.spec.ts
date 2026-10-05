import { expect, test } from "@playwright/test";
import { installApiMock, testSession, testStore, testUser } from "./helpers/mock-api";

const providerDisconnectedStore = {
  ...testStore,
  metaConnection: { status: "DISCONNECTED", lastSyncedAt: null },
  tiktokConnection: { status: "DISCONNECTED", lastSyncedAt: null },
};

const secondStore = {
  ...providerDisconnectedStore,
  id: "store_test_2",
  name: "Second Test Store",
  myshopifyDomain: "second-test-store.myshopify.com",
  currencyCode: "EUR",
};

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

const secondShopifyStatus = {
  ...shopifyStatus,
  store: {
    ...shopifyStatus.store,
    id: secondStore.id,
    name: secondStore.name,
    myshopifyDomain: secondStore.myshopifyDomain,
    currencyCode: secondStore.currencyCode,
  },
};

const pixelNotInstalled = {
  status: "NOT_INSTALLED",
  collectorUrl: "https://backend.example.com/v1/pixel/collect",
  requiredShopifyScopes: ["write_pixels", "read_pixels", "read_customer_events"],
};

const pixelHealth = {
  checkedAt: "2026-09-08T00:00:00.000Z",
  installation: { status: "ACTIVE", lastEventAt: "2026-09-07T23:59:00.000Z", lastError: null },
  collector: {
    acceptedEvents24h: 128,
    lastAcceptedEventAt: "2026-09-07T23:59:00.000Z",
    lastAcceptedEventAgeMs: 60_000,
    rejectedBatchesSource: "APPLICATION_LOGS",
  },
  journeyRepair: { pending: 2, oldestQueuedAt: "2026-09-07T23:58:00.000Z", oldestAgeMs: 120_000 },
  pendingOrderLinks: { pending: 1, oldestPendingAt: "2026-09-07T23:57:00.000Z", oldestAgeMs: 180_000 },
  behaviorRollup: {
    pendingSessions: 3,
    oldestDirtyAt: "2026-09-07T23:58:30.000Z",
    oldestDirtyAgeMs: 90_000,
    lastRolledUpAt: "2026-09-07T23:59:30.000Z",
    lastRolledUpAgeMs: 30_000,
    lastError: null,
  },
  attributionRollup: {
    pendingSessions: 1,
    oldestDirtyAt: "2026-09-07T23:59:10.000Z",
    oldestDirtyAgeMs: 50_000,
    lastRolledUpAt: "2026-09-07T23:59:20.000Z",
    lastRolledUpAgeMs: 40_000,
    lastError: null,
  },
  retention: {
    expiredEventsPendingCleanup: 4,
    oldestExpiredEventAt: "2026-09-07T23:55:00.000Z",
    oldestExpiredEventAgeMs: 300_000,
    expiredSessionsPendingCleanup: 1,
    oldestExpiredSessionAt: "2026-09-07T23:56:00.000Z",
    oldestExpiredSessionAgeMs: 240_000,
  },
};

const metaDisconnected = {
  connected: false,
  configured: false,
  status: "DISCONNECTED",
  connection: null,
  adAccounts: [],
  catalogs: [],
};

const googleDisconnected = {
  id: null,
  status: "DISCONNECTED",
  selectedCustomerIds: [],
  scopes: [],
  apiVersion: "v25",
  lastSyncedAt: null,
  lastSyncStatus: null,
  lastSyncError: null,
};

function providerOverrides(store = providerDisconnectedStore) {
  return {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [store] } },
    "GET /v1/stores/store_test_1/integrations/shopify/status": { json: shopifyStatus },
    "GET /v1/stores/store_test_1/pixel/status": { json: pixelNotInstalled },
    "GET /v1/stores/store_test_1/pixel/health": { json: pixelHealth },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaDisconnected },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": { json: googleDisconnected },
  } as const;
}

test("owner can see explicit Pixel and Meta setup actions plus Pixel operational health", async ({ page }) => {
  await installApiMock(page, providerOverrides());

  await page.goto("/app/integrations");

  await expect(page.getByRole("button", { name: "Install Metrico Pixel" })).toBeEnabled();
  await expect(page.getByText("Required Shopify scopes")).toHaveCount(0);
  await expect(page.getByText(/write_pixels|read_pixels|read_customer_events/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect Meta Ads" })).toBeEnabled();
  await expect(page.getByText("Pixel worker and ingestion state")).toBeVisible();
  await expect(page.getByText("128")).toBeVisible();
});

test("owner can open Shopify privacy request exports without fetching export bodies eagerly", async ({ page }) => {
  let listReads = 0;
  let detailReads = 0;
  await installApiMock(page, {
    ...providerOverrides(),
    "GET /v1/stores/store_test_1/integrations/shopify/privacy/data-requests": () => {
      listReads += 1;
      return {
        json: {
          requests: [{
            id: "11111111-1111-4111-8111-111111111111",
            requestedOrderIds: ["gid://shopify/Order/123"],
            completedAt: "2026-09-08T00:00:00.000Z",
            createdAt: "2026-09-07T23:59:00.000Z",
          }],
        },
      };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/privacy/data-requests/11111111-1111-4111-8111-111111111111": () => {
      detailReads += 1;
      return {
        json: {
          request: {
            id: "11111111-1111-4111-8111-111111111111",
            requestedOrderIds: ["gid://shopify/Order/123"],
            completedAt: "2026-09-08T00:00:00.000Z",
            createdAt: "2026-09-07T23:59:00.000Z",
            exportJson: { requestedOrderIds: ["gid://shopify/Order/123"], orders: [] },
          },
        },
      };
    },
  });

  await page.goto("/app/integrations");
  expect(listReads).toBe(0);
  expect(detailReads).toBe(0);

  await page.getByRole("button", { name: "Review requests" }).click();
  await expect(page.getByText("11111111-1111-4111-8111-111111111111")).toBeVisible();
  expect(listReads).toBe(1);
  expect(detailReads).toBe(0);

  await page.getByRole("button", { name: "Open export" }).click();
  await expect(page.getByText("gid://shopify/Order/123", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download JSON" })).toBeVisible();
  expect(detailReads).toBe(1);
});

test("a new Shopify document clears previous privileged integration state before reading the next tenant", async ({ page }) => {
  let currentStore = providerDisconnectedStore;
  let wrongStoreDetailReads = 0;
  await installApiMock(page, {
    ...providerOverrides(),
    "POST /v1/integrations/shopify/session/bootstrap": () => ({ json: { store: { id: currentStore.id, shop: currentStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: "123", role: "OWNER" } } }),
    "GET /v1/stores": { json: { stores: [providerDisconnectedStore, secondStore] } },
    "GET /v1/stores/store_test_2/integrations/shopify/status": { json: secondShopifyStatus },
    "GET /v1/stores/store_test_2/pixel/status": { json: pixelNotInstalled },
    "GET /v1/stores/store_test_2/pixel/health": { json: { ...pixelHealth, collector: { ...pixelHealth.collector, acceptedEvents24h: 7 } } },
    "GET /v1/stores/store_test_2/integrations/meta/status": { json: metaDisconnected },
    "GET /v1/stores/store_test_2/integrations/google-ads/status": { json: googleDisconnected },
    "GET /v1/stores/store_test_2/integrations/shopify/privacy/data-requests": { json: { requests: [] } },
    "GET /v1/stores/store_test_1/integrations/shopify/privacy/data-requests": {
      json: {
        requests: [{
          id: "11111111-1111-4111-8111-111111111111",
          requestedOrderIds: ["gid://shopify/Order/123"],
          completedAt: "2026-09-08T00:00:00.000Z",
          createdAt: "2026-09-07T23:59:00.000Z",
        }],
      },
    },
    "GET /v1/stores/store_test_1/integrations/shopify/privacy/data-requests/11111111-1111-4111-8111-111111111111": {
      json: {
        request: {
          id: "11111111-1111-4111-8111-111111111111",
          requestedOrderIds: ["gid://shopify/Order/123"],
          completedAt: "2026-09-08T00:00:00.000Z",
          createdAt: "2026-09-07T23:59:00.000Z",
          exportJson: { requestedOrderIds: ["gid://shopify/Order/123"] },
        },
      },
    },
    "GET /v1/stores/store_test_2/integrations/shopify/privacy/data-requests/11111111-1111-4111-8111-111111111111": () => {
      wrongStoreDetailReads += 1;
      return { status: 404, json: { message: "Wrong-store request", code: "TEST_CROSS_STORE" } };
    },
  });

  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Review requests" }).click();
  await page.getByRole("button", { name: "Open export" }).click();
  await expect(page.getByText("gid://shopify/Order/123", { exact: true })).toBeVisible();

  await expect(page.getByLabel("Selected store")).toHaveCount(0);
  currentStore = secondStore;
  await page.reload();
  await expect(page.getByRole("complementary", { name: "Primary workspace navigation" }).getByText(secondStore.myshopifyDomain, { exact: true })).toBeVisible();
  await expect(page.getByText("gid://shopify/Order/123", { exact: true })).toHaveCount(0);
  await expect(page.getByText("11111111-1111-4111-8111-111111111111")).toHaveCount(0);
  expect(wrongStoreDetailReads).toBe(0);
});

test("member access stays read-only and never calls Owner/Admin operational endpoints", async ({ page }) => {
  const memberStore = { ...providerDisconnectedStore, role: "MEMBER" };
  let privilegedReads = 0;
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.endsWith("/pixel/health") || pathname.includes("/privacy/data-requests")) privilegedReads += 1;
  });
  await installApiMock(page, providerOverrides(memberStore));

  await page.goto("/app/integrations");

  await expect(page.getByRole("button", { name: "Install Metrico Pixel" })).toBeDisabled();
  await expect(page.getByText(/only store owners\/admins can install or repair the pixel/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Meta Ads" })).toHaveCount(0);
  await expect(page.getByText("Pixel worker and ingestion state")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review requests" })).toHaveCount(0);
  const providerReadOnlyNotes = page.getByText(/an owner or admin must connect providers/i);
  await expect(providerReadOnlyNotes).toHaveCount(2);
  await expect(providerReadOnlyNotes.first()).toBeVisible();
  await expect(providerReadOnlyNotes.last()).toBeVisible();
  expect(privilegedReads).toBe(0);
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
  await page.getByRole("button", { name: "Install Metrico Pixel" }).click();

  await expect(page.getByText("Pixel installation was not changed.")).toBeVisible();
  await expect(page.getByText("Shopify Web Pixel API unavailable")).toBeVisible();
});
