import { expect, test } from "@playwright/test";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { installApiMock, testSession, testStore } from "./helpers/mock-api";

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
  const shopifyZone = page.locator(".integration-provider-zone-shopify");
  await expect(shopifyZone.getByRole("heading", { name: "Shopify", exact: true })).toBeVisible();
  await shopifyZone.getByRole("button", { name: "Sync data", exact: true }).click();

  await expect.poll(() => syncStarted).toBe(true);
  await expect.poll(() => historyStarted).toBe(true);
  await expect.poll(() => syncPolls, { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  await expect(shopifyZone.getByText(/36 records written|historical orders are still importing/i).first()).toBeVisible();
});

test("routine Sync data does not restart a completed full-history import", async ({ page }) => {
  let syncCalls = 0;
  let historyStarts = 0;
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
    "POST /v1/stores/store_test_1/integrations/shopify/sync": () => {
      syncCalls += 1;
      return {
        json: {
          syncRunId: "sync_catalog_2",
          status: "SUCCEEDED",
          resourceType: "CatalogInventory",
          recordsRead: 36,
          recordsWritten: 36,
          finishedAt: "2026-09-09T00:00:02.000Z",
        },
      };
    },
    "POST /v1/stores/store_test_1/integrations/shopify/orders/backfill": () => {
      historyStarts += 1;
      return { status: 500, json: { message: "History should not have restarted", code: "TEST_FAILURE" } };
    },
  });

  await page.goto("/app/integrations");
  const shopifyZone = page.locator(".integration-provider-zone-shopify");
  await shopifyZone.getByRole("button", { name: "Sync data", exact: true }).click();

  await expect.poll(() => syncCalls).toBe(1);
  expect(historyStarts).toBe(0);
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
  const shopifyZone = page.locator(".integration-provider-zone-shopify");
  await shopifyZone.getByRole("button", { name: "Sync data", exact: true }).click();

  await expect(shopifyZone.getByRole("heading", { name: "The latest Shopify catalog sync needs attention." })).toBeVisible({ timeout: 15000 });
  const catalogStep = shopifyZone.locator(".pipeline-step").filter({ hasText: "Catalog + inventory" });
  await expect(catalogStep).toContainText("Partial");
  await expect(catalogStep).toContainText("31 records written · completed with warnings");
  await expect(shopifyZone.locator(".pipeline-card-head")).toContainText("Partial");
  await expect(shopifyZone.locator(".pipeline-card-head")).not.toContainText("Ready");
  await expect(shopifyZone.getByText("One inventory page failed.", { exact: true })).toBeVisible();
});

test("integration providers are visibly separated and topbar controls keep contrast in both themes", async ({ page }, testInfo) => {
  await installApiMock(page, baseOverrides());
  await page.goto("/app/integrations");

  const providerStack = page.locator(".integration-provider-stack");
  await expect(providerStack.locator(".integration-provider-zone-shopify")).toBeVisible();
  await expect(providerStack.locator(".integration-provider-zone-pixel")).toBeVisible();
  await expect(providerStack.locator(".integration-provider-zone-meta")).toBeVisible();
  const pipeline = page.locator(".pipeline-steps");
  await expect(pipeline.locator(".pipeline-step")).toHaveCount(4);
  await page.locator(".integration-provider-zone-shopify").screenshot({ path: testInfo.outputPath("shopify-card-light.png") });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("integrations-light.png"), fullPage: true });

  const themeButton = page.getByRole("button", { name: /switch to dark mode/i });
  const topbarSync = page.locator(".app-topbar .stride-v2-sync-button");
  const mobile = testInfo.project.name.includes("mobile");
  await expect(themeButton).toBeVisible();
  await expect(topbarSync).toBeVisible();
  if (mobile) await expect(topbarSync.locator("span")).toBeHidden();

  const readableControls = mobile ? [themeButton] : [themeButton, topbarSync];
  for (const locator of readableControls) {
    const visual = await locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return { color: style.color, opacity: Number(style.opacity), visibility: style.visibility };
    });
    expect(visual.color).not.toBe("rgba(0, 0, 0, 0)");
    expect(visual.opacity).toBeGreaterThan(0.5);
    expect(visual.visibility).toBe("visible");
  }

  await themeButton.click();
  const lightModeButton = page.getByRole("button", { name: /switch to light mode/i });
  await expect(lightModeButton).toBeVisible();
  await page.locator(".integration-provider-zone-shopify").screenshot({ path: testInfo.outputPath("shopify-card-dark.png") });
  await page.screenshot({ path: testInfo.outputPath("integrations-dark.png"), fullPage: true });

  const darkReadableControls = mobile ? [lightModeButton] : [lightModeButton, topbarSync];
  for (const locator of darkReadableControls) {
    const visual = await locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return { color: style.color, opacity: Number(style.opacity), visibility: style.visibility };
    });
    expect(visual.color).not.toBe("rgba(0, 0, 0, 0)");
    expect(visual.opacity).toBeGreaterThan(0.5);
    expect(visual.visibility).toBe("visible");
  }
});


test("browser pairing onboarding opens the merchant's theme editor with the current app client ID", async ({ page }) => {
  await installApiMock(page, baseOverrides());
  await page.goto("/app/integrations");
  const editor = page.getByRole("link", { name: "Open Shopify theme editor" });
  await expect(editor).toBeVisible();
  const url = new URL((await editor.getAttribute("href"))!);
  expect(url.hostname).toBe(testStore.myshopifyDomain);
  expect(url.pathname).toBe("/admin/themes/current/editor");
  expect(url.searchParams.get("activateAppId")).toBe(`${process.env.NEXT_PUBLIC_SHOPIFY_API_KEY}/browser-signals`);
  await expect(editor).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByText(/enable Metrico browser signals under App embeds, then click Save/)).toBeVisible();
});
