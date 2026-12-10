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
import { useApiResource } from "@/shared/hooks/useApiResource";
import { getBillingState } from "@/modules/billing/billing.api";
import { getConversionDestinations } from "@/modules/conversions/conversions.api";
import { ChannelSharingSetup } from "@/modules/conversions/ChannelSharingSetup";
import Link from "next/link";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { plainError } from "@/modules/connections/plain-error";
import { SourceCard } from "@/modules/connections/SourceCard";
import { SourceSteps, type SourceStep } from "@/modules/connections/SourceSteps";
import { relativeTime } from "@/shared/lib/format";
import { MetaTrackingPanel } from "./MetaTrackingPanel";
import { MerchantAction, TrackingDisclosure } from "./TrackingWorkspace";
import styles from "../tracking-workspace.module.css";
import { useGoogleAdsChannelBlock } from "../useGoogleAdsChannelBlock";

/** Step 1 of the Meta setup, given by the beta access card: whether it is done, a word on how, and its body (which is handed the Connect Meta button). Absent when there is no tester gate. */
export type MetaRequestStep = { done: boolean; summary: string | null; render: (connectAction: React.ReactNode) => React.ReactNode; /** Shown at the top of the connect step: what to do in Meta before signing in. */ beforeConnect?: React.ReactNode };

