"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  beginProviderInstall,
  disconnectProvider,
  configureTikTok,
  configureTikTokCatalogs,
  getTikTokAssets,
  resolveProviderMappings,
  syncProviderCatalogs,
  syncProviderHierarchy,
  syncProviderInsights,
} from "@/modules/advertising/advertising.api";
import type { TikTokAssets, TikTokStatus } from "@/modules/advertising/advertising.types";
import { ApiRequestError } from "@/shared/lib/api";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { relativeTime } from "@/shared/lib/format";
import { TikTokTrackingPanel } from "./TikTokTrackingPanel";
import Link from "next/link";
import Image from "next/image";
import { getBillingState } from "@/modules/billing/billing.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getConversionDestinations } from "@/modules/conversions/conversions.api";
import { ChannelSharingSetup } from "@/modules/conversions/ChannelSharingSetup";
import { MerchantAction, TrackingDisclosure } from "./TrackingWorkspace";
import styles from "../tracking-workspace.module.css";
import { useGoogleAdsChannelBlock } from "../useGoogleAdsChannelBlock";

function catalogId(catalog: TikTokAssets["catalogs"][number]) {
  return catalog.tiktokCatalogId;
}

function describeTikTokError(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (!(error instanceof ApiRequestError)) return error.message;
  const details = error.details && typeof error.details === "object" ? error.details as Record<string, unknown> : null;
  const providerCode = details && typeof details.providerCode !== "undefined" ? String(details.providerCode) : null;
  const suffix = [error.code, providerCode ? `provider ${providerCode}` : null].filter(Boolean).join(" · ");
  return suffix ? `${error.message} (${suffix})` : error.message;
}

