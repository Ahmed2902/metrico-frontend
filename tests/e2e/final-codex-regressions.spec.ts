import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const secondStore = {
  ...testStore,
  id: "store_test_2",
  name: "Second Metrico Store",
  myshopifyDomain: "second-stride-store.myshopify.com",
};

function googleStatus() {
  return {
    id: "google_connection_2",
    status: "ACTIVE",
    selectedCustomerIds: ["2222222222"],
    scopes: ["https://www.googleapis.com/auth/adwords"],
    apiVersion: "v25",
    lastSyncedAt: "2026-09-24T12:00:00.000Z",
    lastSyncStatus: "SUCCEEDED",
    lastSyncError: null,
  };
}

test("Google Ads callback query cannot override the authenticated Shopify store", async ({ page }) => {
  const googleStatusStoreIds: string[] = [];

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [testStore, secondStore] } },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": () => {
      googleStatusStoreIds.push("store_test_1");
      return { json: googleStatus() };
    },
    "GET /v1/stores/store_test_2/integrations/google-ads/status": () => {
      googleStatusStoreIds.push("store_test_2");
      return { json: googleStatus() };
    },
  });

  await page.goto("/app/integrations?provider=GOOGLE_ADS&status=connected&storeId=store_test_2");

  await expect(page.getByLabel("Selected store")).toHaveCount(0);
  await expect(page.locator(".app-sidebar")).toContainText(testStore.name);
  await expect(page.locator(".app-sidebar")).not.toContainText(secondStore.name);
  await expect(page.getByRole("heading", { name: "Google Ads (Beta)", exact: true }).last()).toBeVisible();
  await expect.poll(() => googleStatusStoreIds.length).toBeGreaterThan(0);
  expect(googleStatusStoreIds.every((storeId) => storeId === "store_test_1")).toBe(true);
});

test("Data Quality route activates the dedicated sidebar item instead of Settings", async ({ page }) => {
  await installSignedInApiMock(page);

  await page.goto("/app/settings/data-quality");

  const dataQualityLink = page.getByRole("link", { name: "Data quality", exact: true });
  const settingsLink = page.getByRole("link", { name: "Settings", exact: true });

  await expect(dataQualityLink).toHaveClass(/\bactive\b/);
  await expect(settingsLink).not.toHaveClass(/\bactive\b/);
});
