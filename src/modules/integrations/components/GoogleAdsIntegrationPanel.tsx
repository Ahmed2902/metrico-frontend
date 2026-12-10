"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useEffect, useRef, useState } from "react";
import {
  beginGoogleAdsInstall,
  configureGoogleAds,
  disconnectGoogleAds,
  getGoogleAdsCustomers,
  getGoogleAdsStatus,
  syncGoogleAds,
} from "@/modules/advertising/advertising.api";
import type {
  GoogleAdsCustomer,
  GoogleAdsCustomers,
  GoogleAdsSyncMode,
  GoogleAdsSyncResult,
} from "@/modules/advertising/google-ads.types";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { SourceCard } from "@/modules/connections/SourceCard";
import { SourceSteps, type SourceStep } from "@/modules/connections/SourceSteps";
import { plainError, plainMessage } from "@/modules/connections/plain-error";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime } from "@/shared/lib/format";

function countsAsConnected(status: string | null | undefined) {
  return status === "ACTIVE" || status === "REAUTH_REQUIRED";
}

function customerLabel(customer: GoogleAdsCustomer) {
  const name = customer.descriptiveName || `Customer ${customer.customerId}`;
  const flags = [customer.currencyCode, customer.timeZone, customer.testAccount ? "Test account" : null]
    .filter(Boolean)
    .join(" · ");
  return flags ? `${name} · ${flags}` : name;
}

function syncFailureSummary(result: GoogleAdsSyncResult) {
  if (!result.failures.length) return null;
  const detail = plainMessage(result.failures[0]?.message, "One or more Google Ads reads failed.");
  return result.failures.length === 1 ? detail : `${detail} · ${result.failures.length} failures total`;
}

