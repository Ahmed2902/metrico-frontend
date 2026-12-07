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
import { SyncActivity } from "./SyncActivity";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { trackProductEvent } from "@/shared/lib/analytics";
import { relativeTime } from "@/shared/lib/format";
// Meta stays behind the temporary manual beta gate (AHM-138): the request card is always shown, and
// Connect Meta is always shown; Meta itself rejects accounts that were not invited as testers.
import { MetaBetaAccessCard } from "./MetaBetaAccessCard";
import { MetaIntegrationPanel } from "./MetaIntegrationPanel";
import { ShopifySyncCard } from "./ShopifySyncCard";
import { MerchantAction } from "./TrackingWorkspace";
import styles from "../tracking-workspace.module.css";
import { TikTokIntegrationPanel } from "./TikTokIntegrationPanel";
import { GoogleAdsIntegrationPanel } from "./GoogleAdsIntegrationPanel";

export type ProviderOAuthReturn = {
  shopify: boolean;
  tiktok: boolean;
  tiktokError?: string;
  google?: boolean;
  googleError?: string;
  storeId?: string;
  shop?: string;
  onboarding?: boolean;
};

function providerError(provider: "TikTok" | "Google Ads (Beta)", code: string) {
  const messages: Record<string, string> = {
    TIKTOK_OAUTH_DENIED: "TikTok authorization was cancelled or denied.",
    TIKTOK_OAUTH_FAILED: "TikTok could not finish the authorization exchange.",
    TIKTOK_ADVERTISER_ACCESS_REQUIRED:
      "TikTok did not grant access to an advertiser account.",
    TIKTOK_BAD_TOKEN_RESPONSE: "TikTok did not return a usable access token.",
    GOOGLE_ADS_OAUTH_DENIED: "Google Ads authorization was cancelled or denied.",
    GOOGLE_ADS_OAUTH_FAILED: "Google Ads could not finish the authorization exchange.",
  };
  return `${messages[code] ?? `${provider} could not be connected.`} (${code})`;
}

