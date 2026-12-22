import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore, testUser } from "./helpers/mock-api";
import { startLive } from "./helpers/live";

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

const storePath = "/v1/stores/store_test_1/integrations/google-ads";

function activeStatus(overrides: Record<string, unknown> = {}) {
  return {
    id: "google_connection_1",
    status: "ACTIVE",
    selectedCustomerIds: ["1111111111"],
    scopes: ["https://www.googleapis.com/auth/adwords"],
    apiVersion: "v25",
    lastSyncedAt: "2026-09-22T10:00:00.000Z",
    lastSyncStatus: "SUCCEEDED",
    lastSyncError: null,
    ...overrides,
  };
}

test("Google Ads callback recovery lands on Integrations and keeps provider state", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: { json: activeStatus() },
  });

  await page.goto("/settings/integrations?provider=GOOGLE_ADS&status=connected&storeId=store_test_1");

  await expect(page).toHaveURL(/\/app\/integrations\?provider=GOOGLE_ADS&status=connected&storeId=store_test_1/);
  await expect(page.getByText("Google Ads connected", { exact: true })).toBeVisible();
  await expect(page.getByText("Authorization complete.", { exact: true }).last()).toBeVisible();
});

test("Google Ads customer selection excludes managers and partial sync stays an attention state", async ({ page }) => {
  let currentStatus = activeStatus();
  let configureBody: unknown = null;
  let syncBody: unknown = null;
  let disconnected = false;

  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: () => ({ json: disconnected ? { ...activeStatus(), status: "DISCONNECTED", selectedCustomerIds: [] } : currentStatus }),
    [`GET ${storePath}/customers`]: {
      json: {
        customers: [
          { customerId: "9999999999", loginCustomerId: null, descriptiveName: "Agency MCC", status: "ENABLED", currencyCode: "USD", timeZone: "America/New_York", manager: true, testAccount: false, level: 0, parentCustomerId: null },
          { customerId: "1111111111", loginCustomerId: "9999999999", descriptiveName: "Main Store Ads", status: "ENABLED", currencyCode: "USD", timeZone: "America/New_York", manager: false, testAccount: false, level: 1, parentCustomerId: "9999999999" },
          { customerId: "2222222222", loginCustomerId: "9999999999", descriptiveName: "Growth Ads", status: "ENABLED", currencyCode: "USD", timeZone: "America/New_York", manager: false, testAccount: false, level: 1, parentCustomerId: "9999999999" },
        ],
        permissions: {},
      },
    },
    [`POST ${storePath}/configure`]: async (request) => {
      configureBody = request.postDataJSON();
      currentStatus = activeStatus({ selectedCustomerIds: ["1111111111", "2222222222"] });
      return { json: currentStatus };
    },
    [`POST ${storePath}/sync`]: async (request) => {
      syncBody = request.postDataJSON();
      currentStatus = activeStatus({ selectedCustomerIds: ["1111111111", "2222222222"], lastSyncStatus: "PARTIAL", lastSyncError: "GOOGLE_ADS_PARTIAL_SYNC" });
      return {
        json: {
          recordsRead: 120,
          recordsWritten: 110,
          partial: true,
          failures: [{ customerId: "2222222222", code: "GOOGLE_ADS_PARTIAL_SYNC", message: "One reporting window failed." }],
          mappings: { productMappings: 5, collectionMappings: 2, unmappedAds: 4 },
        },
      };
    },
    [`POST ${storePath}/disconnect`]: () => {
      disconnected = true;
      return { json: { ...activeStatus(), status: "DISCONNECTED", selectedCustomerIds: [] } };
    },
  });

  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Google Ads", exact: true }).last()).toBeVisible();
  // With accounts saved the choosing step is done and closed: open it to change them.
  const googleAds = page.getByRole("region", { name: "Google Ads", exact: true });
  await googleAds.getByText("Choose the accounts to include").click();
  await page.getByRole("button", { name: "Choose accounts" }).click();
  const manager = page.getByRole("checkbox", { name: "Manager account: Agency MCC" });
  await expect(manager).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Select account: Main Store Ads" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Select account: Growth Ads" }).check();
  await page.getByRole("button", { name: "Save Google Ads selection" }).click();
  await expect.poll(() => configureBody).toEqual({ customerIds: ["1111111111", "2222222222"] });
  await googleAds.getByText("Bring in your data").click();
  await page.getByRole("button", { name: "Historical 365-day sync" }).click();
  await expect.poll(() => syncBody).toEqual({ mode: "HISTORICAL" });
  await expect(page.getByText("Google Ads sync finished with warnings.", { exact: false })).toBeVisible();
  await expect(page.getByText("Google Ads sync completed partially.", { exact: true })).toBeVisible();
  await expect(page.getByText("5", { exact: true }).last()).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await googleAds.getByText("Connect your Google Ads account").click();
  await googleAds.getByRole("button", { name: /^Disconnect/ }).click();
  await expect(page.getByText("Google Ads disconnected.", { exact: false })).toBeVisible({ timeout: 10000 });
});

