import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testBillingState, testStore } from "./helpers/mock-api";

const disconnectedStore = {
  ...testStore,
  metaConnection: { status: "DISCONNECTED", lastSyncedAt: null },
  tiktokConnection: { status: "DISCONNECTED", lastSyncedAt: null },
};

const essentialsBilling = {
  ...testBillingState,
  selectedPlan: "ESSENTIALS" as const,
  effectivePlan: "ESSENTIALS" as const,
  entitlements: {
    ...testBillingState.entitlements,
    maxAdChannels: 1,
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

test("Essentials fails closed when Google channel status cannot be verified", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [disconnectedStore] } },
    "GET /v1/stores/store_test_1/billing": { json: essentialsBilling },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaDisconnected },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": {
      status: 503,
      json: { message: "Google Ads status unavailable", code: "GOOGLE_STATUS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/integrations");

  const metaCard = page.locator("section.meta-provider-card");
  await expect(metaCard.getByRole("heading", { name: "Meta Ads", exact: true })).toBeVisible();
  const connectButton = metaCard.getByRole("button", { name: "Checking channel access…" });
  await expect(connectButton).toBeVisible();
  await expect(connectButton).toBeDisabled();
  await expect(metaCard.getByRole("button", { name: "Connect Meta Ads" })).toHaveCount(0);
});

test("new paid-channel OAuth stays disabled while billing entitlement is still loading", async ({ page }) => {
  let releaseBilling = () => {};
  const billingGate = new Promise<void>((resolve) => {
    releaseBilling = resolve;
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [disconnectedStore] } },
    "GET /v1/stores/store_test_1/billing": async () => {
      await billingGate;
      return { json: essentialsBilling };
    },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaDisconnected },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": {
      json: { status: "ACTIVE", connected: true, configured: true, connection: null, customers: [] },
    },
  });

  await page.goto("/app/integrations");

  // While entitlement is unresolved, the page must not expose a usable Meta OAuth action.
  await expect(page.getByText("Reading trial and plan access…", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Meta Ads" })).toHaveCount(0);

  releaseBilling();

  // Once Essentials is known and Google is already active, Meta remains blocked rather than
  // transitioning through a transient connectable state.
  const metaCard = page.locator("section.meta-provider-card");
  await expect(metaCard.getByRole("heading", { name: "Meta Ads", exact: true })).toBeVisible();
  const blockedButton = metaCard.getByRole("button", { name: "Pro required for another channel" });
  await expect(blockedButton).toBeVisible();
  await expect(blockedButton).toBeDisabled();
  await expect(metaCard.getByRole("button", { name: "Connect Meta Ads" })).toHaveCount(0);
});