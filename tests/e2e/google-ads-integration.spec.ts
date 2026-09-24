import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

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
          {
            customerId: "9999999999",
            loginCustomerId: null,
            descriptiveName: "Agency MCC",
            status: "ENABLED",
            currencyCode: "USD",
            timeZone: "America/New_York",
            manager: true,
            testAccount: false,
            level: 0,
            parentCustomerId: null,
          },
          {
            customerId: "1111111111",
            loginCustomerId: "9999999999",
            descriptiveName: "Main Store Ads",
            status: "ENABLED",
            currencyCode: "USD",
            timeZone: "America/New_York",
            manager: false,
            testAccount: false,
            level: 1,
            parentCustomerId: "9999999999",
          },
          {
            customerId: "2222222222",
            loginCustomerId: "9999999999",
            descriptiveName: "Growth Ads",
            status: "ENABLED",
            currencyCode: "USD",
            timeZone: "America/New_York",
            manager: false,
            testAccount: false,
            level: 1,
            parentCustomerId: "9999999999",
          },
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
      currentStatus = activeStatus({
        selectedCustomerIds: ["1111111111", "2222222222"],
        lastSyncStatus: "PARTIAL",
        lastSyncError: "GOOGLE_ADS_PARTIAL_SYNC",
      });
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

  await page.getByRole("button", { name: "Choose accounts" }).click();
  const manager = page.getByRole("checkbox", { name: "Manager account: Agency MCC" });
  await expect(manager).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Select account: Main Store Ads" })).toBeChecked();

  await page.getByRole("checkbox", { name: "Select account: Growth Ads" }).check();
  await page.getByRole("button", { name: "Save Google Ads selection" }).click();
  await expect.poll(() => configureBody).toEqual({ customerIds: ["1111111111", "2222222222"] });

  await page.getByRole("button", { name: "Sync recent 35 days" }).click();
  await expect.poll(() => syncBody).toEqual({ mode: "INCREMENTAL" });
  await expect(page.getByText("Google Ads sync finished with warnings.", { exact: false })).toBeVisible();
  await expect(page.getByText("Google Ads sync completed partially.", { exact: true })).toBeVisible();
  await expect(page.getByText("5", { exact: true }).last()).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Disconnect", exact: true }).last().click();
  await expect(page.getByText("Google Ads disconnected.", { exact: false })).toBeVisible();
});
