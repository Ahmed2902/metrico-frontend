import { expect, test } from "@playwright/test";
import { resolveGoogleAdsChannelGuard } from "@/modules/integrations/useGoogleAdsChannelBlock";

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