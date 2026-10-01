import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testBillingState } from "./helpers/mock-api";

test("negative and offline statuses never inherit positive substring tones", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/shopify/locations": {
      json: [{
        id: "location_offline",
        shopifyLocationId: "gid://shopify/Location/offline",
        name: "Archive Warehouse",
        isActive: false,
        fulfillsOnlineOrders: false,
        shipsInventory: false,
        hasActiveInventory: false,
        deactivatedAt: "2026-09-01T00:00:00.000Z",
        addressJson: { city: "Cairo", country: "Egypt" },
        shopifyUpdatedAt: "2026-09-20T00:00:00.000Z",
        availableInventory: 0,
        incomingInventory: 0,
        onHandInventory: 0,
        inventoryLevelCount: 0,
      }],
    },
  });

  await page.goto("/app/locations");
  const inactive = page.locator('.status-badge[data-status="INACTIVE"]');
  await expect(inactive).toBeVisible();
  await expect(inactive).toHaveAttribute("data-tone", "neutral");

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: {
        integrations: {
          shopify: null,
          meta: null,
          tiktok: null,
        },
      },
    },
    "GET /v1/stores/store_test_1/billing": { json: testBillingState },
  });

  await page.goto("/app/settings");
  const disconnected = page.locator('.status-badge[data-status="NOT CONNECTED"]');
  await expect(disconnected.first()).toBeVisible();
  await expect(disconnected.first()).toHaveAttribute("data-tone", "neutral");
});
