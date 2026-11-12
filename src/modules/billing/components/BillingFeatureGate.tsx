"use client";
import { STRIDE_PRICING } from "@/shared/config/pricing";

import Link from "next/link";
import type { ReactNode } from "react";
import { getBillingState, type BillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { useApiResource } from "@/shared/hooks/useApiResource";

export type BillingFeature = "VISITOR_JOURNEYS" | "ADVANCED_ATTRIBUTION";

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
  if (billing.error) {
    return <StatePanel tone="error" eyebrow="PLAN ACCESS" title="Metrico could not verify plan access." description={billing.error} action={<div className="flex flex-wrap gap-3"><button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry</button><Link className="primary-button" href="/app/billing">Review billing options</Link></div>} />;
  }
  if (billing.loading || !billing.data) {
    return <StatePanel eyebrow="PLAN ACCESS" title="Checking your Metrico plan…" />;
  }

  if (!billing.data.accessActive) {
    return <StatePanel tone="error" eyebrow="TRIAL ENDED" title="Choose a plan to continue." action={<Link className="secondary-button" href="/app/billing">Manage plan in Shopify</Link>} description={`Your Metrico trial or subscription is no longer active. Essentials is ${STRIDE_PRICING.essentials}/month and Pro is ${STRIDE_PRICING.pro}/month.`} />;
  }

  if (!featureAllowed(billing.data, feature)) {
    const title = feature === "VISITOR_JOURNEYS"
      ? "Multi-session Visitor Journeys are a Pro feature."
      : "Attribution Paths and Pixel-assisted mapping evidence are Pro features.";
    const description = feature === "VISITOR_JOURNEYS"
      ? "Essentials includes the Session Explorer and individual session detail. Pro connects those sessions into a pseudonymous visitor journey across visits."
      : "Essentials includes source-level and exact-ad attribution where available. Pro adds aggregate paths and Pixel-assisted Product × Ads mapping evidence.";
    return <StatePanel eyebrow="PRO" title={title} action={<Link className="secondary-button" href="/app/billing">Manage plan in Shopify</Link>} description={`${description} Upgrade to Pro for ${STRIDE_PRICING.pro}/month.`} />;
  }

  return children;
}

export function featureAllowed(billing: BillingState, feature: BillingFeature) {
  return feature === "VISITOR_JOURNEYS"
    ? billing.entitlements.visitorJourneys
    : billing.entitlements.advancedAttribution;
}