export function IntegrationsScreen({
  oauthReturn,
  tabs,
  extra,
  courier,
}: {
  oauthReturn: ProviderOAuthReturn;
  /** Connections tab strip, shown right under the page header. */
  tabs?: React.ReactNode;
  /** Preview-data section added after the real cards. The real cards are never replaced. */
  extra?: React.ReactNode;
  /** The courier connection card, shown right after Shopify because delivery data depends on it. */
  courier?: React.ReactNode;
}) {
  const { store, reloadStores } = useSession();
  const hasTikTokOAuthReturn =
    launchFeatures.tiktok &&
    Boolean(oauthReturn.tiktok || oauthReturn.tiktokError);
  const hasGoogleOAuthReturn =
    launchFeatures.googleAdsConnection &&
    Boolean(oauthReturn.google || oauthReturn.googleError);
  const hasOAuthReturn = Boolean(
    oauthReturn.shopify || hasTikTokOAuthReturn || hasGoogleOAuthReturn,
  );
  const [oauthReady, setOauthReady] = useState(!hasOAuthReturn);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [disconnectingShopify, setDisconnectingShopify] = useState(false);
  const [shopifyDisconnectError, setShopifyDisconnectError] = useState<
    string | null
  >(null);
  const [shopifyDisconnectNotice, setShopifyDisconnectNotice] = useState<
    string | null
  >(null);
  const handledOAuth = useRef(false);
  const [oauthRetry, setOauthRetry] = useState(0);

  useEffect(() => {
    if (!hasOAuthReturn || handledOAuth.current) return;
    handledOAuth.current = true;
    void (async () => {
      try {
        if (oauthReturn.shopify) {
          trackProductEvent("shopify_connected", {
            source: "app",
            onboarding: Boolean(oauthReturn.onboarding),
          });
        }
        await reloadStores(oauthReturn.storeId);
        setOauthReady(true);
      } catch (error) {
        setOauthError(
          error instanceof Error
            ? error.message
            : "Unable to reload the selected store",
        );
      }
    })();
  }, [hasOAuthReturn, oauthReturn, reloadStores, oauthRetry]);

  const status = useShopifyResource<ShopifyStatus>(
    oauthReady && store ? "/status" : null,
  );
  const billing = useApiResource(
    oauthReady && store ? `billing:${store.id}` : null,
    () => getBillingState(store!.id),
  );
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const connection = status.data?.connection;
  const canManageShopify = store?.role === "OWNER" || store?.role === "ADMIN";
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
      setShopifyDisconnectError(
        error instanceof Error
          ? error.message
          : "Shopify could not be disconnected.",
      );
    } finally {
      setDisconnectingShopify(false);
    }
  }

  if (!oauthReady)
    return (
      <div className="feature-page">
        <StatePanel
          tone={oauthError ? "error" : undefined}
          title={
            oauthError
              ? "We couldn’t finish your connection."
              : "Finishing your connection…"
          }
          description={
            oauthError ??
            "Selecting the correct Shopify store before loading your accounts."
          }
          action={
            oauthError ? (
              <button
                className="secondary-button"
                onClick={() => {
                  handledOAuth.current = false;
                  setOauthError(null);
                  setOauthRetry((value) => value + 1);
                }}
              >
                Try again
              </button>
            ) : undefined
          }
        />
      </div>
    );
  return (
    <div
      className={`feature-page merchant-page workspace-page connections-page ${styles.page}`}
    >
      <PageHeader
        title="Connections"
        eyebrow="Store setup"
        description="Your store, advertising account and storefront tracking."
        actions={
          <Link className="secondary-button" href="/app/testing">
            Test connection
          </Link>
        }
      />
      {tabs}
      {billing.error ? (
        <StatePanel
          tone="error"
          title="We couldn’t check your plan."
          action={
            <button
              className="secondary-button"
              onClick={() => void billing.reload()}
            >
              Try again
            </button>
          }
        />
      ) : null}
      {billing.data && !billing.data.accessActive ? (
        <StatePanel
          title="Your plan needs attention before paid connections can be used."
          action={
            <Link className="secondary-button" href="/app/billing">
              Review plan
            </Link>
          }
        />
      ) : null}
      {oauthReturn.shopify ||
      oauthReturn.tiktok ||
      (launchFeatures.googleAdsConnection && oauthReturn.google) ? (
        <p className={styles.notice} role="status">
          Sign-in complete. Finish account selection in the relevant card below.
        </p>
      ) : null}
      {launchFeatures.tiktok && oauthReturn.tiktokError ? (
        <StatePanel
          tone="error"
          title="TikTok was not connected."
          description={providerError("TikTok", oauthReturn.tiktokError)}
        />
      ) : null}
      {shopifyDisconnectError ? (
        <StatePanel
          tone="error"
          title="Shopify was not disconnected."
          description={shopifyDisconnectError}
        />
      ) : null}
      {shopifyDisconnectNotice ? (
        <p className={styles.notice} role="status">
          {shopifyDisconnectNotice}
        </p>
      ) : null}
      <div className={styles.grid}>
        <section
          id="shopify-integration"
          className={styles.card}
          aria-label="Shopify connection"
        >
          <div className={styles.cardHeader}>
            <div className={styles.identity}>
              <span
                className={`${styles.logo} ${styles.logoBrand}`}
                aria-hidden="true"
              >
                <Image
                  src="/brand/providers/shopify.svg"
                  width={24}
                  height={24}
                  alt=""
                />
              </span>
              <div>
                <h2>Shopify</h2>
                <p>Orders, products and refunds</p>
              </div>
            </div>
            <StatusBadge
              status={connected ? "Connected" : "Not connected"}
              tone={connected ? "good" : "neutral"}
            />
          </div>
          {connected && store ? (
            <>
              <p>
                <strong>{store.name}</strong>
                <br />
                {store.myshopifyDomain}
              </p>
              <p className={styles.muted}>
                Last refresh:{" "}
                {relativeTime(
                  connection?.lastSyncedAt ??
                    store.shopifyConnection?.lastSyncedAt,
                )}
              </p>
              {status.data ? (
                <ShopifySyncCard
                  status={status.data}
                  reloadStatus={status.reload}
                />
              ) : null}
              {status.error ? (
                <StatePanel
                  tone="error"
                  title="Shopify status could not be loaded."
                  action={
                    <button onClick={() => void status.reload()}>Retry</button>
                  }
                />
              ) : null}
              {canManageShopify ? (
                <button
                  className="secondary-button"
                  disabled={disconnectingShopify}
                  onClick={() => void disconnectShopify()}
                >
                  {disconnectingShopify
                    ? "Disconnecting…"
                    : "Disconnect Shopify"}
                </button>
              ) : null}
            </>
          ) : (
            <MerchantAction
              title="Install or reopen Metrico through Shopify"
              steps={[
                "Open the Metrico installation page and choose your Shopify store.",
                "Approve the installation, then open Metrico from Shopify Admin.",
              ]}
              after="Your store name and Connected status will appear here."
            >
              <Link href="/install" className="primary-button">
                Connect Shopify
              </Link>
            </MerchantAction>
          )}
        </section>
        {courier}
        {connected && store ? (
          <PixelIntegrationPanel key={`pixel:${store.id}`} />
        ) : (
          <section className={styles.card}>
            <h2>Metrico Pixel</h2>
            <p>
              Connect Shopify first. You can then enable storefront tracking
              here.
            </p>
          </section>
        )}
        {launchFeatures.tiktok ? (
          store && connected ? (
            <TikTokIntegrationPanel
              key={`tiktok:${store.id}`}
              oauthConnected={oauthReturn.tiktok}
            />
          ) : (
            <section className={styles.card}>
              <h2>TikTok</h2>
              <p>Connect Shopify first, then choose your TikTok ad account.</p>
            </section>
          )
        ) : null}
        {launchFeatures.googleAdsConnection ? (
          store && connected ? (
            <GoogleAdsIntegrationPanel
              key={`google-ads:${store.id}`}
              oauthConnected={Boolean(oauthReturn.google)}
              oauthError={
                oauthReturn.googleError
                  ? providerError("Google Ads (Beta)", oauthReturn.googleError)
                  : undefined
              }
            />
          ) : (
            <section className={styles.card} id="google-ads-integration">
              <h2>Google Ads (Beta)</h2>
              <p>
                Connect Shopify first, then choose your Google Ads customer
                account.
              </p>
            </section>
          )
        ) : null}
        {store && connected ? (
          <section className={styles.card} key={`meta:${store.id}`}>
            <MetaBetaAccessCard connectAction={<MetaIntegrationPanel />} />
          </section>
        ) : null}
      </div>
      <SyncActivity />
      {extra}
    </div>
  );
}
