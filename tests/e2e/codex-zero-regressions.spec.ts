import { expect, test } from "@playwright/test";
import { startLive } from "./helpers/live";
import { installSignedInApiMock, testBillingState } from "./helpers/mock-api";

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

test("Google Ads connect remains disabled until another-channel entitlement resolves", async ({ page }) => {
  let releaseBilling!: () => void;
  const billingGate = new Promise<void>((resolve) => { releaseBilling = resolve; });
  const essentials = {
    ...testBillingState,
    effectivePlan: "ESSENTIALS",
    entitlements: { ...testBillingState.entitlements, maxAdChannels: 1 },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/google-ads/status": {
      json: { id: "google_connection_1", status: "DISCONNECTED", selectedCustomerIds: [], scopes: [], apiVersion: "v25", lastSyncedAt: null, lastSyncStatus: null, lastSyncError: null },
    },
    "GET /v1/stores/store_test_1/billing": async () => {
      await billingGate;
      return { json: essentials };
    },
  });

  await page.goto("/app/integrations");
  const checking = page.getByRole("button", { name: "Checking plan…", exact: true });
  await expect(checking).toBeVisible();
  await expect(checking).toBeDisabled();

  releaseBilling();
  const blocked = page.getByRole("button", { name: "Pro required for another channel", exact: true }).last();
  await expect(blocked).toBeVisible();
  await expect(blocked).toBeDisabled();
});

