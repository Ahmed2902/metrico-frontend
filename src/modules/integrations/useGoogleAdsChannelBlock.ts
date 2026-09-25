"use client";

import { getGoogleAdsStatus } from "@/modules/advertising/advertising.api";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";

function countsAsConnected(status: string | null | undefined) {
  return status === "ACTIVE" || status === "REAUTH_REQUIRED";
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
  const google = useApiResource(
    storeId ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
  );

  // Connecting an additional provider must fail closed until the entitlement is known. Once the
  // plan is known to allow only one channel, Google status is also required before Meta/TikTok can
  // start OAuth. Reauthorizing an already-connected provider does not consume another channel.
  const needsNewChannelDecision = !providerConnected;
  const billingUnavailable = Boolean(needsNewChannelDecision && billing.error && !billing.data);
  const billingPending = Boolean(needsNewChannelDecision && !billing.data);
  const oneChannelPlan = billing.data?.entitlements.maxAdChannels === 1;
  const needsGoogleDecision = Boolean(needsNewChannelDecision && oneChannelPlan);
  const googleUnavailable = Boolean(needsGoogleDecision && google.error && !google.data);
  const googlePending = Boolean(needsGoogleDecision && !google.data);
  const statusUnavailable = billingUnavailable || googleUnavailable;
  const checking = billingPending || googlePending;
  const blockedReason = needsGoogleDecision && countsAsConnected(google.data?.status)
    ? `Essentials includes one advertising channel and Google Ads is already connected. Upgrade to Pro to connect ${providerLabel}.`
    : null;

  return { blockedReason, checking, statusUnavailable };
}
