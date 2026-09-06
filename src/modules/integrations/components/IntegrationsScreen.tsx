"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { refreshAccessToken } from "@/modules/auth/auth.api";
import { PixelIntegrationPanel } from "@/modules/pixel/components/PixelIntegrationPanel";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { trackProductEvent } from "@/shared/lib/analytics";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { MetaIntegrationPanel } from "./MetaIntegrationPanel";
import { ShopifyConnectPanel } from "./ShopifyConnectPanel";
import { ShopifyDataPipeline } from "./ShopifyDataPipeline";
import { TikTokIntegrationPanel } from "./TikTokIntegrationPanel";

export type ProviderOAuthReturn = {
  shopify: boolean;
  meta: boolean;
  tiktok: boolean;
  metaError?: string;
  tiktokError?: string;
  storeId?: string;
  shop?: string;
  onboarding?: boolean;
};

function providerError(provider: "Meta" | "TikTok", code: string) {
  const messages: Record<string, string> = {
    META_OAUTH_DENIED: "Meta authorization was cancelled or denied.",
    META_OAUTH_FAILED: "Meta could not finish the authorization exchange.",
    META_ADS_READ_REQUIRED: "Meta did not grant the read-only ads permission Stride needs.",
    INVALID_META_ACCESS_TOKEN: "Meta returned an invalid access token. Please reconnect.",
    TIKTOK_OAUTH_DENIED: "TikTok authorization was cancelled or denied.",
    TIKTOK_OAUTH_FAILED: "TikTok could not finish the authorization exchange.",
    TIKTOK_ADVERTISER_ACCESS_REQUIRED: "TikTok did not grant access to an advertiser account.",
    TIKTOK_BAD_TOKEN_RESPONSE: "TikTok did not return a usable access token.",
  };
  return `${messages[code] ?? `${provider} could not be connected.`} (${code})`;
}

export function IntegrationsScreen({ oauthReturn }: { oauthReturn: ProviderOAuthReturn }) {
  const { store, reloadStores } = useSession();
  const hasOAuthReturn = Boolean(
    oauthReturn.shopify || oauthReturn.meta || oauthReturn.tiktok || oauthReturn.metaError || oauthReturn.tiktokError,
  );
  const [oauthReady, setOauthReady] = useState(!hasOAuthReturn);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const handledOAuth = useRef(false);

  useEffect(() => {
    if (!hasOAuthReturn || handledOAuth.current) return;
    handledOAuth.current = true;
    void (async () => {
      try {
        if (oauthReturn.shopify) {
          await refreshAccessToken();
          trackProductEvent("shopify_connected", { source: "app", onboarding: Boolean(oauthReturn.onboarding) });
        }
        await reloadStores(oauthReturn.storeId);
      } catch (error) {
        setOauthError(error instanceof Error ? error.message : "Unable to reload the selected store");
      } finally {
        setOauthReady(true);
      }
    })();
  }, [hasOAuthReturn, oauthReturn, reloadStores]);

  const status = useShopifyResource<ShopifyStatus>(oauthReady && store ? "/status" : null);
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const connection = status.data?.connection;

  return (
    <div className="feature-page integrations-page">
      <PageHeader
        eyebrow={oauthReturn.onboarding ? "Onboarding · Data sources" : "System · Data sources"}
        title={oauthReturn.onboarding ? "Connect the data that runs your decisions." : "Integrations"}
        description="Connect each provider once. Stride keeps Shopify commerce truth, first-party storefront evidence, Meta attribution, and TikTok attribution explicit inside the same workspace."
        actions={connected ? <Link className="secondary-button" href="/app/overview">Open overview</Link> : undefined}
      />

      {oauthReturn.shopify ? <OAuthBanner provider="Shopify" detail={`${oauthReturn.shop ?? store?.myshopifyDomain ?? "Your store"} is authorized. Import catalog, inventory, orders, and refunds before relying on the workspace.`} /> : null}
      {oauthReturn.meta ? <OAuthBanner provider="Meta Ads" detail="Authorization is complete. Choose the ad accounts this store should use, then sync the provider." /> : null}
      {oauthReturn.tiktok ? <OAuthBanner provider="TikTok Ads" detail="Authorization is complete. Choose the advertisers this store should use, then sync the provider." /> : null}
      {oauthReturn.metaError ? <StatePanel tone="error" eyebrow="META ADS" title="Meta was not connected." description={providerError("Meta", oauthReturn.metaError)} /> : null}
      {oauthReturn.tiktokError ? <StatePanel tone="error" eyebrow="TIKTOK ADS" title="TikTok was not connected." description={providerError("TikTok", oauthReturn.tiktokError)} /> : null}
      {oauthError ? <StatePanel tone="error" title="Stride could not reload the selected store." description={oauthError} /> : null}

      {!store || !connected ? (
        <ShopifyConnectPanel defaultShop={oauthReturn.shop ?? store?.myshopifyDomain ?? ""} reconnect={Boolean(store?.shopifyConnection)} />
      ) : null}

      {store && connected && status.loading ? <StatePanel eyebrow="SHOPIFY" title="Reading connection health…" description="Checking scopes, sync state, and imported record counts." /> : null}
      {store && connected && status.error ? <StatePanel tone="error" eyebrow="SHOPIFY" title="Connection health could not be loaded." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Retry status</button>} /> : null}

      {store && connected && status.data ? (
        <>
          <section className="integration-provider-card shopify-provider-card">
            <div className="provider-card-top">
              <div className="provider-identity">
                <div className="provider-logo provider-logo-shopify">S</div>
                <div><span>Commerce source of truth</span><h2>Shopify</h2><p>{status.data.store.myshopifyDomain}</p></div>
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
            <div className="scope-row"><span>Granted scopes</span><div>{connection?.scopes.map((scope) => <code key={scope}>{scope}</code>)}</div></div>
          </section>

          <ShopifyDataPipeline status={status.data} reloadStatus={status.reload} />

          <section className="data-surface-grid">
            <Link href="/app/products"><span>Catalog</span><strong>Products & variants</strong><small>Titles, options, SKUs, prices, lifecycle state →</small></Link>
            <Link href="/app/inventory"><span>Supply</span><strong>Inventory</strong><small>Eight inventory states across every location →</small></Link>
            <Link href="/app/orders"><span>Commerce</span><strong>Orders & refunds</strong><small>Amounts, statuses, line items, refunds, source →</small></Link>
            <Link href="/app/locations"><span>Network</span><strong>Locations</strong><small>Availability and fulfillment context by location →</small></Link>
          </section>

          <PixelIntegrationPanel />
        </>
      ) : null}

      {store ? <MetaIntegrationPanel oauthConnected={oauthReturn.meta} /> : null}
      {store ? <TikTokIntegrationPanel oauthConnected={oauthReturn.tiktok} /> : null}
    </div>
  );
}

function OAuthBanner({ provider, detail }: { provider: string; detail: string }) {
  return <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>{provider} authorization complete</span><strong>{provider} is connected.</strong><p>{detail}</p></div></div>;
}