export function MetaIntegrationPanel({
  oauthConnected = false,
  connectBlockedReason,
  request = null,
}: {
  oauthConnected?: boolean;
  connectBlockedReason?: string | null;
  request?: MetaRequestStep | null;
}) {
  const { store, reloadStores } = useSession();
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const status = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null, oauthConnected ? 1 : 0);
  const billing = useApiResource(store ? `billing:${store.id}` : null, () => getBillingState(store!.id));
  const sharingSetup = useApiResource(store && billing.data?.accessActive && status.data?.configured === true ? `conversion-destinations:${store.id}:META` : null, () => getConversionDestinations(store!.id, ["META"]));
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
      setError(plainError(requestError, "Meta could not complete that."));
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
      setError(plainError(requestError, "Meta could not be disconnected."));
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
      setError(plainError(requestError, "Meta could not be opened."));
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
      setError(plainError(requestError, "Your Meta accounts could not be loaded."));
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
      "Ad account saved. Metrico will start reading its campaign reports.",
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

  const hasAccounts = status.data?.configured === true;
  const savedAccountIds = status.data?.adAccounts.map(a => a.metaAccountId) ?? [];
  const accountSelectionSaved = JSON.stringify([...accountIds].sort()) === JSON.stringify([...savedAccountIds].sort());
  const pixel = sharingSetup.data?.items.find(item => item.provider === "META" && item.status === "ACTIVE");
  const pixelMode = pixel?.configJson?.deliveryMode ?? "LIVE";
  const pixelLive = Boolean(pixel) && pixelMode === "LIVE";
  const needsReconnect = connected && (status.data?.status ?? store?.metaConnection?.status) === "REAUTH_REQUIRED";
  const accountNames = status.data?.adAccounts.map(a => a.name).join(", ") ?? "";
  const connectButton = canManage ? <button className="secondary-button" type="button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{busy === "connect" ? "Opening Meta…" : connectChecking ? "Checking access…" : "Connect Meta"}</button> : <p className="mx-note" style={{ margin: 0 }}>Ask a store owner or admin to connect Meta.</p>;
  const synced = Boolean(status.data?.connection?.lastSyncedAt);
  const done = [request ? request.done : true, connected && !needsReconnect, hasAccounts && pixelLive, hasAccounts && pixelLive && synced];
  const current = done.findIndex((d) => !d);
  const stateOf = (i: number): "done" | "current" | "later" => (done[i] ? "done" : i === current ? "current" : "later");
  const connectStep = (
    <>
      {request?.beforeConnect}
        <p>Connect your account, then choose this store’s ad account and pixel.</p>
        {effectiveConnectBlockedReason ? <p className={styles.notice}>{effectiveConnectBlockedReason}</p> : null}
        <MerchantAction title="Sign in with the account that manages your ads" steps={["Continue to Meta and sign in.", "Approve the requested reporting access. You’ll choose the ad account and pixel when you return."]} after="This card will show your account selection step.">
          {canManage ? <button className="primary-button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{busy === "connect" ? "Opening Meta…" : connectChecking ? "Checking access…" : "Connect Meta"}</button> : <p>Ask a store owner or admin to connect Meta.</p>}
        </MerchantAction>
    </>
  );
  const steps: SourceStep[] = [
    ...(request ? [{ id: "request", title: "Request tester access", summary: request.summary, state: stateOf(0), body: request.render(connectButton) }] : []),
    { id: "connect", title: "Connect your Meta account", summary: "Connected", state: stateOf(1), body: !connected ? connectStep : (
      <>
        {needsReconnect ? <MerchantAction title="Restore your Meta access" steps={["Reconnect using the login that manages your store’s ad account.", "Approve access and return to Metrico."]} after="Metrico will check the connection again.">{canManage ? <button className="primary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Reconnect Meta</button> : <p>Ask a store owner or admin to reconnect.</p>}</MerchantAction> : null}
        {!needsReconnect ? <p className="mx-note" style={{ margin: 0 }}>Meta is connected.</p> : null}
      </>
    ) },
    { id: "choose", title: "Choose your ad account and pixel", summary: accountNames ? `${accountNames}, pixel live` : "Ad account and pixel chosen", state: stateOf(2), body: !connected ? <p className="mx-note" style={{ margin: 0 }}>Connect your Meta account first.</p> : (
      <>
        <p>{accountNames || "Choose the ad account used by this store."}</p>
        {canManage ? <div className={styles.actions}><button className={hasAccounts ? "secondary-button" : "primary-button"} disabled={Boolean(busy)} onClick={() => { setManageOpen(!manageOpen); if (!assets && !hasAccounts) void discover(); }}>{manageOpen ? "Close" : hasAccounts ? "Change ad account" : "Choose ad account"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect Meta account"}</button></div> : <p className={styles.muted}>Only a store owner or admin can change this connection.</p>}
        {manageOpen && canManage ? <div className={styles.fields}>
          <h3>Choose your ad account</h3>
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
        </div> : null}
        {hasAccounts ? (accountSelectionSaved ? <ChannelSharingSetup key={`META:${store?.id}:${savedAccountIds.join(",")}`} provider="META" onChange={sharingSetup.reload} /> : <p className={styles.muted}>Save the ad account first, then the pixel selection appears here.</p>) : <p className={styles.muted}>After saving the ad account, the pixel selection appears here.</p>}
      </>
    ) },
    { id: "health", title: "Check event delivery", summary: status.data?.connection?.lastSyncedAt ? `Reports refreshed ${relativeTime(status.data.connection.lastSyncedAt)}` : null, state: stateOf(3), body: !hasAccounts ? <p className="mx-note" style={{ margin: 0 }}>Choose an ad account first.</p> : (
      <div className={styles.fields}>
        <p>{!pixel ? "No pixel is chosen yet, so no purchases are shared with Meta." : pixelMode === "SHADOW" ? "Pixel chosen · Preview only. Turn on live sharing in the previous step to send purchases." : pixelMode === "PAUSED" ? "Sharing is paused. You can resume it in the previous step." : "Live purchase sharing is on."} {pixel ? <Link href="/app/events">View delivery results</Link> : null}</p>
        <p className={styles.muted}>{synced ? "Metrico has read campaign reports from this ad account." : "Metrico has not read any campaign reports yet. Refresh them below, or wait for the next automatic refresh."}</p>
          <TrackingDisclosure title="Campaign reporting setup (optional)"><MerchantAction optional title="Add campaign tracking to your ads" steps={["Use the automatic setup below when the channel allows it, or follow the manual URL instructions.", "Review the preview before applying changes to ads."]} after="Metrico can recognize the available campaign details on later visits. This does not prove that an ad caused a purchase." /><MetaTrackingPanel /></TrackingDisclosure>
          <TrackingDisclosure title="Connection details and report refresh"><p className={styles.muted}>Last report refresh: {relativeTime(status.data?.connection?.lastSyncedAt)}</p><div className={styles.actions}><button className="secondary-button" disabled={Boolean(busy) || !hasAccounts} onClick={() => void syncAll()}>{busy === "sync" ? "Refreshing…" : "Refresh campaign reports"}</button><button className="secondary-button" disabled={Boolean(busy)} onClick={() => void connect()}>Update account access</button></div><p className={styles.muted}>Need access to another ad account? Choose Update account access and approve it in Meta. To use a different login, choose Disconnect Meta account first.</p></TrackingDisclosure>
      </div>
    ) },
  ];
  return (
    <SourceCard
      id="meta-integration"
      ariaLabel="Meta connection"
      logo="/brand/providers/meta.svg"
      channel="meta"
      name="Meta"
      reads="Ad spend and performance, and Shopify purchases shared with Meta."
      badges={[needsReconnect ? { label: "Reconnect needed", tone: "warning" } : connected ? hasAccounts ? { label: "Connected", tone: "success" } : { label: "Finish setup", tone: "warning" } : { label: "Not connected", tone: "neutral" }, { label: "Beta", tone: "info" }]}
      lastSynced={connected ? (status.data?.connection?.lastSyncedAt ? relativeTime(status.data.connection.lastSyncedAt) : null) : undefined}
    >
      {status.loading && !status.data ? <p role="status">Checking your Meta connection…</p> : null}
      {status.error ? <StatePanel tone="error" title="We couldn’t check Meta." description="Metrico could not read your Meta connection. Try again, or contact support if it keeps happening." action={<button className="secondary-button" onClick={() => void status.reload()}>Try again</button>} /> : null}
      {error ? <StatePanel tone="error" title="Meta needs attention." description={error} /> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      <SourceSteps label="Meta setup" steps={steps} />
    </SourceCard>
  );
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange(checked: boolean): void }) {
  return <label className={styles.check}><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span>{label}</span></label>;
}
