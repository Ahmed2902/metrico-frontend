"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { getBillingState } from "@/modules/billing/billing.api";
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
import { relativeTime } from "@/shared/lib/format";
import { MetaIntegrationPanel } from "./MetaIntegrationPanel";
import { MakeConnectionPanel } from "./MakeConnectionPanel";
import { WindsorConnectionPanel } from "./WindsorConnectionPanel";
import { MakeHttpPocPanel } from "./MakeHttpPocPanel";
import { MakeMerchantPocPanel } from "./MakeMerchantPocPanel";
import { ShopifyDataPipeline } from "./ShopifyDataPipeline";
import { ShopifyPrivacyPanel } from "./ShopifyPrivacyPanel";
import { TrackingDisclosure, TrackingNavigation, MerchantAction } from "./TrackingWorkspace";
import styles from "../tracking-workspace.module.css";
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
    META_ADS_READ_REQUIRED: "Meta did not grant the read-only ads permission Metrico needs.",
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
  const [oauthRetry, setOauthRetry] = useState(0);

  useEffect(() => {
    if (!hasOAuthReturn || handledOAuth.current) return;
    handledOAuth.current = true;
    void (async () => {
      try {
        if (oauthReturn.shopify) {
          trackProductEvent("shopify_connected", { source: "app", onboarding: Boolean(oauthReturn.onboarding) });
        }
        await reloadStores(oauthReturn.storeId);
        setOauthReady(true);
      } catch (error) {
        setOauthError(error instanceof Error ? error.message : "Unable to reload the selected store");
      }
    })();
  }, [hasOAuthReturn, oauthReturn, reloadStores, oauthRetry]);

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
      "Disconnect Shopify from Metrico? This uninstalls the Shopify app, revokes its Shopify access, and disables the Metrico Pixel for this store. Your already imported Metrico data is not deleted by this action.",
    );
    if (!confirmed) return;

    setDisconnectingShopify(true);
    setShopifyDisconnectError(null);
    setShopifyDisconnectNotice(null);
    try {
      const result = await disconnectShopifyStore(store.id);
      setShopifyDisconnectNotice(
        result.providerUninstalled
          ? "Shopify was disconnected and the app installation was revoked. Reinstall Metrico through Shopify to use it again."
          : "Metrico stopped using this Shopify connection locally because the existing Shopify credential could not be used to uninstall the app. Reopen Metrico through Shopify to restore access.",
      );
    } catch (error) {
      setShopifyDisconnectError(error instanceof Error ? error.message : "Shopify could not be disconnected.");
    } finally {
      setDisconnectingShopify(false);
    }
  }

  if (!oauthReady) return <div className="feature-page"><StatePanel tone={oauthError ? "error" : undefined} title={oauthError ? "We couldn’t finish your connection." : "Finishing your connection…"} description={oauthError ?? "Selecting the correct Shopify store before loading your accounts."} action={oauthError ? <button className="secondary-button" onClick={() => { handledOAuth.current = false; setOauthError(null); setOauthRetry(value => value + 1); }}>Try again</button> : undefined} /></div>;
  return (
    <div className={`feature-page ${styles.page}`}>
      <PageHeader title="Connections" eyebrow="Store setup" description="Connect your store and ad accounts. We’ll show you any steps you need to finish in Shopify, Meta or TikTok." actions={<Link className="secondary-button" href="/app/events">View events</Link>} />
      <TrackingNavigation current="connections" />
      {billing.error ? <StatePanel tone="error" title="We couldn’t check your plan." action={<button className="secondary-button" onClick={() => void billing.reload()}>Try again</button>} /> : null}
      {billing.data && !billing.data.accessActive ? <StatePanel title="Your plan needs attention before paid connections can be used." action={<Link className="secondary-button" href="/app/billing">Review plan</Link>} /> : null}
      {oauthReturn.shopify || oauthReturn.meta || oauthReturn.tiktok ? <p className={styles.notice} role="status">Sign-in complete. Finish account and pixel selection in the relevant card below.</p> : null}
      {oauthReturn.metaError ? <StatePanel tone="error" title="Meta was not connected." description={providerError("Meta", oauthReturn.metaError)} /> : null}
      {launchFeatures.tiktok && oauthReturn.tiktokError ? <StatePanel tone="error" title="TikTok was not connected." description={providerError("TikTok", oauthReturn.tiktokError)} /> : null}
      {shopifyDisconnectError ? <StatePanel tone="error" title="Shopify was not disconnected." description={shopifyDisconnectError} /> : null}
      {shopifyDisconnectNotice ? <p className={styles.notice} role="status">{shopifyDisconnectNotice}</p> : null}
      <div className={styles.grid}>
        <section id="shopify-integration" className={styles.card} aria-label="Shopify connection">
          <div className={styles.cardHeader}><div className={styles.identity}><span className={`${styles.logo} ${styles.logoBrand}`} aria-hidden="true"><Image src="/brand/providers/shopify.svg" width={24} height={24} alt="" /></span><div><h2>Shopify</h2><p>Orders, products and refunds</p></div></div><StatusBadge status={connected ? "Connected" : "Not connected"} tone={connected ? "good" : "neutral"} /></div>
          {connected && store ? <><p><strong>{store.name}</strong><br />{store.myshopifyDomain}</p><p className={styles.muted}>Last refresh: {relativeTime(connection?.lastSyncedAt ?? store.shopifyConnection?.lastSyncedAt)}</p>
            <TrackingDisclosure title="Manage Shopify connection">
              {status.loading ? <p role="status">Loading Shopify details…</p> : null}
              {status.error ? <StatePanel tone="error" title="Shopify details could not be loaded." action={<button className="secondary-button" onClick={() => void status.reload()}>Try again</button>} /> : null}
              {status.data ? <ShopifyDataPipeline key={store.id} status={status.data} reloadStatus={status.reload} /> : null}
              <TrackingDisclosure title="Privacy and data requests"><ShopifyPrivacyPanel key={store.id} /></TrackingDisclosure>
              {canManageShopify ? <button className="secondary-button" disabled={disconnectingShopify} onClick={() => void disconnectShopify()}>{disconnectingShopify ? "Disconnecting…" : "Disconnect Shopify"}</button> : <p>Only owners and admins can change the Shopify connection.</p>}
            </TrackingDisclosure>
          </> : <MerchantAction title="Install or reopen Metrico through Shopify" steps={["Open the Metrico installation page and choose your Shopify store.", "Approve the installation, then open Metrico from Shopify Admin."]} after="Your store name and Connected status will appear here."><Link href="/install" className="primary-button">Connect Shopify</Link></MerchantAction>}
        </section>
        {connected && store ? <PixelIntegrationPanel key={`pixel:${store.id}`} /> : <section className={styles.card}><h2>Metrico Pixel</h2><p>Connect Shopify first. You can then enable storefront tracking here.</p></section>}
        {store && connected ? <MetaIntegrationPanel key={`meta:${store.id}`} oauthConnected={oauthReturn.meta} connectBlockedReason={metaConnectBlocked} /> : <section className={styles.card}><h2>Meta</h2><p>Connect Shopify first, then connect your Facebook and Instagram ad account.</p></section>}
        {launchFeatures.tiktok ? store && connected ? <TikTokIntegrationPanel key={`tiktok:${store.id}`} oauthConnected={oauthReturn.tiktok} connectBlockedReason={tiktokConnectBlocked} /> : <section className={styles.card}><h2>TikTok</h2><p>Connect Shopify first, then choose your TikTok ad account and pixel.</p></section> : null}
        {store && connected ? <WindsorConnectionPanel key={`windsor:${store.id}`} /> : null}
        {store && connected ? <MakeConnectionPanel key={`make:${store.id}`} /> : null}
        {store && connected && canManageShopify ? <MakeHttpPocPanel key={`make-http:${store.id}`} /> : null}
        {store && connected && canManageShopify ? <MakeMerchantPocPanel key={`make-merchant:${store.id}`} /> : null}
      </div>
      <p className={`${styles.muted} ${styles.spaced}`}>Connected means account access is available. The Events page shows whether events have actually reached a platform.</p>
    </div>
  );
}

