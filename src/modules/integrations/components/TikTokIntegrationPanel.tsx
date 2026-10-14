"use client";

import { openProviderAuthorization } from "@/modules/shopify/shopify-app";

import { useEffect, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import {
  beginProviderInstall,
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
  const [assets, setAssets] = useState<TikTokAssets | null>(null);
  const [businessCenterId, setBusinessCenterId] = useState("");
  const [advertiserIds, setAdvertiserIds] = useState<string[]>([]);
  const [catalogIds, setCatalogIds] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!status.data) return;
    setBusinessCenterId(status.data.businessCenterId ?? "");
    setAdvertiserIds(status.data.selectedAdvertiserIds);
    setCatalogIds(status.data.selectedCatalogIds);
  }, [status.data]);

  const connected = status.data?.status === "ACTIVE" || status.data?.status === "REAUTH_REQUIRED" || store?.tiktokConnection?.status === "ACTIVE" || store?.tiktokConnection?.status === "REAUTH_REQUIRED";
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
      "TikTok assets saved. Sync the provider to refresh ads, performance, catalogs, and Shopify mappings.",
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

  return (
    <section className="integration-provider-card">
      <div className="provider-card-top">
        <div className="provider-identity">
          <div className="provider-logo">T</div>
          <div>
            <span>Paid-demand source</span>
            <h2>TikTok Ads</h2>
            <p>Campaigns, ad groups, ads, creative metadata, daily reporting, catalogs, and Shopify product mappings.</p>
          </div>
        </div>
        <StatusBadge status={status.data?.status ?? store?.tiktokConnection?.status ?? "DISCONNECTED"} />
      </div>

      {status.loading ? <div className="surface-loading">Reading TikTok connection…</div> : null}
      {status.error ? <StatePanel tone="error" title="TikTok status could not be loaded." description={status.error} action={<button className="secondary-button" onClick={() => void status.reload()}>Retry</button>} /> : null}
      {error ? <StatePanel tone="error" title="TikTok action failed." description={error} /> : null}
      {notice ? <div className="oauth-success-banner"><div className="oauth-success-icon">✓</div><div><span>TikTok</span><strong>{notice}</strong></div></div> : null}

      {!connected ? (
        <div className="provider-coming-soon">
          <span>Connect provider</span>
          <strong>Authorize TikTok Marketing API data.</strong>
          <p>Metrico imports selected advertiser data and keeps every read scoped to the merchant&apos;s configured advertisers.</p>
          <p className="data-footnote compact">If TikTok rejects authorization, the error above now includes Metrico&apos;s backend code and TikTok&apos;s provider code when available. The developer app must also have the exact configured redirect URL and advertiser read access.</p>
          {effectiveConnectBlockedReason ? <StatePanel eyebrow="ESSENTIALS LIMIT" title="One advertising channel is already in use." description={effectiveConnectBlockedReason} /> : null}
          {canManage ? <button className="primary-button" type="button" disabled={busy !== null || connectChecking || Boolean(effectiveConnectBlockedReason)} onClick={() => void connect()}>{connectChecking ? "Checking channel access…" : effectiveConnectBlockedReason ? "Pro required for another channel" : busy === "connect" ? "Opening TikTok…" : "Connect TikTok Ads"}</button> : <small>An owner or admin must connect providers.</small>}
        </div>
      ) : (
        <>
          <div className="provider-detail-row">
            <div><span>Selected advertisers</span><strong>{status.data?.selectedAdvertiserIds.length ?? 0}</strong></div>
            <div><span>Selected catalogs</span><strong>{status.data?.selectedCatalogIds.length ?? 0}</strong></div>
            <div><span>Last sync</span><strong>{relativeTime(status.data?.lastSyncedAt)}</strong></div>
            <div><span>API version</span><strong>{status.data?.apiVersion ?? "—"}</strong></div>
          </div>

          {canManage ? (
            <div className="mt-6 flex flex-wrap gap-3">
              <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void discover()}>{busy === "assets" ? "Loading assets…" : assets ? "Refresh available assets" : "Choose assets"}</button>
              <button className="primary-button" type="button" disabled={busy !== null || !status.data?.selectedAdvertiserIds.length} onClick={() => void syncAll()}>{busy === "sync" ? "Syncing TikTok…" : "Sync TikTok data"}</button>
              <button className="secondary-button" type="button" disabled={busy !== null} onClick={() => void connect()}>Reauthorize</button>
            </div>
          ) : null}

          <TikTokTrackingPanel key={`${store?.id}:${status.data?.lastSyncedAt}:${status.data?.selectedAdvertiserIds.join(",")}`} />

          {assets ? (
            <div className="mt-6 grid gap-5 lg:grid-cols-3">
              <AssetGroup title="Business Center">
                <select className="w-full rounded-xl border border-[var(--v3-border)] bg-[var(--v3-surface)] px-3 py-3 text-sm text-[var(--v3-text)]" value={businessCenterId} onChange={(event) => setBusinessCenterId(event.target.value)}>
                  <option value="">No Business Center selected</option>
                  {assets.businessCenters.map((center) => <option value={center.id} key={center.id}>{center.name}</option>)}
                </select>
              </AssetGroup>
              <AssetGroup title="Advertisers">
                {assets.advertisers.map((advertiser) => <CheckRow key={advertiser.advertiserId} checked={advertiserIds.includes(advertiser.advertiserId)} label={`${advertiser.name}${advertiser.currency ? ` · ${advertiser.currency}` : ""}`} onChange={(checked) => setAdvertiserIds((current) => checked ? [...new Set([...current, advertiser.advertiserId])] : current.filter((id) => id !== advertiser.advertiserId))} />)}
              </AssetGroup>
              <AssetGroup title="Commerce catalogs">
                {assets.catalogs.length ? assets.catalogs.map((catalog) => {
                  const id = catalogId(catalog);
                  return <CheckRow key={id} checked={catalogIds.includes(id)} label={`${catalog.name}${catalog.productCount != null ? ` · ${catalog.productCount} items` : ""}`} onChange={(checked) => setCatalogIds((current) => checked ? [...new Set([...current, id])] : current.filter((value) => value !== id))} />;
                }) : <span className="text-sm text-[var(--v3-text-3)]">No accessible catalogs found.</span>}
              </AssetGroup>
              <div className="lg:col-span-3"><button className="primary-button" type="button" disabled={busy !== null || advertiserIds.length === 0} onClick={() => void saveAssets()}>{busy === "configure" ? "Saving…" : "Save TikTok selection"}</button></div>
            </div>
          ) : null}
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

