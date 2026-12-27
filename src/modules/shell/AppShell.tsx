"use client";

import { BillingAccessProvider, PlanRouteGate } from "@/modules/billing/BillingAccess";
import { BillingNotice } from "@/modules/billing/components/BillingNotice";
import { DemoScope } from "@/modules/demo-data/DemoScope";
import { DemoBanner } from "@/modules/demo-data/DataSourceMenu";
import { FirstSyncNotice } from "@/modules/sync/FirstSyncNotice";
import { DemoDataWorkspace } from "@/modules/demo/DemoDataWorkspace";
import { ProductMediaProvider } from "@/modules/products/ProductMediaProvider";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "@/modules/session/SessionProvider";
import { AppSidebar } from "./components/AppSidebar";
import { AppTopbar } from "./components/AppTopbar";
import { CommandPalette } from "./components/CommandPalette";
import { WorkspaceGate } from "./components/WorkspaceGate";
import { WorkspaceSectionNav } from "./components/WorkspaceSectionNav";
import { WorkspaceThemeProvider } from "./workspace-theme";
import { SharedFilterBar } from "@/shared/filters/SharedFilterBar";
import { areaShowsSharedFilters } from "./route-map";
import { SavedViewsMenu } from "@/modules/saved-views/SavedViewsMenu";
import "@/shared/design-system/tokens.css";
import "@/shared/design-system/design-system.css";
import "./shell-v3.css";
import "./look.css";

import { DisplayCurrency } from "./DisplayCurrency";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, store, error, reloadStores, clearError } = useSession();
  const pathname = usePathname();
  const [retryingStores, setRetryingStores] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((v) => !v); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const storeDiscoveryFailed = Boolean(user && error && !store);

  useEffect(() => {
    if (!navigationOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const sidebar = document.getElementById("stride-primary-navigation");
    const desktop = window.matchMedia("(min-width: 961px)");
    const onDesktop = () => { if (desktop.matches) setNavigationOpen(false); };
    desktop.addEventListener("change", onDesktop);
    const focusable = () => Array.from(sidebar?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]') ?? [])
      .filter((element) => element.getClientRects().length > 0 && element.tabIndex >= 0);
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setNavigationOpen(false);
      }
      if (event.key !== "Tab") return;
      const controls = focusable();
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !sidebar?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !sidebar?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onDesktop);
      requestAnimationFrame(() => {
        if (previousFocus?.isConnected && previousFocus.getClientRects().length) previousFocus.focus();
        else document.getElementById("workspace-content")?.focus();
      });
    };
  }, [navigationOpen]);

  async function retryStores() {
    if (retryingStores) return;
    setRetryingStores(true);
    try {
      await reloadStores();
      clearError();
    } catch {
      // SessionProvider keeps the merchant authenticated; the existing error notice remains visible.
    } finally {
      setRetryingStores(false);
    }
  }

  return (
    <WorkspaceThemeProvider>
      <WorkspaceGate>
        <BillingAccessProvider>
        <div className="stride-workspace stride-v2 app-shell">
          <a className="workspace-skip-link" href="#workspace-content" inert={navigationOpen || undefined}>Skip to workspace</a>
          <AppSidebar open={navigationOpen} onClose={() => setNavigationOpen(false)} onOpenSearch={() => setSearchOpen(true)} />
          <button
            className={`stride-v2-sidebar-backdrop${navigationOpen ? " open" : ""}`}
            type="button"
            onClick={() => setNavigationOpen(false)}
            aria-label="Close navigation"
            aria-hidden={!navigationOpen}
            tabIndex={navigationOpen ? 0 : -1}
          />
          <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
          <div className="app-workspace" inert={navigationOpen || undefined}>
            <AppTopbar navigationOpen={navigationOpen} onOpenNavigation={() => setNavigationOpen(true)} onOpenSearch={() => setSearchOpen(true)} />
            <main className="app-content" id="workspace-content" tabIndex={-1}>
              <WorkspaceSectionNav />
              {/* Notices come first, so the date control is always right above the page it belongs to. */}
              <BillingNotice />
              <DemoBanner />
              <FirstSyncNotice />
              {store && areaShowsSharedFilters(pathname) ? <SharedFilterBar /> : store ? <SavedViewsMenu standalone /> : null}
              {storeDiscoveryFailed ? (
                <div className="workspace-notice workspace-notice-warn" role="alert">
                  <div>
                    <span>Workspace discovery</span>
                    <strong>{error}</strong>
                  </div>
                  <button className="secondary-button" type="button" disabled={retryingStores} onClick={() => void retryStores()}>
                    {retryingStores ? "Retrying…" : "Retry stores"}
                  </button>
                </div>
              ) : !store ? (
                <div className="workspace-notice workspace-notice-gold">
                  <div>
                    <span>Workspace setup</span>
                    <strong>Connect your Shopify store to populate this workspace.</strong>
                  </div>
                  <Link className="primary-button" href="/app/integrations">Connect Shopify</Link>
                </div>
              ) : !shopifyActive ? (
                <div className="workspace-notice workspace-notice-warn">
                  <div>
                    <span>Shopify connection</span>
                    <strong>{store.shopifyConnection?.status === "REAUTH_REQUIRED" ? "Shopify needs to be re-authorized." : "Shopify is not connected yet."}</strong>
                  </div>
                  <Link className="secondary-button" href="/app/integrations">Open connections</Link>
                </div>
              ) : null}
              {/* A failed store-discovery read is unknown state, not a genuinely empty account.
                  Suppress store-dependent children until retry succeeds so they cannot render
                  misleading Connect Shopify / zero-data states underneath the discovery error. */}
              {storeDiscoveryFailed ? null : <><DisplayCurrency /><DemoDataWorkspace><ProductMediaProvider key={store?.id ?? "none"} storeId={store?.id}><PlanRouteGate><DemoScope>{children}</DemoScope></PlanRouteGate></ProductMediaProvider></DemoDataWorkspace></>}
            </main>
          </div>
        </div>
        </BillingAccessProvider>
      </WorkspaceGate>
    </WorkspaceThemeProvider>
  );
}
