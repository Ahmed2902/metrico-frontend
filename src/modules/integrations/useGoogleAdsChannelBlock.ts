"use client";

import { getGoogleAdsStatus } from "@/modules/advertising/advertising.api";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";

function countsAsConnected(status: string | null | undefined) {
  return status === "ACTIVE" || status === "REAUTH_REQUIRED";
}

export type GoogleAdsChannelGuardInput = {
  providerLabel: "Meta" | "TikTok";
  providerConnected: boolean;
  billingHasData: boolean;
  maxAdChannels: number | null | undefined;
  billingHasError: boolean;
  googleHasData: boolean;
  googleStatus: string | null | undefined;
  googleHasError: boolean;
};

export function resolveGoogleAdsChannelGuard(input: GoogleAdsChannelGuardInput) {
  const needsNewChannelDecision = !input.providerConnected;
  const billingUnavailable = Boolean(
    needsNewChannelDecision && input.billingHasError && !input.billingHasData,
  );
  const billingPending = Boolean(needsNewChannelDecision && !input.billingHasData);
  const oneChannelPlan = input.maxAdChannels === 1;
  const needsGoogleDecision = Boolean(
    needsNewChannelDecision && input.billingHasData && oneChannelPlan,
  );
  const googleUnavailable = Boolean(
    needsGoogleDecision && input.googleHasError && !input.googleHasData,
  );
  const googlePending = Boolean(needsGoogleDecision && !input.googleHasData);
  const statusUnavailable = billingUnavailable || googleUnavailable;
  const checking = billingPending || googlePending;
  const blockedReason = needsGoogleDecision && countsAsConnected(input.googleStatus)
    ? `Essentials includes one advertising channel and Google Ads is already connected. Upgrade to Pro to connect ${input.providerLabel}.`
    : null;

  return { blockedReason, checking, statusUnavailable };
}

export function useGoogleAdsChannelBlock(
  providerLabel: "Meta" | "TikTok",
  providerConnected: boolean,
) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const billing = useApiResource(
    storeId ? `billing:${storeId}` : null,
    () => getBillingState(storeId!),
  );
  // Follow the connection flag, not the reporting flag: once a merchant can connect Google Ads,
  // the Essentials one-channel guard must see it or it would fail open.
  const google = useApiResource(
    storeId && launchFeatures.googleAdsConnection ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
  );

  // Connecting an additional provider must fail closed until the entitlement is known. Once the
  // plan is known to allow only one channel, Google status is also required before Meta/TikTok can
  // start OAuth. Reauthorizing an already-connected provider does not consume another channel.
  return resolveGoogleAdsChannelGuard({
    providerLabel,
    providerConnected,
    billingHasData: Boolean(billing.data),
    maxAdChannels: billing.data?.entitlements.maxAdChannels,
    billingHasError: Boolean(billing.error),
    googleHasData: !launchFeatures.googleAdsConnection || Boolean(google.data),
    googleStatus: launchFeatures.googleAdsConnection ? google.data?.status : "DISCONNECTED",
    googleHasError: Boolean(google.error),
  });
}