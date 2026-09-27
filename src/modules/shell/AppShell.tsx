"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { AppSidebar } from "./components/AppSidebar";
import { AppTopbar } from "./components/AppTopbar";
import { WorkspaceGate } from "./components/WorkspaceGate";
import { WorkspaceSectionNav } from "./components/WorkspaceSectionNav";
import { WorkspaceThemeProvider } from "./workspace-theme";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, store, error, reloadStores, clearError } = useSession();
  const [retryingStores, setRetryingStores] = useState(false);
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";
  const storeDiscoveryFailed = Boolean(user && error && !store);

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
        <div className="stride-workspace stride-v2 app-shell">
          <AppSidebar />
          <div className="app-workspace">
            <AppTopbar />
            <main className="app-content">
              <WorkspaceSectionNav />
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
                  <Link className="secondary-button" href="/app/integrations">Open integrations</Link>
                </div>
              ) : null}
              {/* A failed store-discovery read is unknown state, not a genuinely empty account.
                  Suppress store-dependent children until retry succeeds so they cannot render
                  misleading Connect Shopify / zero-data states underneath the discovery error. */}
              {storeDiscoveryFailed ? null : children}
            </main>
          </div>
        </div>
      </WorkspaceGate>
    </WorkspaceThemeProvider>
  );
}
