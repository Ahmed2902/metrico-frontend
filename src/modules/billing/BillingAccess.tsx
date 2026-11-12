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
export function useBillingAccess() {
  const state = useContext(Access);
  return { ...state, advertising: Boolean(!state.loading && !state.error && state.billing?.accessActive && state.billing.entitlements.productAds), ai: Boolean(!state.loading && !state.error && state.billing?.accessActive && state.billing.entitlements.readOnlyMcp) };
}
export function PlanRouteGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { billing, loading, error, advertising, ai } = useBillingAccess();
  const paidRoute = /^\/app\/(ads|mappings|product-ads)(\/|$)/.test(pathname) || pathname.startsWith("/app/intelligence/advertising");
  const aiRoute = pathname.startsWith("/app/developer/mcp");
  if (!paidRoute && !aiRoute) return children;
  if (error) return <StatePanel tone="error" title="Plan access could not be checked." description={error} action={<Link className="primary-button" href="/app/billing">Review billing options</Link>} />;
  if (!billing || loading) return <StatePanel title="Checking your plan…" />;
  if ((paidRoute && !advertising) || (aiRoute && !ai)) return <StatePanel eyebrow="PRO" title={aiRoute ? "AI assistants are included in Pro." : "Campaign and ad analytics are included in Pro."} description="Essentials includes Shopify reporting, storefront tracking, and TikTok Purchase tracking. Upgrade in Shopify to access Pro features." action={<Link className="primary-button" href="/app/settings">Manage plan in Shopify</Link>} />;
  return children;
}