export function GoogleAdsIntegrationPanel({
  oauthConnected = false,
  oauthError,
}: {
  oauthConnected?: boolean;
  oauthError?: string;
}) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const canManage = store?.role === "OWNER" || store?.role === "ADMIN";
  const status = useApiResource(
    storeId ? `google-ads-status:${storeId}` : null,
    () => getGoogleAdsStatus(storeId!),
    oauthConnected ? 1 : 0,
  );
  const billing = useApiResource(
    storeId ? `billing:${storeId}` : null,
    () => getBillingState(storeId!),
  );
  const [customers, setCustomers] = useState<GoogleAdsCustomers | null>(null);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<GoogleAdsSyncResult | null>(null);
  // Google opens in another tab, so this tab is not told when the merchant finishes. After
  // starting authorization, re-read the connection status until it changes (or three minutes pass)
  // and whenever the merchant comes back to this tab.
  const [awaitingReturn, setAwaitingReturn] = useState(false);
  const reloadStatus = useRef(status.reload);
  reloadStatus.current = status.reload;
  const statusAtStart = useRef<string | null>(null);
  const returnedConnected = status.data?.status === "ACTIVE" && statusAtStart.current !== "ACTIVE";

  useEffect(() => {
    if (!awaitingReturn) return;
    if (returnedConnected) {
      setAwaitingReturn(false);
      setNotice("Google Ads is connected. Discover your accounts and select the ones to include.");
      return;
    }
    const poll = () => void reloadStatus.current();
    const interval = window.setInterval(poll, 4000);
    const stop = window.setTimeout(() => setAwaitingReturn(false), 180_000);
    const onVisible = () => { if (document.visibilityState === "visible") poll(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", poll);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stop);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", poll);
    };
  }, [awaitingReturn, returnedConnected]);

  useEffect(() => {
    setSelectedCustomerIds(status.data?.selectedCustomerIds ?? []);
  }, [status.data?.selectedCustomerIds]);

  if (!store) return null;

  const googleConnected = countsAsConnected(status.data?.status);
  const metaConnected = countsAsConnected(store.metaConnection?.status);
  const tiktokConnected = launchFeatures.tiktok && countsAsConnected(store.tiktokConnection?.status);
  const anotherProviderConnected = metaConnected || tiktokConnected;
  const entitlementPending = !googleConnected && anotherProviderConnected && !billing.data && billing.loading;
  const entitlementUnavailable = !googleConnected && anotherProviderConnected && !billing.data && Boolean(billing.error);
  const connectBlockedReason = billing.data?.entitlements.maxAdChannels === 1 && !googleConnected && anotherProviderConnected
    ? "Essentials includes one selected advertising provider. Another paid channel is already connected; Pro is required before Google Ads can be added as another channel."
    : null;
  const connectDisabled = busy !== null || entitlementPending || entitlementUnavailable || Boolean(connectBlockedReason);
  const active = status.data?.status === "ACTIVE";
  const reauthRequired = status.data?.status === "REAUTH_REQUIRED";
  const selectedCount = status.data?.selectedCustomerIds.length ?? 0;

  async function connect() {
    if (!canManage || connectBlockedReason || entitlementPending || entitlementUnavailable || busy) return;
    setBusy("connect");
    setError(null);
    setNotice(null);
    try {
      await openProviderAuthorization(() => beginGoogleAdsInstall(store.id));
      statusAtStart.current = status.data?.status ?? null;
      setNotice("Finish connecting in the Google tab. This page updates by itself when you return.");
      setAwaitingReturn(true);
      setBusy(null);
    } catch (requestError) {
      setError(plainError(requestError, "Google Ads could not be opened."));
      setBusy(null);
    }
  }

  async function discoverCustomers() {
    if (!canManage || !active || busy) return;
    setBusy("customers");
    setError(null);
    setNotice(null);
    try {
      const result = await getGoogleAdsCustomers(store.id);
      setCustomers(result);
      setSelectedCustomerIds(status.data?.selectedCustomerIds ?? []);
    } catch (requestError) {
      setError(plainError(requestError, "Your Google Ads accounts could not be loaded."));
    } finally {
      setBusy(null);
    }
  }

  async function saveSelection() {
    if (!canManage || !active || selectedCustomerIds.length === 0 || busy) return;
    setBusy("configure");
    setError(null);
    setNotice(null);
    try {
      await configureGoogleAds(store.id, selectedCustomerIds);
      await status.reload();
      setNotice("Google Ads account selection saved. Sync before relying on provider performance evidence.");
    } catch (requestError) {
      setError(plainError(requestError, "Your Google Ads account selection could not be saved."));
    } finally {
      setBusy(null);
    }
  }

  async function runSync(mode: GoogleAdsSyncMode) {
    if (!canManage || !active || selectedCount === 0 || busy) return;
    setBusy(`sync:${mode}`);
    setError(null);
    setNotice(null);
    setSyncResult(null);
    try {
      const result = await syncGoogleAds(store.id, mode);
      if ("status" in result) {
        setNotice(result.status === "COOLDOWN" ? `Please wait before requesting another sync${result.retryAt ? ` (available ${relativeTime(result.retryAt)})` : ""}.` : "Google Ads sync is queued. Refresh connection status to check completion.");
        await status.reload();
        return;
      }
      setSyncResult(result);
      await status.reload();
      setNotice(
        result.partial
          ? "Google Ads sync finished with warnings. Last successful sync remains unchanged until a clean run succeeds."
          : mode === "HISTORICAL"
            ? "Google Ads historical sync succeeded."
            : "Google Ads recent data sync succeeded.",
      );
    } catch (requestError) {
      await status.reload();
      setError(plainError(requestError, "Google Ads data could not be refreshed."));
    } finally {
      setBusy(null);
    }
  }

  async function disconnect() {
    if (!canManage || busy) return;
    const confirmed = window.confirm(
      "Disconnect Google Ads from Metrico? Google credentials and account selection will be cleared. Previously imported evidence remains subject to Metrico's normal data-retention rules.",
    );
    if (!confirmed) return;
    setBusy("disconnect");
    setError(null);
    setNotice(null);
    try {
      await disconnectGoogleAds(store.id);
      setCustomers(null);
      setSelectedCustomerIds([]);
      setSyncResult(null);
      await status.reload();
      setNotice("Google Ads disconnected. Metrico no longer has reusable Google Ads credentials for this store.");
    } catch (requestError) {
      setError(plainError(requestError, "Google Ads could not be disconnected."));
    } finally {
      setBusy(null);
    }
  }

  function toggleCustomer(customerId: string, checked: boolean) {
    setSelectedCustomerIds((current) => checked
      ? [...new Set([...current, customerId])]
      : current.filter((id) => id !== customerId));
  }

  const hasSelection = selectedCount > 0;
  const synced = Boolean(status.data?.lastSyncedAt);
  const lastFailed = status.data?.lastSyncStatus === "FAILED";
  const done = [googleConnected && !reauthRequired, active && hasSelection, active && hasSelection && synced && !lastFailed];
  const current = done.findIndex((d) => !d);
  const stateOf = (i: number): "done" | "current" | "later" => (done[i] ? "done" : i === current ? "current" : "later");
  const steps: SourceStep[] = [
    { id: "connect", title: "Connect your Google Ads account", summary: "Connected", state: stateOf(0), body: (
      <>
        {!status.loading && !googleConnected ? (
          <>
            <p>Authorize Google Ads with read-only access. This is a separate approval from signing in to Google, and Metrico never shows access tokens in your browser.</p>
            {entitlementPending ? <StatePanel eyebrow="PLAN CHECK" title="Checking your plan…" description="Metrico is checking whether this store can add another advertising channel." /> : null}
            {entitlementUnavailable ? <StatePanel tone="error" eyebrow="PLAN CHECK" title="We couldn’t check your plan." description="Metrico could not check whether this store can add another advertising channel. Try again, or contact support if it keeps happening." action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry plan check</button>} /> : null}
            {connectBlockedReason ? <StatePanel eyebrow="ESSENTIALS LIMIT" title="One advertising provider is already in use." description={connectBlockedReason} /> : null}
            {canManage ? <button className="primary-button" type="button" disabled={connectDisabled} onClick={() => void connect()}>{connectBlockedReason ? "Pro required for another channel" : entitlementPending ? "Checking plan…" : entitlementUnavailable ? "Plan check required" : busy === "connect" ? "Opening Google…" : "Connect Google Ads"}</button> : <p className="mx-note" style={{ margin: 0 }}>Ask a store owner or admin to connect Google Ads.</p>}
          </>
        ) : null}
        {reauthRequired ? <StatePanel tone="warning" eyebrow="ACCESS" title="Google Ads needs reauthorization." description="Metrico can no longer read Google Ads with the current approval. Reconnect to keep your reports up to date." action={canManage ? <button className="primary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>{busy === "connect" ? "Opening Google…" : "Reauthorize Google Ads"}</button> : undefined} /> : null}
        {active ? <p className="mx-note" style={{ margin: 0 }}>Google Ads is connected.</p> : null}
        {active && canManage ? <div className="mt-3 flex flex-wrap gap-3"><button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect"}</button></div> : null}
      </>
    ) },
    { id: "choose", title: "Choose the accounts to include", summary: `${formatNumber(selectedCount)} account${selectedCount === 1 ? "" : "s"} selected`, state: stateOf(1), body: !active ? <p className="mx-note" style={{ margin: 0 }}>Connect your Google Ads account first.</p> : (
      <>
        <p>{hasSelection ? `${formatNumber(selectedCount)} account${selectedCount === 1 ? "" : "s"} selected.` : "Choose the advertising accounts that belong to this store."}</p>
        {canManage ? <div className="flex flex-wrap gap-3"><button className={hasSelection ? "secondary-button" : "primary-button"} type="button" disabled={busy !== null} onClick={() => void discoverCustomers()}>{busy === "customers" ? "Loading accounts…" : customers ? "Refresh accounts" : "Choose accounts"}</button></div> : <p className="mx-note" style={{ margin: 0 }}>Only a store owner or admin can change this connection.</p>}
        {customers ? (
          <section className="mt-4" aria-labelledby="google-customer-selection-title">
            <div className="v1-data-toolbar">
              <div><h3 id="google-customer-selection-title">Your Google Ads accounts</h3></div>
              <strong>{selectedCustomerIds.length} selected</strong>
            </div>
            <div className="grid gap-2">
              {customers.customers.length ? customers.customers.map((customer) => (
                <label key={`${customer.customerId}:${customer.loginCustomerId ?? "direct"}`} className={`flex items-start gap-3 rounded-xl border border-[var(--v3-border)] px-3 py-3 text-sm ${customer.manager ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`} style={{ marginInlineStart: `${Math.min(customer.level, 4) * 0.75}rem` }}>
                  <input
                    type="checkbox"
                    checked={!customer.manager && selectedCustomerIds.includes(customer.customerId)}
                    disabled={customer.manager || busy !== null}
                    onChange={(event) => toggleCustomer(customer.customerId, event.target.checked)}
                    aria-label={`${customer.manager ? "Manager account" : "Select account"}: ${customer.descriptiveName || customer.customerId}`}
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block">{customerLabel(customer)}</strong>
                    <small className="block text-[var(--v3-text-3)]">Account ID {customer.customerId}{customer.manager ? " · Manager account, shown for context only" : ""}</small>
                  </span>
                  <StatusBadge status={customer.manager ? "MANAGER" : selectedCustomerIds.includes(customer.customerId) ? "SELECTED" : "AVAILABLE"} />
                </label>
              )) : <StatePanel title="No selectable Google Ads accounts were found." description="This Google login does not give Metrico access to an advertising account. Manager accounts only organize other accounts and cannot be selected. Check access in Google Ads, then refresh." />}
            </div>
            <div className="mt-4"><button className="primary-button" type="button" disabled={busy !== null || selectedCustomerIds.length === 0} onClick={() => void saveSelection()}>{busy === "configure" ? "Saving selection…" : "Save Google Ads selection"}</button></div>
          </section>
        ) : null}
      </>
    ) },
    { id: "sync", title: "Bring in your data", summary: status.data?.lastSyncedAt ? `Last refreshed ${relativeTime(status.data.lastSyncedAt)}` : null, state: stateOf(2), body: !active || !hasSelection ? <p className="mx-note" style={{ margin: 0 }}>Choose your accounts first.</p> : (
      <>
        <p>{synced ? "Refresh the last 35 days at any time. Read the full last year once, when you first connect." : "Read the last 35 days to start. You can read the full last year afterwards."}</p>
        {canManage ? (
          <div className="flex flex-wrap gap-3">
            <button className="primary-button" type="button" disabled={busy !== null || !hasSelection} onClick={() => void runSync("INCREMENTAL")}>{busy === "sync:INCREMENTAL" ? "Syncing recent data…" : "Sync recent 35 days"}</button>
            <button className="secondary-button" type="button" disabled={busy !== null || !hasSelection} onClick={() => void runSync("HISTORICAL")}>{busy === "sync:HISTORICAL" ? "Backfilling history…" : "Historical 365-day sync"}</button>
          </div>
        ) : <p className="mx-note" style={{ margin: 0 }}>Only a store owner or admin can refresh Google Ads data.</p>}
        {status.data?.lastSyncStatus === "PARTIAL" ? <StatePanel tone="warning" eyebrow="LATEST SYNC" title="Google Ads sync completed partially." description="Some Google Ads data could not be refreshed. The last complete refresh time has not changed. Try again in a few minutes." /> : null}
        {lastFailed ? <StatePanel tone="error" eyebrow="LATEST SYNC" title="Google Ads sync failed." description="The latest refresh did not finish. The last complete refresh time has not changed. Try again, or contact support if it keeps happening." /> : null}
        {syncResult ? (
          <section className="mt-4 v1-data-surface" aria-label="Latest Google Ads sync result">
            <div className="v1-data-toolbar"><div><span>{syncResult.partial ? "COMPLETED WITH WARNINGS" : "SYNC COMPLETE"}</span><h3>Latest Google Ads refresh</h3></div><StatusBadge status={syncResult.partial ? "PARTIAL" : "SUCCEEDED"} /></div>
            <div className="provider-stat-grid">
              <div><span>Records read</span><strong>{formatNumber(syncResult.recordsRead)}</strong></div>
              <div><span>Records written</span><strong>{formatNumber(syncResult.recordsWritten)}</strong></div>
              <div><span>Product mappings</span><strong>{formatNumber(syncResult.mappings.productMappings)}</strong></div>
              <div><span>Unmapped ads</span><strong>{formatNumber(syncResult.mappings.unmappedAds)}</strong></div>
            </div>
            {syncFailureSummary(syncResult) ? <p className="data-footnote compact">{syncFailureSummary(syncResult)}</p> : null}
          </section>
        ) : null}
      </>
    ) },
    { id: "health", title: "Check what Google reports", summary: null, state: (done[2] ? "current" : "later") as "current" | "later", body: !active || !hasSelection ? <p className="mx-note" style={{ margin: 0 }}>Choose your accounts first.</p> : (
      <>
        <p>{synced ? `Google Ads data was last refreshed ${relativeTime(status.data?.lastSyncedAt)}.` : "No Google Ads data has been read yet."}</p>
        <section className="grid gap-3 md:grid-cols-2" aria-label="Google Ads evidence limitations">
          <StatePanel eyebrow="PERFORMANCE MAX" title="Asset groups are not ads." description="Performance Max reports by asset group. Metrico does not invent ad rows or split Performance Max and Shopping spend across products without product-level data from Google." />
          <StatePanel eyebrow="WHAT GOOGLE REPORTS" title="Google’s numbers stay Google’s." description="Conversions and value are what Google reports. Metrico never shows them as Shopify orders or revenue, and anything Google does not report stays unavailable." />
        </section>
        {canManage ? <div className="flex flex-wrap gap-3"><button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>Reauthorize</button></div> : null}
      </>
    ) },
  ];
  return (
    <SourceCard
      id="google-ads-integration"
      logo="/brand/providers/google-ads.svg"
      channel="google"
      name="Google Ads (Beta)"
      reads="Ad spend, conversions and attribution as Google reports them. Not Shopify orders or revenue."
      badges={[reauthRequired ? { label: "Reconnect needed", tone: "warning" } : active && hasSelection ? { label: "Connected", tone: "success" } : googleConnected ? { label: "Finish setup", tone: "warning" } : { label: "Not connected", tone: "neutral" }, { label: "Beta", tone: "info" }]}
      lastSynced={active && status.data ? (status.data.lastSyncedAt ? relativeTime(status.data.lastSyncedAt) : null) : undefined}
    >
      {status.loading && !status.data ? <div className="surface-loading">Reading Google Ads connection…</div> : null}
      {status.error ? <StatePanel tone="error" title="We couldn’t check Google Ads." description="Metrico could not read your Google Ads connection. Try again, or contact support if it keeps happening." action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry status</button>} /> : null}
      {oauthConnected ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Google Ads connected</span><strong>Authorization complete.</strong><p>Choose the accounts this store should use, then refresh the data.</p></div></div> : null}
      {oauthError ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads was not connected." description={`${oauthError} — reconnect after resolving the authorization issue.`} /> : null}
      {error ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads needs attention." description={error} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Google Ads</span><strong>{notice}</strong></div></div> : null}
      <SourceSteps label="Google Ads setup" steps={steps} />
    </SourceCard>
  );
}
