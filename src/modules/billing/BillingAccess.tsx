"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { getBillingState, type BillingState } from "./billing.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";

const Access = createContext<{ billing: BillingState | null; loading: boolean; error: string | null }>({ billing: null, loading: true, error: null });
export function BillingAccessProvider({ children }: { children: ReactNode }) {
  const { store } = useSession();
  const pathname = usePathname();
  const state = useApiResource(store ? `plan-access:${store.id}` : null, () => getBillingState(store!.id, { fresh: true }));
  const reload = state.reload;
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    void reload();
  }, [pathname, reload]);
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void reload(); };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [reload]);
  return <Access.Provider value={{ billing: state.data, loading: state.loading, error: state.error }}>{children}</Access.Provider>;
}
export type Entitlement = "productAds" | "crossChannelIntelligence" | "readOnlyMcp";
/** Whether this plan includes a feature: true or false once the plan is known, null while it is not (loading, or the read failed: the server still decides). */
export function entitlementOf(state: { billing: BillingState | null; loading: boolean; error: string | null }, feature: Entitlement): boolean | null {
  if (state.loading || state.error || !state.billing) return null;
  if (!state.billing.accessActive) return false;
  return Boolean(state.billing.entitlements[feature]);
}
export function useBillingAccess() {
  const state = useContext(Access);
  return {
    ...state,
    advertising: entitlementOf(state, "productAds") === true,
    crossChannel: entitlementOf(state, "crossChannelIntelligence") === true,
    ai: entitlementOf(state, "readOnlyMcp") === true,
    /** Ad-level reads (ads, creatives, ad exposure, Product × Ads) are Pro. Null while the plan is not known. */
    entitled: (feature: Entitlement) => entitlementOf(state, feature),
  };
}
/** Pages that need an entitlement the plan may not have. Campaign-level ads, Home and the Advisor are on every plan, so /app/ads itself is open: the ad-level parts inside it check for themselves. */
const ROUTE_FEATURE: { test: (pathname: string) => boolean; feature: Entitlement; what: string }[] = [
  { test: (p) => /^\/app\/(mappings|product-ads)(\/|$)/.test(p), feature: "productAds", what: "Product × Ads and ad-level reads" },
  { test: (p) => p.startsWith("/app/intelligence/advertising"), feature: "crossChannelIntelligence", what: "Cross-channel findings" },
  { test: (p) => p.startsWith("/app/developer/mcp"), feature: "readOnlyMcp", what: "AI assistant access" },
];
export function PlanRouteGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const access = useBillingAccess();
  const route = ROUTE_FEATURE.find((r) => r.test(pathname));
  if (!route) return children;
  if (access.error) return <StatePanel tone="error" title="Plan access could not be checked." description={access.error} action={<Link className="primary-button" href="/app/billing">Review billing options</Link>} />;
  if (!access.billing || access.loading) return <StatePanel title="Checking your plan…" />;
  if (access.entitled(route.feature) !== true) {
    const pro = route.feature !== "readOnlyMcp";
    return <StatePanel eyebrow={pro ? "PRO" : "PLAN"} title={pro ? `${route.what} are included in Pro.` : "Your plan does not include AI assistant access."} description={pro ? "Essentials includes your money statement, stock, campaign-level ad decisions, storefront tracking and visitor journeys. Upgrade in Shopify to open this." : "Your subscription is not active. Choose a plan in Shopify to continue."} action={<Link className="primary-button" href="/app/billing">Manage plan in Shopify</Link>} />;
  }
  return children;
}
