"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { refreshAccessToken } from "@/modules/auth/auth.api";
import { getBillingState, type BillingState } from "@/modules/billing/billing.api";
import { PixelIntegrationPanel } from "@/modules/pixel/components/PixelIntegrationPanel";
import { useSession } from "@/modules/session/SessionProvider";
import { disconnectShopifyStore } from "@/modules/shopify/shopify.api";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { ShopifyStatus } from "@/modules/shopify/shopify.types";
import { launchFeatures } from "@/shared/config/features";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { trackProductEvent } from "@/shared/lib/analytics";
import { formatNumber, relativeTime } from "@/shared/lib/format";
import { GoogleAdsIntegrationPanel } from "./GoogleAdsIntegrationPanel";
import { MetaIntegrationPanel } from "./MetaIntegrationPanel";
import { ShopifyConnectPanel } from "./ShopifyConnectPanel";
import { ShopifyDataPipeline } from "./ShopifyDataPipeline";
import { ShopifyPrivacyPanel } from "./ShopifyPrivacyPanel";
import { TikTokIntegrationPanel } from "./TikTokIntegrationPanel";

export type ProviderOAuthReturn = {
  shopify: boolean;
  meta: boolean;
  tiktok: boolean;
  googleAds?: boolean;
  metaError?: string;
  tiktokError?: string;
  googleAdsError?: string;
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

function countsAsConnected(status: string | null | undefined) {
  return status === "ACTIVE" || status === "REAUTH_REQUIRED";
}

export function IntegrationsScreen({ oauthReturn }: { oauthReturn: ProviderOAuthReturn }) {
  const { store, reloadStores } = useSession();
  const hasTikTokOAuthReturn = launchFeatures.tiktok && Boolean(oauthReturn.tiktok || oauthReturn.tiktokError);
  const hasOAuthReturn = Boolean(
    oauthReturn.shopify || oauthReturn.meta || oauthReturn.metaError || hasTikTokOAuthReturn,
  );
  const [oauthReady, setOauthReady] = useState(!hasOAuthReturn);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [disconnectingShopify, setDisconnectingShopify] = useState(false);
  const [shopifyDisconnectError, setShopifyDisconnectError] = useState<string | null>(null);
  const [shopifyDisconnectNotice, setShopifyDisconnectNotice] = useState<string | null>(null);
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
  const billing = useApiResource(
    oauthReady && store ? `billing:${store.id}` : null,
    () => getBillingState(store!.id),
  );
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const connection = status.data?.connection;
  const oneChannelPlan = billing.data?.entitlements.maxAdChannels === 1;
  const metaConnected = countsAsConnected(store?.metaConnection?.status);
  const tiktokConnected = launchFeatures.tiktok && countsAsConnected(store?.tiktokConnection?.status);
  const pixelActive = store?.pixelInstallation?.status === "ACTIVE";
  const canManageShopify = store?.role === "OWNER" || store?.role === "ADMIN";
  const metaConnectBlocked = launchFeatures.tiktok && oneChannelPlan && !metaConnected && tiktokConnected
    ? "Essentials includes one advertising channel and TikTok is already connected. Upgrade to Pro to connect Meta and TikTok at the same time."
    : null;
  const tiktokConnectBlocked = oneChannelPlan && !tiktokConnected && metaConnected
    ? "Essentials includes one advertising channel and Meta is already connected. Upgrade to Pro to connect Meta and TikTok at the same time."
    : null;

  async function disconnectShopify() {
    if (!store || !canManageShopify || disconnectingShopify) return;
    const confirmed = window.confirm(
      "Disconnect Shopify from Stride? This uninstalls the Shopify app, revokes its Shopify access, and disables the Stride Pixel for this store. Your already imported Stride data is not deleted by this action.",
    );
    if (!confirmed) return;

    setDisconnectingShopify(true);
    setShopifyDisconnectError(null);
    setShopifyDisconnectNotice(null);
    try {
      const result = await disconnectShopifyStore(store.id);
      await reloadStores(store.id);
      setShopifyDisconnectNotice(
        result.providerUninstalled
          ? "Shopify was disconnected and the app installation was revoked. You can connect the store again below to test a fresh OAuth installation."
          : "Stride stopped using this Shopify connection locally because the existing Shopify credential could not be used to uninstall the app. You can reconnect below with fresh authorization.",
      );
    } catch (error) {
      setShopifyDisconnectError(error instanceof Error ? error.message : "Shopify could not be disconnected.");
    } finally {
      setDisconnectingShopify(false);
    }
  }

  return (
    <div className="connections-workspace">
      <div className="feature-page integrations-page">
        <PageHeader
          eyebrow={oauthReturn.onboarding ? "Setup" : "Data sources"}
          title={oauthReturn.onboarding ? "Connect your data sources" : "Connections"}
          description="Connect commerce, storefront and paid-media sources in clearly separated groups. Use Developer for MCP and external client access."
          actions={<div className="flex flex-wrap gap-2">{connected ? <Link className="secondary-button" href="/app/overview">Open overview</Link> : null}<Link className="secondary-button" href="/app/developer/mcp">MCP setup</Link></div>}
        />

        <div className="integration-notices">
          {billing.loading ? <StatePanel eyebrow="PLAN" title="Reading trial and plan access…" /> : null}
          {billing.error ? <StatePanel tone="error" eyebrow="PLAN" title="Plan access could not be verified." description={billing.error} action={<button className="secondary-button" onClick={() => void billing.reload()}>Retry plan status</button>} /> : null}
          {billing.data ? <BillingBanner billing={billing.data} /> : null}

          {oauthReturn.shopify ? <OAuthBanner provider="Shopify" detail={`${oauthReturn.shop ?? store?.myshopifyDomain ?? "Your store"} is authorized. Sync commerce data before relying on analytics.`} /> : null}
          {oauthReturn.meta ? <OAuthBanner provider="Meta Ads" detail="Authorization is complete. Select the ad accounts this store should use, then sync." /> : null}
          {launchFeatures.tiktok && oauthReturn.tiktok ? <OAuthBanner provider="TikTok Ads" detail="Authorization is complete. Select the advertisers this store should use, then sync." /> : null}
          {oauthReturn.metaError ? <StatePanel tone="error" eyebrow="META ADS" title="Meta was not connected." description={providerError("Meta", oauthReturn.metaError)} /> : null}
          {launchFeatures.tiktok && oauthReturn.tiktokError ? <StatePanel tone="error" eyebrow="TIKTOK ADS" title="TikTok was not connected." description={providerError("TikTok", oauthReturn.tiktokError)} /> : null}
          {oauthError ? <StatePanel tone="error" title="Stride could not reload the selected store." description={oauthError} /> : null}
          {shopifyDisconnectError ? <StatePanel tone="error" eyebrow="SHOPIFY" title="Shopify could not be disconnected." description={shopifyDisconnectError} /> : null}
          {shopifyDisconnectNotice ? <StatePanel eyebrow="SHOPIFY" title="Shopify disconnected." description={shopifyDisconnectNotice} /> : null}
        </div>

        {store ? (
          <section className="integration-control-center" aria-label="Connection control center">
            <ControlItem
              label="Shopify"
              status={store.shopifyConnection?.status ?? "NOT CONNECTED"}
              detail={connected ? `Last sync ${relativeTime(connection?.lastSyncedAt ?? store.shopifyConnection?.lastSyncedAt)}` : "Commerce source unavailable"}
              health={connected ? "Commerce truth connected" : "Connect Shopify first"}
              href="#shopify-integration"
              action={connected ? "Review sync" : "Connect"}
            />
            <ControlItem
              label="Stride Pixel"
              status={store.pixelInstallation?.status ?? "NOT INSTALLED"}
              detail={pixelActive ? `Last event ${relativeTime(store.pixelInstallation?.lastEventAt)}` : store.pixelInstallation?.lastError ?? "No first-party events yet"}
              health={pixelActive ? "Receiving first-party behavior" : connected ? "Install or repair Pixel" : "Requires Shopify"}
              href="#pixel-integration"
              action={pixelActive ? "Review health" : "Set up"}
            />
            <ControlItem
              label="Meta Ads"
              status={store.metaConnection?.status ?? "NOT CONNECTED"}
              detail={metaConnected ? `Last sync ${relativeTime(store.metaConnection?.lastSyncedAt)}` : "Paid-media source unavailable"}
              health={store.metaConnection?.status === "REAUTH_REQUIRED" ? "Reauthorization required" : metaConnected ? "Connected" : "Connect Meta"}
              href="#meta-integration"
              action={metaConnected ? "Review tracking" : "Connect"}
            />
            {launchFeatures.tiktok ? <ControlItem
              label="TikTok Ads"
              status={store.tiktokConnection?.status ?? "NOT CONNECTED"}
              detail={tiktokConnected ? `Last sync ${relativeTime(store.tiktokConnection?.lastSyncedAt)}` : "Paid-media source unavailable"}
              health={store.tiktokConnection?.status === "REAUTH_REQUIRED" ? "Reauthorization required" : tiktokConnected ? "Connected" : "Connect TikTok"}
              href="#tiktok-integration"
              action={tiktokConnected ? "Review" : "Connect"}
            /> : null}
          </section>
        ) : null}

        <section className="workspace-section-band workspace-section-band-commerce" aria-labelledby="commerce-connections-title">
          <header>
            <div>
              <span>Commerce & storefront</span>
              <h2 id="commerce-connections-title">Business truth and first-party behavior</h2>
              <p>Shopify supplies commerce truth. Stride Pixel adds first-party storefront observation without changing Shopify order truth.</p>
            </div>
          </header>
          <div className="integration-provider-stack">
            <ProviderZone
              id="shopify-integration"
              provider="shopify"
              title="Shopify"
              kicker="Commerce source"
              description="Products, variants, inventory, locations, orders and refunds. Shopify remains Stride's commerce truth."
              status={store?.shopifyConnection?.status ?? "NOT CONNECTED"}
            >
              {!store || !connected ? (
                <ShopifyConnectPanel key={store ? `shopify-connect:${store.id}` : "shopify-connect:new"} defaultShop={oauthReturn.shop ?? store?.myshopifyDomain ?? ""} reconnect={Boolean(store?.shopifyConnection)} />
              ) : null}

              {store && connected && status.loading ? <StatePanel eyebrow="SHOPIFY" title="Reading connection health…" /> : null}
              {store && connected && status.error ? <StatePanel tone="error" eyebrow="SHOPIFY" title="Connection health could not be loaded." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Retry status</button>} /> : null}

              {store && connected && status.data ? (
                <>
                  <section className="integration-provider-card shopify-provider-card">
                    <div className="provider-card-top">
                      <div className="provider-identity">
                        <div className="provider-logo provider-logo-shopify">S</div>
                        <div><span>Connected store</span><h2>{status.data.store.name}</h2><p>{status.data.store.myshopifyDomain}</p></div>
                      </div>
                      <div className="provider-card-status-actions">
                        <StatusBadge status={connection?.status ?? "DISCONNECTED"} />
                        {canManageShopify ? <button className="secondary-button" type="button" disabled={disconnectingShopify} onClick={() => void disconnectShopify()}>{disconnectingShopify ? "Disconnecting…" : "Disconnect"}</button> : null}
                      </div>
                    </div>
                    <div className="provider-stat-grid">
                      <div><span>Products</span><strong>{formatNumber(status.data.counts.products)}</strong></div>
                      <div><span>Variants</span><strong>{formatNumber(status.data.counts.variants)}</strong></div>
                      <div><span>Inventory</span><strong>{formatNumber(status.data.counts.inventoryLevels)}</strong></div>
                      <div><span>Locations</span><strong>{formatNumber(status.data.counts.locations)}</strong></div>
                      <div><span>Orders</span><strong>{formatNumber(status.data.counts.orders)}</strong></div>
                    </div>
                    <div className="provider-detail-row">
                      <div><span>API version</span><strong>{connection?.apiVersion ?? "—"}</strong></div>
                      <div><span>Installed</span><strong>{relativeTime(connection?.installedAt)}</strong></div>
                      <div><span>Last sync</span><strong>{relativeTime(connection?.lastSyncedAt)}</strong></div>
                      <div><span>Reconciled</span><strong>{relativeTime(connection?.lastReconciledAt)}</strong></div>
                    </div>
                    <details className="integration-scope-details"><summary>Granted Shopify scopes <span>{connection?.scopes.length ?? 0}</span></summary><div>{connection?.scopes.map((scope) => <code key={scope}>{scope}</code>)}</div></details>
                  </section>

                  <ShopifyDataPipeline key={`shopify-pipeline:${store.id}`} status={status.data} reloadStatus={status.reload} />

                  <section className="integration-data-links" aria-label="Imported Shopify surfaces"><div><span>Imported data</span><strong>Open Shopify data</strong></div><nav><Link href="/app/products">Products</Link><Link href="/app/inventory">Inventory</Link><Link href="/app/orders">Orders</Link><Link href="/app/locations">Locations</Link></nav></section>

                  <ShopifyPrivacyPanel key={`shopify-privacy:${store.id}`} />
                </>
              ) : null}
            </ProviderZone>

            {store && connected && status.data ? (
              <ProviderZone id="pixel-integration" provider="pixel" title="Stride Pixel" kicker="First-party observation" description="Observed storefront sessions, journeys, checkout behavior and privacy-bounded attribution evidence." status={store.pixelInstallation?.status ?? "NOT INSTALLED"}>
                <PixelIntegrationPanel key={`pixel:${store.id}`} />
              </ProviderZone>
            ) : null}
          </div>
        </section>

        <section className="workspace-section-band workspace-section-band-advertising" aria-labelledby="advertising-connections-title">
          <header>
            <div>
              <span>Advertising</span>
              <h2 id="advertising-connections-title">Paid-media providers</h2>
              <p>Meta, TikTok and Google Ads share Stride's provider-neutral advertising model while retaining provider-specific account, hierarchy and capability limits.</p>
            </div>
            <Link className="text-action" href="/app/ads">Open Advertising →</Link>
          </header>
          <div className="integration-provider-stack">
            {store ? (
              <ProviderZone id="meta-integration" provider="meta" title="Meta Ads" kicker="Paid-media evidence" description="Campaign, ad-set, ad and creative performance reported by Meta, kept distinct from Shopify commerce truth." status={store.metaConnection?.status ?? "NOT CONNECTED"}>
                <MetaIntegrationPanel key={`meta:${store.id}`} oauthConnected={oauthReturn.meta} connectBlockedReason={metaConnectBlocked} />
              </ProviderZone>
            ) : null}

            {launchFeatures.tiktok && store ? (
              <ProviderZone id="tiktok-integration" provider="tiktok" title="TikTok Ads" kicker="Paid-media evidence" description="TikTok advertiser data and provider-attributed performance through the same advertising workspace used by other channels." status={store.tiktokConnection?.status ?? "NOT CONNECTED"}>
                <TikTokIntegrationPanel key={`tiktok:${store.id}`} oauthConnected={oauthReturn.tiktok} connectBlockedReason={tiktokConnectBlocked} />
              </ProviderZone>
            ) : null}

            <GoogleAdsIntegrationPanel
              key={store?.id ?? "no-store"}
              oauthConnected={Boolean(oauthReturn.googleAds)}
              oauthError={oauthReturn.googleAdsError}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

function ControlItem({ label, status, detail, health, href, action }: { label: string; status: string; detail: string; health: string; href: string; action: string }) {
  const tone = status === "ACTIVE" ? "good" : status === "REAUTH_REQUIRED" || status === "ERROR" ? "warn" : "neutral";
  return <article className="integration-control-item"><span>{label}</span><StatusBadge status={status} tone={tone} /><strong>{health}</strong><small>{detail}</small><a className="text-action" href={href}>{action} →</a></article>;
}

function ProviderZone({ id, provider, title, kicker, description, status, children }: { id: string; provider: "shopify" | "pixel" | "meta" | "tiktok"; title: string; kicker: string; description: string; status?: string; children: React.ReactNode }) {
  return <section id={id} className={`integration-provider-zone integration-provider-zone-${provider}`}><header className="integration-zone-header"><div className="integration-zone-marker" aria-hidden="true" /><div className="integration-zone-copy"><span>{kicker}</span><h2>{title}</h2><p>{description}</p></div>{status ? <StatusBadge status={status} /> : null}</header><div className="integration-zone-body">{children}</div></section>;
}

function BillingBanner({ billing }: { billing: BillingState }) {
  const trialEnd = new Date(billing.trial.endsAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  if (!billing.accessActive) {
    return <StatePanel tone="error" eyebrow="TRIAL ENDED" title="Choose a paid plan to continue paid features." description={`Your 14-day Pro trial ended on ${trialEnd}. Essentials is $49/month; Pro is $99/month.`} />;
  }
  const planName = billing.effectivePlan === "PRO" ? "Pro" : "Essentials";
  const channelLabel = launchFeatures.tiktok ? `${billing.entitlements.maxAdChannels ?? "All"} ad channels` : "Meta Ads";
  return <section className="integration-plan-banner"><div><span>{billing.trial.active ? "Trial" : "Plan"}</span><strong>{billing.trial.active ? "Pro trial" : planName}</strong><p>{billing.trial.active ? `Full Pro access through ${trialEnd}.` : `${planName} permissions are enforced by the backend.`}</p></div><div className="integration-plan-facts"><span>{channelLabel}</span><span>{billing.entitlements.recommendationLimit} recommendations</span><span>{billing.entitlements.visitorJourneys ? "Visitor journeys" : "Session Explorer"}</span></div><StatusBadge status={billing.status} tone={billing.trial.active ? "info" : undefined} /></section>;
}

function OAuthBanner({ provider, detail }: { provider: string; detail: string }) {
  return <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>{provider} connected</span><strong>Authorization complete.</strong><p>{detail}</p></div></div>;
}