export function TikTokIntegrationPanel({
  oauthConnected = false,
  connectBlockedReason,
}: {
  oauthConnected?: boolean;
  connectBlockedReason?: string | null;
}) {
  const { store, reloadStores } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const status = useStoreResource<TikTokStatus>(store ? "/integrations/tiktok/status" : null, oauthConnected ? 1 : 0);
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const sharingSetup = useApiResource(store && billing.data?.accessActive && Boolean(status.data?.selectedAdvertiserIds.length) ? `conversion-destinations:${store.id}` : null, () => getConversionDestinations(store!.id));
  const [assets, setAssets] = useState<TikTokAssets | null>(null);
  const [businessCenterId, setBusinessCenterId] = useState("");
  const [advertiserIds, setAdvertiserIds] = useState<string[]>([]);
  const [catalogIds, setCatalogIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(oauthConnected);
  const [disconnectedStoreId, setDisconnectedStoreId] = useState<string | null>(null);

  useEffect(() => {
    if (!status.data) return;
    setBusinessCenterId(status.data.businessCenterId ?? "");
    setAdvertiserIds(status.data.selectedAdvertiserIds);
    setCatalogIds(status.data.selectedCatalogIds);
  }, [status.data]);

  useEffect(() => {
    const openLinkedSetup = () => { if (window.location.hash === "#tiktok-integration" || window.location.hash === "#tiktok") setManageOpen(true); };
    openLinkedSetup(); window.addEventListener("hashchange", openLinkedSetup);
    return () => window.removeEventListener("hashchange", openLinkedSetup);
  }, []);

  const connected = disconnectedStoreId !== store?.id && (status.data ? (status.data.status === "ACTIVE" || status.data.status === "REAUTH_REQUIRED") : store?.tiktokConnection?.status === "ACTIVE" || store?.tiktokConnection?.status === "REAUTH_REQUIRED");
  const googleChannel = useGoogleAdsChannelBlock("TikTok", connected);
  const effectiveConnectBlockedReason = connectBlockedReason ?? googleChannel.blockedReason;
  const connectChecking = googleChannel.checking && !effectiveConnectBlockedReason;

  async function action(label: string, work: () => Promise<unknown>, message?: string) {
    if (!store) return;
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await work();
      await status.reload();
      await reloadStores(store.id);
      if (message) setNotice(message);
    } catch (requestError) {
      setError(describeTikTokError(requestError, "TikTok request failed"));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (!store || !canManage || busy) return;
    if (!window.confirm("Disconnect the entire TikTok account from this store? Campaign refresh and TikTok event sharing will stop. Your historical reports stay available. You can then connect a different login.")) return;
    setBusy("disconnect"); setError(null); setNotice(null);
    try {
      await disconnectProvider(store.id, "tiktok");
      setDisconnectedStoreId(store.id);
      setAssets(null); setAdvertiserIds([]); setCatalogIds([]); setBusinessCenterId(""); setManageOpen(false);
      setNotice("TikTok account disconnected. Connect again to use a different login. If TikTok remembers your old login, switch accounts on its sign-in page.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to disconnect TikTok");
      return;
    } finally { setBusy(null); }
    // A refresh failure must not undo the committed disconnected state.
    await Promise.allSettled([status.reload(), sharingSetup.reload(), reloadStores(store.id)]);
  }

  async function connect() {
    if (!store || effectiveConnectBlockedReason || connectChecking) return;
    setBusy("connect");
    setError(null);
    try {
      await openProviderAuthorization(() => beginProviderInstall(store.id, "tiktok"));
      setBusy(null);
    } catch (requestError) {
      setBusy(null);
      setError(describeTikTokError(requestError, "Unable to start TikTok authorization"));
    }
  }

  async function discover() {
    if (!store) return;
    setBusy("assets");
    setError(null);
    try {
      const result = await getTikTokAssets(store.id);
      setAssets(result);
      if (!businessCenterId && result.businessCenters.length === 1) setBusinessCenterId(result.businessCenters[0]!.id);
    } catch (requestError) {
      setError(describeTikTokError(requestError, "Unable to discover TikTok assets"));
    } finally {
      setBusy(null);
    }
  }

  async function saveAssets() {
    if (!store) return;
    await action(
      "configure",
      async () => {
        await configureTikTok(store.id, { businessCenterId: businessCenterId || null, advertiserIds });
        await configureTikTokCatalogs(store.id, catalogIds);
      },
      "Ad account selection saved. You can now select the pixel below.",
    );
  }

  async function syncAll() {
    if (!store) return;
    await action(
      "sync",
      async () => {
        await syncProviderHierarchy(store.id, "tiktok");
        if (status.data?.selectedCatalogIds.length || catalogIds.length) await syncProviderCatalogs(store.id, "tiktok");
        await syncProviderInsights(store.id, "tiktok", 35);
        await resolveProviderMappings(store.id, "tiktok");
      },
      "TikTok data and Shopify product mappings are up to date.",
    );
  }

  const savedAccountIds = status.data?.selectedAdvertiserIds ?? [];
  const accountSelectionSaved = JSON.stringify([...advertiserIds].sort()) === JSON.stringify([...savedAccountIds].sort());
  const hasAccounts = Boolean(status.data?.selectedAdvertiserIds.length);
  const pixel = sharingSetup.data?.items.find(item => item.provider === "TIKTOK" && item.status === "ACTIVE");
  const pixelMode = pixel?.configJson?.deliveryMode ?? "LIVE";
  const needsReconnect = connected && (status.data?.status ?? store?.tiktokConnection?.status) === "REAUTH_REQUIRED";
  return (
    <section id="tiktok-integration" className={styles.card} aria-label="TikTok connection">
      <div className={styles.cardHeader}>
        <div className={styles.identity}><span className={`${styles.logo} ${styles.logoBrand}`} aria-hidden="true"><Image src="/brand/providers/tiktok.svg" width={24} height={24} alt="" /></span><div><h2>TikTok</h2><p>TikTok ads and store events</p></div></div>
        <StatusBadge status={needsReconnect ? "Reconnect required" : connected ? hasAccounts ? "Connected" : "Finish setup" : "Not connected"} tone={needsReconnect ? "warn" : connected && hasAccounts ? "good" : "neutral"} />
      </div>
      {status.loading && !status.data ? <p role="status">Checking your TikTok connection…</p> : null}
      {status.error ? <StatePanel tone="error" title="We couldn’t check TikTok." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Try again</button>} /> : null}
      {error ? <StatePanel tone="error" title="TikTok needs attention." description={error} /> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      {!connected ? <>
        <p>Connect your account, choose this store’s ad account, then select its pixel. No tokens or technical IDs to copy.</p>
        {effectiveConnectBlockedReason ? <p className={styles.notice}>{effectiveConnectBlockedReason}</p> : null}
        <MerchantAction title="Sign in with the account that manages your ads" steps={["Continue to TikTok and sign in.", "Approve the requested reporting access. You’ll choose the ad account and pixel when you return."]} after="This card will show your account selection step.">
          {canManage ? <button className="primary-button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{busy === "connect" ? "Opening TikTok…" : connectChecking ? "Checking access…" : "Connect TikTok"}</button> : <p>Ask a store owner or admin to connect TikTok.</p>}
        </MerchantAction>
      </> : <>
        <p>{status.data?.selectedAdvertiserIds.length ? `${status.data.selectedAdvertiserIds.length} selected ad account${status.data.selectedAdvertiserIds.length === 1 ? "" : "s"}` : "Choose the ad account used by this store"}</p>
        {hasAccounts && billing.data?.accessActive ? sharingSetup.error ? <p className={styles.notice}>We couldn’t check the pixel selection. <button className="secondary-button" onClick={() => void sharingSetup.reload()}>Try again</button></p> : sharingSetup.loading && !sharingSetup.data ? <p role="status">Checking pixel setup…</p> : !pixel ? <p className={styles.notice}>Your ad account is connected. Finish setup below to choose the pixel for store events.</p> : pixelMode === "SHADOW" ? <p className={styles.notice}>Pixel selected · Preview only. Review sharing below to enable live events.</p> : pixelMode === "PAUSED" ? <p className={styles.notice}>Event sharing is paused. You can review and resume it below.</p> : <p className={styles.muted}>Live event sharing is enabled. <Link href="/app/events">View delivery results</Link></p> : null}
        {needsReconnect ? <MerchantAction title="Restore your TikTok access" steps={["Reconnect using the login that manages your store’s ad account.", "Approve access and return to Metrico."]} after="Metrico will check the connection again.">{canManage ? <button className="primary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Reconnect TikTok</button> : <p>Ask a store owner or admin to reconnect.</p>}</MerchantAction> : null}
        {canManage ? <div className={styles.actions}><button className={hasAccounts ? "secondary-button" : "primary-button"} disabled={Boolean(busy)} onClick={() => { setManageOpen(!manageOpen); if (!assets && !hasAccounts) void discover(); }}>{manageOpen ? "Close setup" : hasAccounts ? !pixel ? "Finish setup" : pixelMode !== "LIVE" ? "Review sharing" : "Manage connection" : "Choose ad account"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect TikTok account"}</button></div> : <p className={styles.muted}>Only a store owner or admin can change this connection.</p>}
        {manageOpen && canManage ? <div className={styles.fields}>
          <h3>1. Choose your ad account</h3>
          <p className={styles.muted}>Use the account that runs ads for this Shopify store. Catalogs are optional.</p>
          <button className="secondary-button" disabled={Boolean(busy)} onClick={() => void discover()}>{busy === "assets" ? "Loading accounts…" : assets ? "Refresh available accounts" : "Choose or change accounts"}</button>
          {assets ? <div className={styles.fields}>
            {assets.businessCenters.length ? <label className={styles.field}><span>Business Center (optional)</span><select aria-label="TikTok business center" value={businessCenterId} onChange={e => setBusinessCenterId(e.target.value)}><option value="">No Business Center selected</option>{assets.businessCenters.map(b => <option value={b.id} key={b.id}>{b.name}</option>)}</select></label> : null}
            <fieldset className={styles.fields}><legend>Ad accounts</legend>
              {assets.advertisers.length ? assets.advertisers.map(account => <CheckRow key={account.advertiserId} checked={advertiserIds.includes(account.advertiserId)} label={`${account.name}${account.currency ? ` · ${account.currency}` : ""}`} onChange={checked => setAdvertiserIds(current => checked ? [...new Set([...current, account.advertiserId])] : current.filter(id => id !== account.advertiserId))} />) : <MerchantAction title="Give this login access to the ad account" steps={["Open TikTok Business Center and check that this login can access the store’s ad account.", "Return here and refresh available accounts."]} after="The account will appear by name when it is accessible." />}
            </fieldset>
            <TrackingDisclosure title="Product catalog (optional)"><p className={styles.muted}>Select a catalog only if you use it with this store’s ads. You can share purchases without a catalog.</p>{assets.catalogs.length ? assets.catalogs.map(catalog => <CheckRow key={catalogId(catalog)} checked={catalogIds.includes(catalogId(catalog))} label={catalog.name} onChange={checked => setCatalogIds(current => checked ? [...new Set([...current, catalogId(catalog)])] : current.filter(id => id !== catalogId(catalog)))} />) : <p>No accessible catalogs. You can continue without one.</p>}</TrackingDisclosure>
            <button className="primary-button" disabled={Boolean(busy) || !advertiserIds.length} onClick={() => void saveAssets()}>{busy === "configure" ? "Saving…" : "Save ad account selection"}</button>
          </div> : null}
          {hasAccounts && accountSelectionSaved ? <><h3>2. Choose the pixel for store events</h3><ChannelSharingSetup key={`TIKTOK:${store?.id}:${savedAccountIds.join(",")}`} provider="TIKTOK" onChange={sharingSetup.reload} /></> : <p className={styles.muted}>After saving the ad account, the pixel selection appears here.</p>}
          <TrackingDisclosure title="Campaign reporting setup (optional)"><MerchantAction optional title="Add campaign tracking to your ads" steps={["Use the automatic setup below when the channel allows it, or follow the manual URL instructions.", "Review the preview before applying changes to ads."]} after="Metrico can recognize the available campaign details on later visits. This does not prove that an ad caused a purchase." /><TikTokTrackingPanel /></TrackingDisclosure>
          <TrackingDisclosure title="Connection details and report refresh"><p className={styles.muted}>Last report refresh: {relativeTime(status.data?.lastSyncedAt)}</p><div className={styles.actions}><button className="secondary-button" disabled={Boolean(busy) || !hasAccounts} onClick={() => void syncAll()}>{busy === "sync" ? "Refreshing…" : "Refresh campaign reports"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Update account access</button></div><p className={styles.muted}>Need access to another ad account? Choose Update account access and approve it in TikTok. To use a different login, choose Disconnect TikTok account first.</p></TrackingDisclosure>
        </div> : null}
      </>}
    </section>
  );
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange(checked: boolean): void }) {
  return <label className={styles.check}><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span>{label}</span></label>;
}
