"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { api, clearApiClientReadState } from "@/shared/lib/api";
import {
  dataMode,
  saveDataMode,
  subscribeDataMode,
  type DataMode,
} from "./demo-mode";
import { DemoDataContext } from "./DemoDataContext";
import "./demo-data.css";

type Availability = {
  available: boolean;
  hasLiveCampaigns: boolean;
  productCount: number;
  reason: string | null;
};

export function DemoDataWorkspace({ children }: { children: ReactNode }) {
  const { store } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const mode = useSyncExternalStore(
    subscribeDataMode,
    () => dataMode(store?.id),
    () => "live" as const,
  );
  const operational =
    /^\/app\/(?:integrations|billing|testing|developer|activity|mappings|ads\/mappings|settings(?!\/data-quality))/.test(
      pathname,
    );
  const availability = useApiResource(
    store ? `demo-availability:${store.id}` : null,
    () => api<Availability>(`/v1/stores/${store!.id}/demo`),
  );
  function changeMode(next: DataMode) {
    if (!store || mode === next) return;
    clearApiClientReadState();
    saveDataMode(store.id, next);
    // Account/entity identities are dataset-specific. Return to the corresponding list and clear
    // only identity filters; retain the merchant's reporting period.
    const query = new URLSearchParams(params.toString());
    for (const name of [
      "accountId",
      "canonicalAccountId",
      "currency",
      "page",
      "productId",
      "variantId",
      "locationId",
      "campaignId",
      "groupId",
      "ad",
    ])
      query.delete(name);
    if (next === "demo") query.set("provider", "TIKTOK");
    else query.delete("provider");
    let target = pathname.replace(
      /(\/app\/ads\/(?:campaigns|groups|ad-sets|ads|creatives))\/[^/]+$/,
      "$1",
    );
    // Product IDs are preserved, so product detail links work in both modes.
    if (/^\/app\/(?:orders|collections)\/[^/]+$/.test(target))
      target = target.startsWith("/app/orders/")
        ? "/app/orders"
        : "/app/collections";
    if (/^\/app\/tracking\/classic\/sessions\/[^/]+$/.test(target))
      target = "/app/tracking/classic/sessions";
    if (/^\/app\/behavior\/(?:sessions|journeys)\/[^/]+$/.test(target))
      target = "/app/behavior/sessions";
    router.replace(`${target}${query.size ? `?${query}` : ""}`, {
      scroll: false,
    });
  }
  const scope = `${store?.id ?? "none"}:${mode}`;
  return (
    <>
      {store && (mode === "demo" || params.get("demo") === "1") ? (
        <section
          className="demo-data-toolbar compact-data-mode"
          aria-label="Analytics data mode"
        >
          <span>
            {mode === "demo"
              ? "Demo · Simulated, read-only · 60 days of history"
              : "Live store data"}
          </span>
          <div role="group" aria-label="Data source">
            <button
              type="button"
              className={mode === "live" ? "active" : ""}
              aria-pressed={mode === "live"}
              onClick={() => changeMode("live")}
            >
              Live Data
            </button>
            <button
              type="button"
              className={mode === "demo" ? "active" : ""}
              aria-pressed={mode === "demo"}
              disabled={
                mode !== "demo" &&
                (!availability.data?.available || operational)
              }
              onClick={() => changeMode("demo")}
            >
              Demo Data
            </button>
          </div>
        </section>
      ) : null}
      <DemoDataContext.Provider value={{ mode, scope }}>
        <div key={scope} data-data-mode={mode}>
          {mode === "demo" && operational ? (
            <div className="demo-empty-invite">
              <div>
                <strong>This page uses live account settings.</strong>
                <p>
                  Switch to Live Data to open connections, billing or editing
                  tools.
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => changeMode("live")}
              >
                Switch to Live Data
              </button>
            </div>
          ) : (
            children
          )}
        </div>
      </DemoDataContext.Provider>
    </>
  );
}

