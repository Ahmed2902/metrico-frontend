import { expect, test } from "@playwright/test";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { installApiMock, testSession, testStore } from "./helpers/mock-api";
import { startLive } from "./helpers/live";

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

const baseShopifyStatus: ShopifyStatus = {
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
  counts: { products: 12, variants: 24, inventoryLevels: 48, locations: 2, orders: 7 },
  orderHistory: null,
  reconciliation: null,
};

const pixelNotInstalled = {
  status: "NOT_INSTALLED",
  collectorUrl: "https://backend.example.com/v1/pixel/events",
  requiredShopifyScopes: ["write_pixels"],
};

const pixelHealth = {
  checkedAt: "2026-09-09T00:00:00.000Z",
  installation: { status: "NOT_INSTALLED", lastEventAt: null, lastError: null },
  collector: { acceptedEvents24h: 0, lastAcceptedEventAt: null, lastAcceptedEventAgeMs: null, rejectedBatchesSource: "APPLICATION_LOGS" },
  journeyRepair: { pending: 0, oldestQueuedAt: null, oldestAgeMs: null },
  pendingOrderLinks: { pending: 0, oldestPendingAt: null, oldestAgeMs: null },
  behaviorRollup: { pendingSessions: 0, oldestDirtyAt: null, oldestDirtyAgeMs: null, lastRolledUpAt: null, lastRolledUpAgeMs: null, lastError: null },
  attributionRollup: { pendingSessions: 0, oldestDirtyAt: null, oldestDirtyAgeMs: null, lastRolledUpAt: null, lastRolledUpAgeMs: null, lastError: null },
  retention: { expiredEventsPendingCleanup: 0, oldestExpiredEventAt: null, oldestExpiredEventAgeMs: null, expiredSessionsPendingCleanup: 0, oldestExpiredSessionAt: null, oldestExpiredSessionAgeMs: null },
};

const metaDisconnected = {
  connected: false,
  configured: false,
  status: "DISCONNECTED",
  connection: null,
  adAccounts: [],
  catalogs: [],
};

const tiktokDisconnected = {
  connected: false,
  configured: false,
  status: "DISCONNECTED",
  connection: null,
  businessCenterId: null,
  selectedAdvertiserIds: [],
  selectedCatalogIds: [],
  advertisers: [],
  catalogs: [],
};

function baseOverrides(shopifyStatus: ShopifyStatus = baseShopifyStatus) {
  return {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "GET /v1/stores/store_test_1/integrations/shopify/status": { json: shopifyStatus },
    "GET /v1/stores/store_test_1/pixel/status": { json: pixelNotInstalled },
    "GET /v1/stores/store_test_1/pixel/health": { json: pixelHealth },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaDisconnected },
    "GET /v1/stores/store_test_1/integrations/tiktok/status": { json: tiktokDisconnected },
  } as const;
}

