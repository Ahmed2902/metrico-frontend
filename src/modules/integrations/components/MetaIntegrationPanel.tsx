"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  beginProviderInstall,
  disconnectProvider,
  configureMeta,
  configureMetaCatalogs,
  getMetaAssets,
  resolveProviderMappings,
  syncProviderCatalogs,
  syncProviderHierarchy,
  syncProviderInsights,
} from "@/modules/advertising/advertising.api";
import type { MetaAssets, MetaStatus } from "@/modules/advertising/advertising.types";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { relativeTime } from "@/shared/lib/format";
import { MetaTrackingPanel } from "./MetaTrackingPanel";
import Link from "next/link";
import Image from "next/image";
import { getBillingState } from "@/modules/billing/billing.api";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getConversionDestinations } from "@/modules/conversions/conversions.api";
import { ChannelSharingSetup } from "@/modules/conversions/ChannelSharingSetup";
import { MerchantAction, TrackingDisclosure } from "./TrackingWorkspace";
import styles from "../tracking-workspace.module.css";
import { useGoogleAdsChannelBlock } from "../useGoogleAdsChannelBlock";

export function MetaIntegrationPanel({
  oauthConnected = false,
  connectBlockedReason,
}: {
  oauthConnected?: boolean;
  connectBlockedReason?: string | null;
}) {
  const { store, reloadStores } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const status = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null, oauthConnected ? 1 : 0);
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const sharingSetup = useApiResource(store && billing.data?.accessActive && status.data?.configured === true ? `conversion-destinations:${store.id}` : null, () => getConversionDestinations(store!.id));
  const [assets, setAssets] = useState<MetaAssets | null>(null);
  const [businessId, setBusinessId] = useState("");
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [catalogIds, setCatalogIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(oauthConnected);
  const [disconnectedStoreId, setDisconnectedStoreId] = useState<string | null>(null);

  useEffect(() => {
    if (!status.data) return;
    setBusinessId(status.data.connection?.metaBusinessId ?? "");
    setAccountIds(status.data.adAccounts.map((account) => account.metaAccountId));
    setCatalogIds(status.data.catalogs.map((catalog) => catalog.metaCatalogId));
  }, [status.data]);

  useEffect(() => {
    const openLinkedSetup = () => { if (window.location.hash === "#meta-integration" || window.location.hash === "#meta") setManageOpen(true); };
    openLinkedSetup(); window.addEventListener("hashchange", openLinkedSetup);
    return () => window.removeEventListener("hashchange", openLinkedSetup);
  }, []);

  const connected = disconnectedStoreId !== store?.id && (status.data ? (status.data.connected || status.data.status === "REAUTH_REQUIRED") : store?.metaConnection?.status === "ACTIVE" || store?.metaConnection?.status === "REAUTH_REQUIRED");
  const googleChannel = useGoogleAdsChannelBlock("Meta", connected);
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
      setError(requestError instanceof Error ? requestError.message : "Meta request failed");
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (!store || !canManage || busy) return;
    if (!window.confirm("Disconnect the entire Meta account from this store? Campaign refresh and Meta event sharing will stop. Your historical reports stay available. You can then connect a different login.")) return;
    setBusy("disconnect"); setError(null); setNotice(null);
    try {
      await disconnectProvider(store.id, "meta");
      setDisconnectedStoreId(store.id);
      setAssets(null); setAccountIds([]); setCatalogIds([]); setBusinessId(""); setManageOpen(false);
      setNotice("Meta account disconnected. Connect again to use a different login. If Meta remembers your old login, switch accounts on its sign-in page.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to disconnect Meta");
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
      await openProviderAuthorization(() => beginProviderInstall(store.id, "meta"));
      setBusy(null);
    } catch (requestError) {
      setBusy(null);
      setError(requestError instanceof Error ? requestError.message : "Unable to start Meta authorization");
    }
  }

  async function discover() {
    if (!store) return;
    setBusy("assets");
    setError(null);
    try {
      const result = await getMetaAssets(store.id);
      setAssets(result);
      if (!businessId && result.businesses.length === 1) setBusinessId(result.businesses[0]!.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to discover Meta assets");
    } finally {
      setBusy(null);
    }
  }

  async function saveAssets() {
    if (!store) return;
    await action(
      "configure",
      async () => {
        await configureMeta(store.id, { metaBusinessId: businessId || null, adAccountIds: accountIds });
        const hadCatalogSelection = Boolean(status.data?.catalogs.length);
        if (catalogIds.length > 0 || hadCatalogSelection) {
          await configureMetaCatalogs(store.id, catalogIds);
        }
      },
      "Ad account selection saved. You can now select the pixel below.",
    );
  }

  async function syncAll() {
    if (!store) return;
    await action(
      "sync",
      async () => {
        await syncProviderHierarchy(store.id, "meta");
        if (status.data?.catalogs.length || catalogIds.length) await syncProviderCatalogs(store.id, "meta");
        await syncProviderInsights(store.id, "meta", 35);
        await resolveProviderMappings(store.id, "meta");
      },
      "Meta data and Shopify product mappings are up to date.",
    );
  }

  const savedAccountIds = status.data?.adAccounts.map(a => a.metaAccountId) ?? [];
  const accountSelectionSaved = JSON.stringify([...accountIds].sort()) === JSON.stringify([...savedAccountIds].sort());
  const hasAccounts = status.data?.configured === true;
  const pixel = sharingSetup.data?.items.find(item => item.provider === "META" && item.status === "ACTIVE");
  const pixelMode = pixel?.configJson?.deliveryMode ?? "LIVE";
  const needsReconnect = connected && (status.data?.status ?? store?.metaConnection?.status) === "REAUTH_REQUIRED";
  return (
    <section id="meta-integration" className={styles.card} aria-label="Meta connection">
      <div className={styles.cardHeader}>
        <div className={styles.identity}><span className={`${styles.logo} ${styles.logoBrand}`} aria-hidden="true"><Image src="/brand/providers/meta.svg" width={24} height={24} alt="" /></span><div><h2>Meta</h2><p>Facebook and Instagram ads</p></div></div>
        <StatusBadge status={needsReconnect ? "Reconnect required" : connected ? hasAccounts ? "Connected" : "Finish setup" : "Not connected"} tone={needsReconnect ? "warn" : connected && hasAccounts ? "good" : "neutral"} />
      </div>
      {status.loading && !status.data ? <p role="status">Checking your Meta connection…</p> : null}
      {status.error ? <StatePanel tone="error" title="We couldn’t check Meta." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Try again</button>} /> : null}
      {error ? <StatePanel tone="error" title="Meta needs attention." description={error} /> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      <aside className={styles.notice} aria-label="Meta manual onboarding">
        <strong>Meta connections are manually onboarded</strong>
        <p>Contact Metrico support with the Facebook profile you use to manage your ads. We’ll send an invitation to test the Metrico Meta app. Accept it before connecting.</p>
        <TrackingDisclosure title="How to accept your Meta invitation">
          <ol>
            <li>Log into Facebook with the account that received your invitation, such as your Metrico Test account.</li>
            <li>Open Settings &amp; Privacy → Settings.</li>
            <li>Select Apps and Websites in the sidebar.</li>
            <li>Look for Pending App Requests or Tester Invitations.</li>
            <li>Find metrico and click Accept.</li>
          </ol>
          <p>If the invitation is not shown there, open the invitation from your Facebook notifications or check App Requests in Meta for Developers. Facebook’s layout can vary.</p>
          <p>Your Facebook profile also needs access to your ad account and dataset. Accepting this invitation grants app testing access; it does not grant access to business assets.</p>
        </TrackingDisclosure>
      </aside>
      {!connected ? <>
        <p>Connect your account, choose this store’s ad account, then select its pixel.</p>
        {effectiveConnectBlockedReason ? <p className={styles.notice}>{effectiveConnectBlockedReason}</p> : null}
        <MerchantAction title="Sign in with the account that manages your ads" steps={["Continue to Meta and sign in.", "Approve the requested reporting access. You’ll choose the ad account and pixel when you return."]} after="This card will show your account selection step.">
          {canManage ? <button className="primary-button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{busy === "connect" ? "Opening Meta…" : connectChecking ? "Checking access…" : "Connect Meta"}</button> : <p>Ask a store owner or admin to connect Meta.</p>}
        </MerchantAction>
      </> : <>
        <p>{status.data?.adAccounts.map(a => a.name).join(", ") || "Choose the ad account used by this store"}</p>
        {hasAccounts && billing.data?.accessActive ? sharingSetup.error ? <p className={styles.notice}>We couldn’t check the pixel selection. <button className="secondary-button" onClick={() => void sharingSetup.reload()}>Try again</button></p> : sharingSetup.loading && !sharingSetup.data ? <p role="status">Checking pixel setup…</p> : !pixel ? <p className={styles.notice}>Your ad account is connected. Finish setup below to choose the pixel for store events.</p> : pixelMode === "SHADOW" ? <p className={styles.notice}>Pixel selected · Preview only. Review sharing below to enable live events.</p> : pixelMode === "PAUSED" ? <p className={styles.notice}>Event sharing is paused. You can review and resume it below.</p> : <p className={styles.muted}>Live event sharing is enabled. <Link href="/app/events">View delivery results</Link></p> : null}
        {needsReconnect ? <MerchantAction title="Restore your Meta access" steps={["Reconnect using the login that manages your store’s ad account.", "Approve access and return to Metrico."]} after="Metrico will check the connection again.">{canManage ? <button className="primary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Reconnect Meta</button> : <p>Ask a store owner or admin to reconnect.</p>}</MerchantAction> : null}
        {canManage ? <div className={styles.actions}><button className={hasAccounts ? "secondary-button" : "primary-button"} disabled={Boolean(busy)} onClick={() => { setManageOpen(!manageOpen); if (!assets && !hasAccounts) void discover(); }}>{manageOpen ? "Close setup" : hasAccounts ? !pixel ? "Finish setup" : pixelMode !== "LIVE" ? "Review sharing" : "Manage connection" : "Choose ad account"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect Meta account"}</button></div> : <p className={styles.muted}>Only a store owner or admin can change this connection.</p>}
        {manageOpen && canManage ? <div className={styles.fields}>
          <h3>1. Choose your ad account</h3>
          <p className={styles.muted}>Use the account that runs ads for this Shopify store. Catalogs are optional.</p>
          <button className="secondary-button" disabled={Boolean(busy)} onClick={() => void discover()}>{busy === "assets" ? "Loading accounts…" : assets ? "Refresh available accounts" : "Choose or change accounts"}</button>
          {assets ? <div className={styles.fields}>
            {assets.businesses.length ? <label className={styles.field}><span>Business (optional)</span><select aria-label="Meta business" value={businessId} onChange={e => setBusinessId(e.target.value)}><option value="">No business selected</option>{assets.businesses.map(b => <option value={b.id} key={b.id}>{b.name ?? b.id}</option>)}</select></label> : null}
            <fieldset className={styles.fields}><legend>Ad accounts</legend>
              {assets.adAccounts.length ? assets.adAccounts.map(account => <CheckRow key={account.id} checked={accountIds.includes(account.id)} label={`${account.name}${account.currency ? ` · ${account.currency}` : ""}`} onChange={checked => setAccountIds(current => checked ? [...new Set([...current, account.id])] : current.filter(id => id !== account.id))} />) : <MerchantAction title="Give this login access to the ad account" steps={["Open Meta business settings and check that this login can access the store’s ad account.", "Return here and refresh available accounts."]} after="The account will appear by name when it is accessible." />}
            </fieldset>
            <TrackingDisclosure title="Product catalog (optional)"><p className={styles.muted}>Select a catalog only if you use it with this store’s ads. You can share purchases without a catalog.</p>{assets.catalogs.length ? assets.catalogs.map(catalog => <CheckRow key={catalog.id} checked={catalogIds.includes(catalog.id)} label={catalog.name} onChange={checked => setCatalogIds(current => checked ? [...new Set([...current, catalog.id])] : current.filter(id => id !== catalog.id))} />) : <p>No accessible catalogs. You can continue without one.</p>}</TrackingDisclosure>
            <button className="primary-button" disabled={Boolean(busy) || !accountIds.length} onClick={() => void saveAssets()}>{busy === "configure" ? "Saving…" : "Save ad account selection"}</button>
          </div> : null}
          {hasAccounts && accountSelectionSaved ? <><h3>2. Choose the pixel for store events</h3><ChannelSharingSetup key={`META:${store?.id}:${savedAccountIds.join(",")}`} provider="META" onChange={sharingSetup.reload} /></> : <p className={styles.muted}>After saving the ad account, the pixel selection appears here.</p>}
          <TrackingDisclosure title="Campaign reporting setup (optional)"><MerchantAction optional title="Add campaign tracking to your ads" steps={["Use the automatic setup below when the channel allows it, or follow the manual URL instructions.", "Review the preview before applying changes to ads."]} after="Metrico can recognize the available campaign details on later visits. This does not prove that an ad caused a purchase." /><MetaTrackingPanel /></TrackingDisclosure>
          <TrackingDisclosure title="Connection details and report refresh"><p className={styles.muted}>Last report refresh: {relativeTime(status.data?.connection?.lastSyncedAt)}</p><div className={styles.actions}><button className="secondary-button" disabled={Boolean(busy) || !hasAccounts} onClick={() => void syncAll()}>{busy === "sync" ? "Refreshing…" : "Refresh campaign reports"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Update account access</button></div><p className={styles.muted}>Need access to another ad account? Choose Update account access and approve it in Meta. To use a different login, choose Disconnect Meta account first.</p></TrackingDisclosure>
        </div> : null}
      </>}
    </section>
  );
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange(checked: boolean): void }) {
  return <label className={styles.check}><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span>{label}</span></label>;
}