test("Google Ads discovery resets when Shopify establishes a different store on a new document", async ({ page }) => {
  const storeB = { ...testStore, id: "store_test_2", name: "Second Store", myshopifyDomain: "second-store.myshopify.com" };
  let current = testStore;
  await installSignedInApiMock(page, {
    "POST /v1/integrations/shopify/session/bootstrap": () => ({ json: { store: { id: current.id, shop: current.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: '123', role: 'OWNER' } } }),
    "GET /v1/stores": { json: { stores: [testStore, storeB] } },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": { json: activeStatus({ selectedCustomerIds: [] }) },
    "GET /v1/stores/store_test_2/integrations/google-ads/status": { json: activeStatus({ id: "google_connection_2", selectedCustomerIds: [] }) },
    "GET /v1/stores/store_test_1/integrations/google-ads/customers": { json: { customers: [{ customerId: "1111111111", descriptiveName: "Store A Customer", status: "ENABLED", currencyCode: "USD", timeZone: "UTC", manager: false, testAccount: false, level: 0 }], permissions: {} } },
    "GET /v1/stores/store_test_2/integrations/google-ads/customers": { json: { customers: [{ customerId: "2222222222", descriptiveName: "Store B Customer", status: "ENABLED", currencyCode: "USD", timeZone: "UTC", manager: false, testAccount: false, level: 0 }], permissions: {} } },
  });
  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Choose accounts" }).click();
  await expect(page.getByRole('checkbox', { name: 'Select account: Store A Customer' })).toBeVisible();
  await expect(page.getByLabel("Selected store")).toHaveCount(0);
  current = storeB;
  await page.reload();
  await page.getByRole("button", { name: "Choose accounts" }).click();
  await expect(page.getByRole('checkbox', { name: 'Select account: Store B Customer' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Select account: Store A Customer' })).toHaveCount(0);
});

test("Google Ads keeps its name before and after connection", async ({ page }) => {
  let status: Record<string, unknown> = { ...activeStatus(), status: "DISCONNECTED", selectedCustomerIds: [] };
  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: () => ({ json: status }),
  });

  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Google Ads", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Connect Google Ads" })).toBeVisible();

  status = activeStatus();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Google Ads", exact: true })).toHaveCount(1);
  await page.getByText("Choose the accounts to include").click();
  await expect(page.getByRole("button", { name: "Choose accounts" })).toBeVisible();
});

test("Google Ads authorization cancelled or failed shows a clear error and offers to retry", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: { json: { ...activeStatus(), status: "DISCONNECTED", selectedCustomerIds: [] } },
  });

  await page.goto("/app/integrations?provider=GOOGLE_ADS&status=error&code=GOOGLE_ADS_OAUTH_DENIED&storeId=store_test_1");
  await expect(page.getByText("Google Ads was not connected.", { exact: true })).toBeVisible();
  await expect(page.getByText("Google Ads authorization was cancelled or denied.", { exact: false })).toBeVisible();
  await expect(page.getByText("Google Ads connected", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect Google Ads" })).toBeVisible();

  await page.goto("/app/integrations?provider=GOOGLE_ADS&status=error&code=GOOGLE_ADS_SOMETHING_NEW&storeId=store_test_1");
  await expect(page.getByText("Google Ads could not be connected. Try again", { exact: false })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("GOOGLE_ADS_");
});

test("Google Ads reauthorization is offered when access must be renewed", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: { json: activeStatus({ status: "REAUTH_REQUIRED" }) },
  });

  await page.goto("/app/integrations");
  await expect(page.getByText("Google Ads needs reauthorization.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reauthorize Google Ads" })).toBeVisible();
});

test("Google-reported conversions are never presented as Shopify orders or revenue", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${storePath}/status`]: { json: activeStatus() },
  });

  await page.goto("/app/integrations");
  await expect(page.getByText("Ad spend, conversions and attribution as Google reports them. Not Shopify orders or revenue.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Metrico never shows them as Shopify orders or revenue/)).toBeVisible();
  await expect(page.getByText(/does not invent ad rows/)).toBeVisible();
});
