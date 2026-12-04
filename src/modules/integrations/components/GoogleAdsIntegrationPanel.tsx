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
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { launchFeatures } from "@/shared/config/features";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { ApiRequestError } from "@/shared/lib/api";
import { formatNumber, relativeTime } from "@/shared/lib/format";

function describeGoogleAdsError(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  if (!(error instanceof ApiRequestError)) return error.message;
  return error.code ? `${error.message} (${error.code})` : error.message;
}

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
  const first = result.failures[0];
  const detail = first?.message ?? first?.code ?? first?.stage ?? "One or more Google Ads reads failed.";
  return result.failures.length === 1 ? String(detail) : `${String(detail)} · ${result.failures.length} failures total`;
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
      setError(describeGoogleAdsError(requestError, "Unable to start Google Ads authorization."));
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
      setError(describeGoogleAdsError(requestError, "Google Ads customers could not be discovered."));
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
      setError(describeGoogleAdsError(requestError, "Google Ads account selection could not be saved."));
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
      setError(describeGoogleAdsError(requestError, "Google Ads sync failed."));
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
      setError(describeGoogleAdsError(requestError, "Google Ads could not be disconnected."));
    } finally {
      setBusy(null);
    }
  }

  function toggleCustomer(customerId: string, checked: boolean) {
    setSelectedCustomerIds((current) => checked
      ? [...new Set([...current, customerId])]
      : current.filter((id) => id !== customerId));
  }

  return (
    <section id="google-ads-integration" className="integration-provider-zone integration-provider-zone-google">
      <header className="integration-zone-header">
        <div className="integration-zone-marker" aria-hidden="true" />
        <div className="integration-zone-copy">
          <span>Paid-media evidence</span>
          <h2>Google Ads (Beta)</h2>
          <p>Connect client accounts, sync Google-reported delivery and attribution, and keep Performance Max limitations explicit.</p>
        </div>
        <StatusBadge status={status.data?.status ?? "NOT CONNECTED"} />
      </header>

      <div className="integration-zone-body">
        <section className="integration-provider-card">
          <div className="provider-card-top">
            <div className="provider-identity">
              <div className="provider-logo">G</div>
              <div>
                <span>Provider account</span>
                <h2>Google Ads (Beta)</h2>
                <p>Provider conversions and conversion value are Google-attributed evidence, not Shopify orders or revenue.</p>
              </div>
            </div>
            {status.data ? <StatusBadge status={status.data.status} /> : null}
          </div>

          {status.loading ? <div className="surface-loading">Reading Google Ads connection…</div> : null}
          {status.error ? <StatePanel tone="error" title="Google Ads status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry status</button>} /> : null}
          {oauthConnected ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Google Ads connected</span><strong>Authorization complete.</strong><p>Choose the client customer accounts this store should use, then sync.</p></div></div> : null}
          {oauthError ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads was not connected." description={`${oauthError} — reconnect after resolving the authorization issue.`} /> : null}
          {error ? <StatePanel tone="error" eyebrow="GOOGLE ADS" title="Google Ads action failed." description={error} /> : null}
          {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Google Ads</span><strong>{notice}</strong></div></div> : null}

          {!status.loading && !googleConnected ? (
            <div className="provider-coming-soon">
              <span>Connect provider</span>
              <strong>Authorize Google Ads with read-only Metrico workflows.</strong>
              <p>Google Ads uses a separate OAuth grant from ordinary Google sign-in. Metrico never exposes provider tokens to the browser.</p>
              {entitlementPending ? <StatePanel eyebrow="PLAN CHECK" title="Checking advertising-channel entitlement…" description="Metrico is verifying whether this store can add another paid-media provider before enabling Google Ads authorization." /> : null}
              {entitlementUnavailable ? <StatePanel tone="error" eyebrow="PLAN CHECK" title="Advertising-channel entitlement could not be verified." description={billing.error ?? "Retry the billing check before connecting another provider."} action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry plan check</button>} /> : null}
              {connectBlockedReason ? <StatePanel eyebrow="ESSENTIALS LIMIT" title="One advertising provider is already in use." description={connectBlockedReason} /> : null}
              {canManage ? <button className="primary-button" type="button" disabled={connectDisabled} onClick={() => void connect()}>{connectBlockedReason ? "Pro required for another channel" : entitlementPending ? "Checking plan…" : entitlementUnavailable ? "Plan check required" : busy === "connect" ? "Opening Google…" : "Connect Google Ads"}</button> : <small>Owner or admin access is required to connect Google Ads.</small>}
            </div>
          ) : null}

          {reauthRequired ? <StatePanel tone="warning" eyebrow="ACCESS" title="Google Ads needs reauthorization." description="Metrico cannot refresh Google Ads access with the current credential. Reconnect before account discovery or sync." action={canManage ? <button className="primary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>{busy === "connect" ? "Opening Google…" : "Reauthorize Google Ads"}</button> : undefined} /> : null}

          {active && status.data ? (
            <>
              <div className="provider-detail-row">
                <div><span>Selected accounts</span><strong>{formatNumber(selectedCount)}</strong></div>
                <div><span>Last successful sync</span><strong>{relativeTime(status.data.lastSyncedAt)}</strong></div>
                <div><span>Latest sync</span><strong>{status.data.lastSyncStatus ? status.data.lastSyncStatus.replaceAll("_", " ") : "Not run"}</strong></div>
                <div><span>API version</span><strong>{status.data.apiVersion}</strong></div>
              </div>

              {status.data.lastSyncStatus === "PARTIAL" ? <StatePanel tone="warning" eyebrow="LATEST SYNC" title="Google Ads sync completed partially." description={status.data.lastSyncError ?? "Some selected Google Ads evidence could not be refreshed. Last successful sync has not been advanced."} /> : null}
              {status.data.lastSyncStatus === "FAILED" ? <StatePanel tone="error" eyebrow="LATEST SYNC" title="Google Ads sync failed." description={status.data.lastSyncError ?? "The latest sync did not complete. Last successful sync has not been advanced."} /> : null}

              {canManage ? (
                <div className="mt-6 flex flex-wrap gap-3">
                  <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void discoverCustomers()}>{busy === "customers" ? "Discovering accounts…" : customers ? "Refresh accounts" : "Choose accounts"}</button>
                  <button className="primary-button" type="button" disabled={busy !== null || selectedCount === 0} onClick={() => void runSync("INCREMENTAL")}>{busy === "sync:INCREMENTAL" ? "Syncing recent data…" : "Sync recent 35 days"}</button>
                  <button className="secondary-button" type="button" disabled={busy !== null || selectedCount === 0} onClick={() => void runSync("HISTORICAL")}>{busy === "sync:HISTORICAL" ? "Backfilling history…" : "Historical 365-day sync"}</button>
                  <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>Reauthorize</button>
                  <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void disconnect()}>{busy === "disconnect" ? "Disconnecting…" : "Disconnect"}</button>
                </div>
              ) : null}

              {customers ? (
                <section className="mt-6" aria-labelledby="google-customer-selection-title">
                  <div className="v1-data-toolbar">
                    <div><span>ACCOUNT SELECTION</span><h3 id="google-customer-selection-title">Google Ads customers</h3></div>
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
                          <small className="block text-[var(--v3-text-3)]">Customer {customer.customerId}{customer.parentCustomerId ? ` · parent ${customer.parentCustomerId}` : " · direct access"} · {customer.status}</small>
                        </span>
                        <StatusBadge status={customer.manager ? "MANAGER" : selectedCustomerIds.includes(customer.customerId) ? "SELECTED" : "AVAILABLE"} />
                      </label>
                    )) : <StatePanel title="No selectable Google Ads customers were found." description="The connected Google identity did not expose a client customer account that Metrico can ingest. Manager accounts are hierarchy context and cannot be selected as analytics accounts." />}
                  </div>
                  <div className="mt-4"><button className="primary-button" type="button" disabled={busy !== null || selectedCustomerIds.length === 0} onClick={() => void saveSelection()}>{busy === "configure" ? "Saving selection…" : "Save Google Ads selection"}</button></div>
                </section>
              ) : null}

              {syncResult ? (
                <section className="mt-6 v1-data-surface" aria-label="Latest Google Ads sync result">
                  <div className="v1-data-toolbar"><div><span>{syncResult.partial ? "COMPLETED WITH WARNINGS" : "SYNC COMPLETE"}</span><h3>Latest Google Ads ingestion</h3></div><StatusBadge status={syncResult.partial ? "PARTIAL" : "SUCCEEDED"} /></div>
                  <div className="provider-stat-grid">
                    <div><span>Records read</span><strong>{formatNumber(syncResult.recordsRead)}</strong></div>
                    <div><span>Records written</span><strong>{formatNumber(syncResult.recordsWritten)}</strong></div>
                    <div><span>Product mappings</span><strong>{formatNumber(syncResult.mappings.productMappings)}</strong></div>
                    <div><span>Unmapped ads</span><strong>{formatNumber(syncResult.mappings.unmappedAds)}</strong></div>
                  </div>
                  {syncFailureSummary(syncResult) ? <p className="data-footnote compact">{syncFailureSummary(syncResult)}</p> : null}
                </section>
              ) : null}

              <section className="mt-6 grid gap-3 md:grid-cols-2" aria-label="Google Ads evidence limitations">
                <StatePanel eyebrow="PERFORMANCE MAX" title="Asset Groups are not fake ads." description="Performance Max uses Asset Groups. Metrico does not invent Ad rows or divide PMax/Shopping spend across products without trustworthy product-level evidence." />
                <StatePanel eyebrow="METRIC AVAILABILITY" title="Unavailable evidence stays unavailable." description="Period reach and normalized asset-level delivery can be unavailable. Google-attributed conversions/value remain provider evidence and are never relabeled as Shopify revenue." />
              </section>
            </>
          ) : null}
        </section>
      </div>
    </section>
  );
}
