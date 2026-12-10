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
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { SourceCard } from "@/modules/connections/SourceCard";
import { SourceSteps, type SourceStep } from "@/modules/connections/SourceSteps";
import { plainError } from "@/modules/connections/plain-error";
import { relativeTime } from "@/shared/lib/format";
import { TikTokTrackingPanel } from "./TikTokTrackingPanel";
import Link from "next/link";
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
      setError(plainError(requestError, "TikTok could not complete that."));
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
      setError(plainError(requestError, "TikTok could not be disconnected."));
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
      setError(plainError(requestError, "TikTok could not be opened."));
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
      setError(plainError(requestError, "Your TikTok accounts could not be loaded."));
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
  const pixelLive = Boolean(pixel) && pixelMode === "LIVE";
  const needsReconnect = connected && (status.data?.status ?? store?.tiktokConnection?.status) === "REAUTH_REQUIRED";
  const synced = Boolean(status.data?.lastSyncedAt);
  const done = [connected && !needsReconnect, hasAccounts && pixelLive, hasAccounts && pixelLive && synced];
  const current = done.findIndex((d) => !d);
  const stateOf = (i: number): "done" | "current" | "later" => (done[i] ? "done" : i === current ? "current" : "later");
  const steps: SourceStep[] = [
    { id: "connect", title: "Connect your TikTok account", summary: "Connected", state: stateOf(0), body: !connected ? (
      <>
        <p>Connect your account, then choose this store’s ad account and pixel.</p>
        {effectiveConnectBlockedReason ? <p className={styles.notice}>{effectiveConnectBlockedReason}</p> : null}
        <MerchantAction title="Sign in with the account that manages your ads" steps={["Continue to TikTok and sign in.", "Approve the requested reporting access. You’ll choose the ad account and pixel when you return."]} after="This card will show your account selection step.">
          {canManage ? <button className="primary-button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{busy === "connect" ? "Opening TikTok…" : connectChecking ? "Checking access…" : "Connect TikTok"}</button> : <p>Ask a store owner or admin to connect TikTok.</p>}
        </MerchantAction>
      </>
    ) : (
      <>
        {needsReconnect ? <MerchantAction title="Restore your TikTok access" steps={["Reconnect using the login that manages your store’s ad account.", "Approve access and return to Metrico."]} after="Metrico will check the connection again.">{canManage ? <button className="primary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Reconnect TikTok</button> : <p>Ask a store owner or admin to reconnect.</p>}</MerchantAction> : <p className="mx-note" style={{ margin: 0 }}>TikTok is connected.</p>}
      </>
    ) },
    { id: "choose", title: "Choose your ad account and pixel", summary: hasAccounts ? `${savedAccountIds.length} ad account${savedAccountIds.length === 1 ? "" : "s"}, pixel live` : "Ad account and pixel chosen", state: stateOf(1), body: !connected ? <p className="mx-note" style={{ margin: 0 }}>Connect your TikTok account first.</p> : (
      <>
        <p>{hasAccounts ? `${savedAccountIds.length} selected ad account${savedAccountIds.length === 1 ? "" : "s"}` : "Choose the ad account used by this store."}</p>
        {canManage ? <div className={styles.actions}><button className={hasAccounts ? "secondary-button" : "primary-button"} disabled={Boolean(busy)} onClick={() => { setManageOpen(!manageOpen); if (!assets && !hasAccounts) void discover(); }}>{manageOpen ? "Close" : hasAccounts ? "Change ad account" : "Choose ad account"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect TikTok account"}</button></div> : <p className={styles.muted}>Only a store owner or admin can change this connection.</p>}
        {manageOpen && canManage ? <div className={styles.fields}>
          <h3>Choose your ad account</h3>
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
        </div> : null}
        {hasAccounts ? (accountSelectionSaved ? <ChannelSharingSetup key={`TIKTOK:${store?.id}:${savedAccountIds.join(",")}`} provider="TIKTOK" onChange={sharingSetup.reload} /> : <p className={styles.muted}>Save the ad account first, then the pixel selection appears here.</p>) : <p className={styles.muted}>After saving the ad account, the pixel selection appears here.</p>}
      </>
    ) },
    { id: "health", title: "Check event delivery", summary: status.data?.lastSyncedAt ? `Reports refreshed ${relativeTime(status.data.lastSyncedAt)}` : null, state: stateOf(2), body: !hasAccounts ? <p className="mx-note" style={{ margin: 0 }}>Choose an ad account first.</p> : (
      <div className={styles.fields}>
        {hasAccounts && billing.data?.accessActive && sharingSetup.error ? <p className={styles.notice}>We couldn’t check the pixel selection. <button className="secondary-button" onClick={() => void sharingSetup.reload()}>Try again</button></p> : null}
        <p>{!pixel ? "No pixel is chosen yet, so no store events are shared with TikTok." : pixelMode === "SHADOW" ? "Pixel chosen · Preview only. Turn on live sharing in the previous step to send events." : pixelMode === "PAUSED" ? "Sharing is paused. You can resume it in the previous step." : "Live event sharing is on."} {pixel ? <Link href="/app/events">View delivery results</Link> : null}</p>
        <p className={styles.muted}>{synced ? "Metrico has read campaign reports from this ad account." : "Metrico has not read any campaign reports yet. Refresh them below, or wait for the next automatic refresh."}</p>
        <TrackingDisclosure title="Campaign reporting setup (optional)"><MerchantAction optional title="Add campaign tracking to your ads" steps={["Use the automatic setup below when the channel allows it, or follow the manual URL instructions.", "Review the preview before applying changes to ads."]} after="Metrico can recognize the available campaign details on later visits. This does not prove that an ad caused a purchase." /><TikTokTrackingPanel /></TrackingDisclosure>
        <TrackingDisclosure title="Connection details and report refresh"><p className={styles.muted}>Last report refresh: {relativeTime(status.data?.lastSyncedAt)}</p><div className={styles.actions}><button className="secondary-button" disabled={Boolean(busy) || !hasAccounts} onClick={() => void syncAll()}>{busy === "sync" ? "Refreshing…" : "Refresh campaign reports"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Update account access</button></div><p className={styles.muted}>Need access to another ad account? Choose Update account access and approve it in TikTok. To use a different login, choose Disconnect TikTok account first.</p></TrackingDisclosure>
      </div>
    ) },
  ];
  return (
    <SourceCard
      id="tiktok-integration"
      ariaLabel="TikTok connection"
      logo="/brand/providers/tiktok.svg"
      channel="tiktok"
      name="TikTok"
      reads="Ad spend and performance, and store events shared with TikTok."
      badges={[needsReconnect ? { label: "Reconnect needed", tone: "warning" } : connected ? hasAccounts ? { label: "Connected", tone: "success" } : { label: "Finish setup", tone: "warning" } : { label: "Not connected", tone: "neutral" }]}
      lastSynced={connected ? (status.data?.lastSyncedAt ? relativeTime(status.data.lastSyncedAt) : null) : undefined}
    >
      {status.loading && !status.data ? <p role="status">Checking your TikTok connection…</p> : null}
      {status.error ? <StatePanel tone="error" title="We couldn’t check TikTok." description="Metrico could not read your TikTok connection. Try again, or contact support if it keeps happening." action={<button className="secondary-button" onClick={() => void status.reload()}>Try again</button>} /> : null}
      {error ? <StatePanel tone="error" title="TikTok needs attention." description={error} /> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      <SourceSteps label="TikTok setup" steps={steps} />
    </SourceCard>
  );
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange(checked: boolean): void }) {
  return <label className={styles.check}><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span>{label}</span></label>;
}
