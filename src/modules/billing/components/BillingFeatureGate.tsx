"use client";

import type { ReactNode } from "react";
import { getBillingState, type BillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";

export type BillingFeature = "DEEP_JOURNEYS" | "ADVANCED_ATTRIBUTION";

export function BillingFeatureGate({
  feature,
  children,
}: {
  feature: BillingFeature;
  children: ReactNode;
}) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const billing = useApiResource(
    storeId ? `billing-gate:${storeId}:${feature}` : null,
    () => getBillingState(storeId!),
  );

  if (!store) return null;
  if (billing.loading || !billing.data) {
    if (billing.error) {
      return <StatePanel tone="error" eyebrow="PLAN ACCESS" title="Stride could not verify plan access." description={billing.error} action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry</button>} />;
    }
    return <StatePanel eyebrow="PLAN ACCESS" title="Checking your Stride plan…" />;
  }

  if (!billing.data.accessActive) {
    return <StatePanel tone="error" eyebrow="TRIAL ENDED" title="Choose a plan to continue." description="Your 14-day Pro trial has ended. Essentials is $49/month and Pro is $99/month." />;
  }

  if (!featureAllowed(billing.data, feature)) {
    const title = feature === "DEEP_JOURNEYS" ? "Session and visitor journey exploration is a Pro feature." : "Advanced attribution evidence is a Pro feature.";
    const description = feature === "DEEP_JOURNEYS"
      ? "Essentials includes Stride Pixel behavioral analytics and source-level attribution. Pro adds retained session details and cross-session visitor journeys."
      : "Essentials includes source-level attribution. Pro adds journey paths and Pixel-to-product mapping evidence for deeper cross-channel investigation.";
    return <StatePanel eyebrow="PRO" title={title} description={`${description} Upgrade to Pro for $99/month.`} />;
  }

  return children;
}

export function featureAllowed(billing: BillingState, feature: BillingFeature) {
  return feature === "DEEP_JOURNEYS"
    ? billing.entitlements.deepJourneys
    : billing.entitlements.advancedAttribution;
}
