"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  beginProviderInstall,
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
  const [assets, setAssets] = useState<MetaAssets | null>(null);
  const [businessId, setBusinessId] = useState("");
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [catalogIds, setCatalogIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!status.data) return;
    setBusinessId(status.data.connection?.metaBusinessId ?? "");
    setAccountIds(status.data.adAccounts.map((account) => account.metaAccountId));
    setCatalogIds(status.data.catalogs.map((catalog) => catalog.metaCatalogId));
  }, [status.data]);

  const connected = status.data?.connected === true || store?.metaConnection?.status === "ACTIVE" || store?.metaConnection?.status === "REAUTH_REQUIRED";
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
      "Meta assets saved. Sync the provider to refresh campaigns, creatives, performance, and Shopify mappings.",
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

  return (
    <section className="integration-provider-card meta-provider-card">
      <div className="provider-card-top">
        <div className="provider-identity">
          <div className="provider-logo provider-logo-meta">M</div>
          <div>
            <span>Paid-demand source</span>
            <h2>Meta Ads</h2>
            <p>Campaigns, ad sets, ads, creatives, daily Insights, optional commerce catalogs, Shopify product mappings, and exact paid-touch tracking setup.</p>
          </div>
        </div>
        <StatusBadge status={status.data?.status ?? store?.metaConnection?.status ?? "DISCONNECTED"} />
      </div>

      {status.loading ? <div className="surface-loading">Reading Meta connection…</div> : null}
      {status.error ? <StatePanel tone="error" title="Meta status could not be loaded." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {error ? <StatePanel tone="error" title="Meta action failed." description={error} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>Meta</span><strong>{notice}</strong></div></div> : null}

      {!connected ? (
        <div className="provider-coming-soon">
          <span>Connect provider</span>
          <strong>Authorize Meta with read-only advertising access.</strong>
          <p>Metrico can connect with ads_read for the core advertising workflow. Business/catalog permissions only become necessary when you choose those optional assets. ads_management remains optional and is requested separately only if you choose automatic tracking setup.</p>
          {effectiveConnectBlockedReason ? <StatePanel eyebrow="ESSENTIALS LIMIT" title="One advertising channel is already in use." description={effectiveConnectBlockedReason} /> : null}
          {canManage ? <button className="primary-button" type="button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{connectChecking ? "Checking channel access…" : effectiveConnectBlockedReason ? "Pro required for another channel" : busy === "connect" ? "Opening Meta…" : "Connect Meta Ads"}</button> : <small>An owner or admin must connect providers.</small>}
        </div>
      ) : (
        <>
          <div className="provider-detail-row">
            <div><span>Selected ad accounts</span><strong>{status.data?.adAccounts.length ?? 0}</strong></div>
            <div><span>Selected catalogs</span><strong>{status.data?.catalogs.length ?? 0}</strong></div>
            <div><span>Last sync</span><strong>{relativeTime(status.data?.connection?.lastSyncedAt)}</strong></div>
            <div><span>API version</span><strong>{status.data?.connection?.apiVersion ?? "—"}</strong></div>
          </div>

          {canManage ? (
            <div className="mt-6 flex flex-wrap gap-3">
              <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void discover()}>{busy === "assets" ? "Loading assets…" : assets ? "Refresh available assets" : "Choose assets"}</button>
              <button className="primary-button" type="button" disabled={busy !== null || !status.data?.configured} onClick={() => void syncAll()}>{busy === "sync" ? "Syncing Meta…" : "Sync Meta data"}</button>
              <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>Reauthorize read access</button>
            </div>
          ) : null}

          {assets ? (
            <div className="mt-6 grid gap-5 lg:grid-cols-3">
              <AssetGroup title="Business">
                <select className="w-full rounded-xl border border-[var(--v3-border)] bg-[var(--v3-surface)] px-3 py-3 text-sm text-[var(--v3-text)]" value={businessId} onChange={(event) => setBusinessId(event.target.value)}>
                  <option value="">No business selected</option>
                  {assets.businesses.map((business) => <option value={business.id} key={business.id}>{business.name ?? business.id}</option>)}
                </select>
              </AssetGroup>
              <AssetGroup title="Ad accounts">
                {assets.adAccounts.map((account) => <CheckRow key={account.id} checked={accountIds.includes(account.id)} label={`${account.name}${account.currency ? ` · ${account.currency}` : ""}`} onChange={(checked) => setAccountIds((current) => checked ? [...new Set([...current, account.id])] : current.filter((id) => id !== account.id))} />)}
              </AssetGroup>
              <AssetGroup title="Commerce catalogs">
                {assets.catalogs.length ? assets.catalogs.map((catalog) => <CheckRow key={catalog.id} checked={catalogIds.includes(catalog.id)} label={`${catalog.name}${catalog.productCount != null ? ` · ${catalog.productCount} items` : ""}`} onChange={(checked) => setCatalogIds((current) => checked ? [...new Set([...current, catalog.id])] : current.filter((id) => id !== catalog.id))} />) : <span className="text-sm text-[var(--v3-text-3)]">No accessible catalogs found. Ads can still be connected without catalogs.</span>}
              </AssetGroup>
              <div className="lg:col-span-3"><button className="primary-button" type="button" disabled={busy !== null || accountIds.length === 0} onClick={() => void saveAssets()}>{busy === "configure" ? "Saving…" : "Save Meta selection"}</button></div>
            </div>
          ) : null}

          <MetaTrackingPanel />
        </>
      )}
    </section>
  );
}

function AssetGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-[var(--v3-border)] bg-[var(--v3-surface)] p-4 text-[var(--v3-text)]"><strong className="mb-3 block text-sm">{title}</strong><div className="space-y-2">{children}</div></div>;
}

function CheckRow({ checked, label, onChange }: { checked: boolean; label: string; onChange(checked: boolean): void }) {
  return <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--v3-border)] px-3 py-2.5 text-sm"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>;
}
