"use client";

import Link from "next/link";
import { useSession } from "@/modules/session/SessionProvider";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import { AppSidebar } from "./components/AppSidebar";
import { AppTopbar } from "./components/AppTopbar";
import { WorkspaceGate } from "./components/WorkspaceGate";
import { WorkspaceThemeProvider } from "./workspace-theme";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, store } = useSession();
  const status = useShopifyResource<ShopifyStatus>(user && store ? "/status" : null);
  const shopifyActive = store?.shopifyConnection?.status === "ACTIVE";

  return (
    <WorkspaceThemeProvider>
      <WorkspaceGate>
        <div className="stride-workspace app-shell">
          <AppSidebar status={status.data} />
          <div className="app-workspace">
            <AppTopbar status={status.data} reloadStatus={status.reload} />
            <main className="app-content">
              {!store ? (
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
              {children}
            </main>
          </div>
        </div>
      </WorkspaceGate>
    </WorkspaceThemeProvider>
  );
}
