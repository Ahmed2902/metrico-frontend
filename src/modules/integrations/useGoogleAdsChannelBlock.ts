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
  const oneChannelPlan = billing.data?.entitlements.maxAdChannels === 1;
  const checking = Boolean(oneChannelPlan && !providerConnected && google.loading && !google.data);
  const blockedReason = oneChannelPlan && !providerConnected && countsAsConnected(google.data?.status)
    ? `Essentials includes one advertising channel and Google Ads is already connected. Upgrade to Pro to connect ${providerLabel}.`
    : null;

  return { blockedReason, checking };
}