test("initial Sync data starts catalog and history concurrently and waits for catalog completion", async ({ page }) => {
  let syncStarted = false;
  let historyStarted = false;
  let syncPolls = 0;

  await installApiMock(page, {
    ...baseOverrides(),
    "POST /v1/stores/store_test_1/integrations/shopify/sync": async () => {
      syncStarted = true;
      const deadline = Date.now() + 1_000;
      while (!historyStarted && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
      return {
        status: 202,
        json: {
          syncRunId: "sync_catalog_1",
          status: "PENDING",
          resourceType: "CatalogInventory",
          deduplicated: false,
        },
      };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/sync/sync_catalog_1": () => {
      syncPolls += 1;
      return syncPolls < 2
        ? { json: { syncRunId: "sync_catalog_1", status: "RUNNING", resourceType: "CatalogInventory", recordsRead: 12, recordsWritten: 8, startedAt: "2026-09-09T00:00:00.000Z", finishedAt: null, lastError: null } }
        : { json: { syncRunId: "sync_catalog_1", status: "SUCCEEDED", resourceType: "CatalogInventory", recordsRead: 36, recordsWritten: 36, startedAt: "2026-09-09T00:00:00.000Z", finishedAt: "2026-09-09T00:00:02.000Z", lastError: null } };
    },
    "POST /v1/stores/store_test_1/integrations/shopify/orders/backfill": () => {
      historyStarted = true;
      return {
        json: {
          syncRunId: "sync_history_1",
          status: "RUNNING",
          resourceType: "OrderHistory",
          providerOperationId: "gid://shopify/BulkOperation/1",
          providerStatus: "RUNNING",
          historyAccess: "LAST_60_DAYS",
        },
      };
    },
    "GET /v1/stores/store_test_1/integrations/shopify/orders/backfill/sync_history_1": {
      json: {
        syncRunId: "sync_history_1",
        status: "SUCCEEDED",
        resourceType: "OrderHistory",
        recordsRead: 7,
        recordsWritten: 7,
        finishedAt: "2026-09-09T00:00:00.000Z",
      },
    },
  });

  await page.goto("/app/integrations");
  const shopify = page.getByRole("region", { name: "Shopify connection" });
  await shopify.getByRole("button", { name: "Sync all Shopify data", exact: true }).click();

  // Both imports start together, and the card says it is done only after the catalog import has finished.
  await expect(shopify.getByRole("status")).toContainText("Syncing products, inventory, orders and refunds");
  await expect.poll(() => syncStarted && historyStarted).toBe(true);
  await expect(shopify.getByRole("status")).toContainText("Products, inventory, orders and refunds synced.", { timeout: 15_000 });
  expect(syncPolls).toBeGreaterThanOrEqual(2);
});

test("PARTIAL catalog refresh remains an attention state instead of masquerading as a successful sync", async ({ page }) => {
  const readyStatus: ShopifyStatus = {
    ...baseShopifyStatus,
    orderHistory: {
      id: "sync_history_done",
      status: "SUCCEEDED",
      recordsRead: 7,
      recordsWritten: 7,
      startedAt: "2026-09-08T23:00:00.000Z",
      finishedAt: "2026-09-08T23:01:00.000Z",
      lastError: null,
    },
  };

  await installApiMock(page, {
    ...baseOverrides(readyStatus),
    "POST /v1/stores/store_test_1/integrations/shopify/sync": {
      status: 202,
      json: {
        syncRunId: "sync_catalog_partial",
        status: "PENDING",
        resourceType: "CatalogInventory",
        deduplicated: false,
      },
    },
    "POST /v1/stores/store_test_1/integrations/shopify/orders/backfill": { json: { syncRunId: "h", status: "SUCCEEDED", resourceType: "OrderHistory", lastError: null } },
    "GET /v1/stores/store_test_1/integrations/shopify/sync/sync_catalog_partial": {
      json: {
        syncRunId: "sync_catalog_partial",
        status: "PARTIAL",
        resourceType: "CatalogInventory",
        recordsRead: 36,
        recordsWritten: 31,
        startedAt: "2026-09-09T00:00:00.000Z",
        finishedAt: "2026-09-09T00:00:02.000Z",
        lastError: "One inventory page failed.",
      },
    },
  });

  await page.goto("/app/integrations");
  const shopify = page.getByRole("region", { name: "Shopify connection" });
  await shopify.getByRole("button", { name: "Sync all Shopify data", exact: true }).click();

  await expect(shopify.getByRole("alert")).toContainText("Products and inventory: One inventory page failed.", { timeout: 15_000 });
  await expect(shopify.getByText("Products, inventory, orders and refunds synced.")).toHaveCount(0);
});


test("browser pairing opens the merchant's theme editor with the current app client ID", async ({ page }) => {
  await installApiMock(page, { ...baseOverrides(), "GET /v1/stores/store_test_1/pixel/status": { json: { ...pixelNotInstalled, status: "ACTIVE" } } });
  await page.goto("/app/integrations");
  const editor = page.getByRole("link", { name: "Open Shopify theme editor" });
  await expect(editor).toBeVisible();
  const url = new URL((await editor.getAttribute("href"))!);
  expect(url.hostname).toBe(testStore.myshopifyDomain);
  expect(url.pathname).toBe("/admin/themes/current/editor");
  expect(url.searchParams.get("activateAppId")).toBe(`${process.env.NEXT_PUBLIC_SHOPIFY_API_KEY}/browser-signals`);
  await expect(editor).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByText(/enable Metrico browser signals and save/)).toBeVisible();
});
