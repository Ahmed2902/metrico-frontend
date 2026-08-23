"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { trackProductEvent } from "@/shared/lib/analytics";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { ShopifyConnectPanel } from "./ShopifyConnectPanel";
import { ShopifyDataPipeline } from "./ShopifyDataPipeline";

export type ShopifyOAuthReturn = {
  connected: boolean;
  storeId?: string;
  shop?: string;
  onboarding?: boolean;
};

export function IntegrationsScreen({ oauthReturn }: { oauthReturn: ShopifyOAuthReturn }) {
  const { store, reloadStores } = useSession();
  const [oauthReady, setOauthReady] = useState(!oauthReturn.connected);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const handledOAuth = useRef(false);

  useEffect(() => {
    if (!oauthReturn.connected || handledOAuth.current) return;
    handledOAuth.current = true;
    void reloadStores(oauthReturn.storeId)
      .then(() => {
        trackProductEvent("shopify_connected", { source: "app", onboarding: Boolean(oauthReturn.onboarding) });
        setOauthReady(true);
      })
      .catch((error) => {
        setOauthError(error instanceof Error ? error.message : "Unable to load the connected Shopify store");
        setOauthReady(true);
      });
  }, [oauthReturn.connected, oauthReturn.onboarding, oauthReturn.storeId, reloadStores]);

  const status = useShopifyResource<ShopifyStatus>(oauthReady && store ? "/status" : null);
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const connection = status.data?.connection;

  return (
    <div className="feature-page integrations-page">
      <PageHeader
        eyebrow={oauthReturn.onboarding ? "Onboarding · Step 1" : "System · Data sources"}
        title={oauthReturn.onboarding ? "Connect the data that runs your decisions." : "Integrations"}
        description="Northstar keeps provider truth separate, then joins it only where the evidence supports a decision. Start with Shopify supply and commerce."
        actions={connected ? <Link className="secondary-button" href="/app/overview">Open overview</Link> : undefined}
      />

      {oauthReturn.connected ? (
        <div className="oauth-success-banner">
          <div className="oauth-success-icon">✓</div>
          <div>
            <span>Shopify authorization complete</span>
            <strong>{oauthReturn.shop ?? store?.myshopifyDomain ?? "Your store"} is connected.</strong>
            <p>Authorization is only the first step. Import catalog, inventory, orders, and refunds below before relying on the workspace.</p>
          </div>
        </div>
      ) : null}

      {oauthError ? <StatePanel tone="error" title="Shopify connected, but Northstar could not reload the store." description={oauthError} /> : null}

      {!store || !connected ? (
        <ShopifyConnectPanel
          defaultShop={oauthReturn.shop ?? store?.myshopifyDomain ?? ""}
          reconnect={Boolean(store?.shopifyConnection)}
        />
      ) : null}

      {store && connected && status.loading ? (
        <StatePanel eyebrow="SHOPIFY" title="Reading connection health…" description="Checking scopes, sync state, and imported record counts." />
      ) : null}

      {store && connected && status.error ? (
        <StatePanel
          tone="error"
          eyebrow="SHOPIFY"
          title="Connection health could not be loaded."
          description={status.error}
          action={<button className="secondary-button" onClick={() => void status.reload()}>Retry status</button>}
        />
      ) : null}

      {store && connected && status.data ? (
        <>
          <section className="integration-provider-card shopify-provider-card">
            <div className="provider-card-top">
              <div className="provider-identity">
                <div className="provider-logo provider-logo-shopify">S</div>
                <div>
                  <span>Primary commerce source</span>
                  <h2>Shopify</h2>
                  <p>{status.data.store.myshopifyDomain}</p>
                </div>
              </div>
              <StatusBadge status={connection?.status ?? "DISCONNECTED"} />
            </div>

            <div className="provider-stat-grid">
              <div><span>Products</span><strong>{formatNumber(status.data.counts.products)}</strong></div>
              <div><span>Variants</span><strong>{formatNumber(status.data.counts.variants)}</strong></div>
              <div><span>Inventory levels</span><strong>{formatNumber(status.data.counts.inventoryLevels)}</strong></div>
              <div><span>Locations</span><strong>{formatNumber(status.data.counts.locations)}</strong></div>
              <div><span>Orders</span><strong>{formatNumber(status.data.counts.orders)}</strong></div>
            </div>

            <div className="provider-detail-row">
              <div><span>API version</span><strong>{connection?.apiVersion ?? "—"}</strong></div>
              <div><span>Installed</span><strong>{relativeTime(connection?.installedAt)}</strong></div>
              <div><span>Last sync</span><strong>{relativeTime(connection?.lastSyncedAt)}</strong></div>
              <div><span>Last reconciliation</span><strong>{relativeTime(connection?.lastReconciledAt)}</strong></div>
            </div>

            <div className="scope-row">
              <span>Granted scopes</span>
              <div>{connection?.scopes.map((scope) => <code key={scope}>{scope}</code>)}</div>
            </div>
          </section>

          <ShopifyDataPipeline status={status.data} reloadStatus={status.reload} />

          <section className="data-surface-grid">
            <Link href="/app/products"><span>Catalog</span><strong>Products & variants</strong><small>Titles, options, SKUs, prices, lifecycle state →</small></Link>
            <Link href="/app/inventory"><span>Supply</span><strong>Inventory</strong><small>Eight inventory states across every location →</small></Link>
            <Link href="/app/orders"><span>Commerce</span><strong>Orders & refunds</strong><small>Amounts, statuses, line items, refunds, source →</small></Link>
            <Link href="/app/locations"><span>Network</span><strong>Locations</strong><small>Availability and fulfillment context by location →</small></Link>
          </section>
        </>
      ) : null}

      <section className="integration-provider-card meta-provider-card">
        <div className="provider-card-top">
          <div className="provider-identity">
            <div className="provider-logo provider-logo-meta">M</div>
            <div>
              <span>Paid-demand source</span>
              <h2>Meta Ads</h2>
              <p>Campaigns, creatives, performance insights, and evidence-backed product mapping.</p>
            </div>
          </div>
          <StatusBadge status={store?.metaConnection?.status ?? "NOT CONNECTED"} />
        </div>
        <div className="provider-coming-soon">
          <span>Next integration layer</span>
          <strong>Shopify establishes supply truth first.</strong>
          <p>Meta onboarding will join paid-demand pressure only after its provider sync and product-mapping resolver are implemented.</p>
        </div>
      </section>
    </div>
  );
}
