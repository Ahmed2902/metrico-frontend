import { expect, test } from "@playwright/test";
import { resolveGoogleAdsChannelGuard } from "@/modules/integrations/useGoogleAdsChannelBlock";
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

test("new paid-channel OAuth guard fails closed until billing entitlement is known", () => {
  const pending = resolveGoogleAdsChannelGuard({
    providerLabel: "Meta",
    providerConnected: false,
    billingHasData: false,
    maxAdChannels: undefined,
    billingHasError: false,
    googleHasData: true,
    googleStatus: "ACTIVE",
    googleHasError: false,
  });

  expect(pending.checking).toBe(true);
  expect(pending.statusUnavailable).toBe(false);
  expect(pending.blockedReason).toBeNull();

  const unavailable = resolveGoogleAdsChannelGuard({
    providerLabel: "Meta",
    providerConnected: false,
    billingHasData: false,
    maxAdChannels: undefined,
    billingHasError: true,
    googleHasData: true,
    googleStatus: "ACTIVE",
    googleHasError: false,
  });

  expect(unavailable.checking).toBe(true);
  expect(unavailable.statusUnavailable).toBe(true);
  expect(unavailable.blockedReason).toBeNull();

  const essentialsWithGoogle = resolveGoogleAdsChannelGuard({
    providerLabel: "Meta",
    providerConnected: false,
    billingHasData: true,
    maxAdChannels: 1,
    billingHasError: false,
    googleHasData: true,
    googleStatus: "ACTIVE",
    googleHasError: false,
  });

  expect(essentialsWithGoogle.checking).toBe(false);
  expect(essentialsWithGoogle.statusUnavailable).toBe(false);
  expect(essentialsWithGoogle.blockedReason).toContain("Google Ads is already connected");
});