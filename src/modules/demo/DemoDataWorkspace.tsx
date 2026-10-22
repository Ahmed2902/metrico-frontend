"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { api, clearApiClientReadState } from "@/shared/lib/api";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { dataMode, saveDataMode, subscribeDataMode, type DataMode } from "./demo-mode";
import { DemoDataContext } from "./DemoDataContext";
import "./demo-data.css";

type Availability = { available: boolean; hasLiveCampaigns: boolean; productCount: number; reason: string | null };

export function DemoDataWorkspace({ children }: { children: ReactNode }) {
  const { store } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const mode = useSyncExternalStore(subscribeDataMode, () => dataMode(store?.id), () => "live" as const);
  const operational = /^\/app\/(?:integrations|billing|testing|developer|activity|mappings|ads\/mappings|settings(?!\/data-quality))/.test(pathname);
  const availability = useApiResource(store ? `demo-availability:${store.id}` : null, () => api<Availability>(`/v1/stores/${store!.id}/demo`));
  function changeMode(next: DataMode) {
    if (!store || mode === next) return;
    clearApiClientReadState();
    saveDataMode(store.id, next);
    // Account/entity identities are dataset-specific. Return to the corresponding list and clear
    // only identity filters; retain the merchant's reporting period.
    const query = new URLSearchParams(params.toString());
    for (const name of ["accountId", "canonicalAccountId", "currency", "page", "productId", "variantId"]) query.delete(name);
    if (next === "demo") query.set("provider", "TIKTOK");
    else query.delete("provider");
    let target = pathname.replace(/(\/app\/ads\/(?:campaigns|groups|ad-sets|ads|creatives))\/[^/]+$/, "$1");
    // Product IDs are preserved, so product detail links work in both modes.
    if (/^\/app\/(?:orders|collections)\/[^/]+$/.test(target)) target = target.startsWith("/app/orders/") ? "/app/orders" : "/app/collections";
    router.replace(`${target}${query.size ? `?${query}` : ""}`, { scroll: false });
  }
  const scope = `${store?.id ?? "none"}:${mode}`;
  return (
    <>
      {store ? <section className="demo-data-toolbar" aria-label="Analytics data mode">
        <div className="demo-data-description">
          <div className="demo-data-heading"><strong>{mode === "demo" ? "Demo workspace" : "Your store data"}</strong>{mode === "demo" ? <StatusBadge status="DEMO" tone="info" /> : null}</div>
          <p>{mode === "demo" ? operational ? "Demo is selected. Switch to Live Data to open account settings and editing tools." : "Simulated TikTok performance, sales and inventory · real product IDs · read-only." : "Explore campaign intelligence with your store’s products."}</p>
        </div>
        <div className="currency-switcher" role="group" aria-label="Data source">
          <button type="button" className={mode === "live" ? "active" : ""} aria-pressed={mode === "live"} onClick={() => changeMode("live")}>Live Data</button>
          <button type="button" className={mode === "demo" ? "active" : ""} aria-pressed={mode === "demo"} disabled={mode !== "demo" && (!availability.data?.available || operational)} title={operational ? "Open an analytics or marketing page to explore demo data." : availability.data?.reason ?? undefined} onClick={() => changeMode("demo")}>Demo Data</button>
        </div>
      </section> : null}
      {store && mode === "live" && !operational && availability.data?.available && !availability.data.hasLiveCampaigns ? <div className="demo-empty-invite" role="status"><div><strong>No campaigns yet? Explore demo data.</strong><p>See TikTok campaigns and recommendations linked to {availability.data.productCount} of your Shopify products.</p></div><button type="button" className="secondary-button" onClick={() => changeMode("demo")}>Explore demo data</button></div> : null}
      {store && mode === "live" && !operational && availability.data && !availability.data.available ? <p className="demo-catalog-notice">Demo Data: {availability.data.reason}</p> : null}
      {mode === "demo" && !operational ? <p className="demo-catalog-notice" role="status">Demo · A small sample of TikTok campaigns, orders and inventory linked to your products. All values are simulated and read-only. History covers 60 days; use up to 30 days for complete comparisons. No ads or events are sent.</p> : null}
      <DemoDataContext.Provider value={{ mode, scope }}><div key={scope} data-data-mode={mode}>{mode === "demo" && operational ? <div className="demo-empty-invite"><div><strong>This page uses live account settings.</strong><p>Switch to Live Data to open connections, billing or editing tools.</p></div><button className="secondary-button" type="button" onClick={() => changeMode("live")}>Switch to Live Data</button></div> : children}</div></DemoDataContext.Provider>
    </>
  );
}
