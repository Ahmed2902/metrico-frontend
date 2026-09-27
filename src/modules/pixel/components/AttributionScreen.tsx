"use client";

import Link from "next/link";
import { useState } from "react";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { getBillingState } from "@/modules/billing/billing.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getPixelAttributionPaths, getPixelAttributionSources } from "../pixel-attribution.api";
import { pixelLiveRange } from "../pixel-live-range";
import type { PixelAttributionList, PixelAttributionPaths } from "../pixel-attribution.types";

const PAGE_SIZE = 50;

type AttributionTab = "CHANNELS" | "PATHS";
type SourceRow = PixelAttributionList["items"][number];
type ProviderSummaryMetrics = {
  touchedSessions: number;
  linkedPurchaseSessions: number;
  touchToPurchaseRate: number | null;
};

export function AttributionScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [tab, setTab] = useState<AttributionTab>("CHANNELS");
  const [page, setPage] = useState(1);

  const pixel = store?.pixelInstallation ?? null;
  const installed = pixel?.status === "ACTIVE";
  const range = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const rangeKey = `${range.from}:${range.to}`;
  const billing = useApiResource(
    storeId ? `billing:attribution:${storeId}` : null,
    () => getBillingState(storeId!),
  );
  const advancedAllowed = Boolean(billing.data?.accessActive && billing.data.entitlements.advancedAttribution);

  const sources = useApiResource<PixelAttributionList>(
    storeId && installed ? `pixel-attribution-sources:${storeId}:${tab === "CHANNELS" ? page : 1}:${rangeKey}` : null,
    () => getPixelAttributionSources(storeId!, { ...range, page: tab === "CHANNELS" ? page : 1, limit: PAGE_SIZE }),
  );
  const paths = useApiResource<PixelAttributionPaths>(
    storeId && installed && advancedAllowed && tab === "PATHS"
      ? `pixel-attribution-paths:${storeId}:${page}:${rangeKey}`
      : null,
    () => getPixelAttributionPaths(storeId!, { ...range, page, limit: PAGE_SIZE }),
  );

  if (!store) return null;

  const active = tab === "CHANNELS" ? sources : paths;
  const quality = active.data?.dataQuality ?? sources.data?.dataQuality;
  const pagination = active.data?.pagination;
  const totalPages = pagination ? Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.limit))) : 1;
  const sourceRows = sources.data?.items ?? [];

  return (
    <div className="feature-page attribution-page">
      <PageHeader
        eyebrow="Storefront attribution"
        title="Attribution"
        description="Compare observed Meta, TikTok, Google and other traffic sources before Shopify-linked purchases. Journey attribution is descriptive; it does not claim causal lift or replace Shopify commerce truth."
        actions={<>
          <Link className="primary-button" href="/app/behavior/sessions">Inspect sessions</Link>
          <Link className="secondary-button" href="/app/ads">Open Marketing</Link>
          <button className="secondary-button" type="button" disabled={!installed || active.loading} onClick={() => void active.reload()}>{active.loading ? "Refreshing…" : "Refresh"}</button>
        </>}
      />

      <nav className="analytics-subnav storefront-local-nav" aria-label="Storefront views">
        <Link href="/app/behavior">Overview</Link>
        <Link href="/app/behavior/sessions">Sessions</Link>
        <Link className="active" href="/app/attribution">Attribution</Link>
      </nav>

      {!installed ? <StatePanel eyebrow="STRIDE PIXEL REQUIRED" title="Install Stride Pixel before using journey attribution." description={pixel?.lastError ?? "Attribution is built from first-party journey touches joined to exact non-test, non-cancelled Shopify orders."} action={<Link className="primary-button" href="/app/integrations">Open Pixel setup</Link>} /> : null}

      {installed ? (
        <>
          <section className="v1-context-bar attribution-context-bar">
            <div className="v1-context-main"><SourceBadge source="STRIDE" label="First-party journey" /><strong>Observed provider and source journeys</strong><span>{range.from} → {range.to} · last storefront event {relativeTime(pixel?.lastEventAt)}</span></div>
            <div className="v1-context-caveat"><StatusBadge status={quality?.state ?? "LOADING"} tone={quality?.state === "READY" ? "good" : quality?.state === "DEGRADED" ? "warn" : "neutral"} /><span>Rollup {relativeTime(quality?.lastRolledUpAt)}</span></div>
          </section>

          <section className="attribution-provider-grid" aria-label="Paid source attribution summary">
            <ProviderSummary provider="meta" label="Meta" icon="M" metrics={providerSummary(sourceRows, ["META", "FACEBOOK", "INSTAGRAM"])} />
            <ProviderSummary provider="tiktok" label="TikTok" icon="♪" metrics={providerSummary(sourceRows, ["TIKTOK"])} />
            <ProviderSummary provider="google" label="Google" icon="G" metrics={providerSummary(sourceRows, ["GOOGLE", "GOOGLE_ADS"])} />
          </section>

          <section className="v1-data-surface attribution-surface">
            <div className="inventory-filter-row px-4 py-3" aria-label="Attribution view">
              <button className={tab === "CHANNELS" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => changeTab("CHANNELS")}>Channels & sources</button>
              <button className={tab === "PATHS" ? "filter-chip active" : "filter-chip"} type="button" disabled={!advancedAllowed} title={!advancedAllowed ? "Pro feature" : undefined} onClick={() => changeTab("PATHS")}>Journey paths{advancedAllowed ? "" : " · Pro"}</button>
            </div>

            {billing.error ? <StatePanel tone="error" eyebrow="PLAN ACCESS" title="Stride could not verify advanced attribution access." description={billing.error} action={<button className="secondary-button" type="button" onClick={() => void billing.reload()}>Retry plan status</button>} /> : null}
            {billing.data && billing.data.accessActive && !advancedAllowed ? <StatePanel eyebrow="PRO" title="Cross-session journey paths are available on Pro." description="Source-level attribution remains available across observed providers. Pro adds the longer journey-path view." /> : null}

            {quality?.limitations.length ? <StatePanel tone={quality.state === "DEGRADED" ? "error" : "default"} eyebrow="DATA AVAILABILITY" title="This attribution view has active limitations." description={quality.limitations.map(titleCase).join(" · ")} /> : null}

            {active.error ? <StatePanel tone="error" title={`${tab === "CHANNELS" ? "Source attribution" : "Journey paths"} could not be loaded.`} description={active.error} action={<button className="secondary-button" type="button" onClick={() => void active.reload()}>Retry</button>} /> : null}
            {active.loading && !active.data ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

            {tab === "CHANNELS" && sources.data ? <SourceAttributionTable data={sources.data} /> : null}
            {tab === "PATHS" && paths.data ? <PathTable data={paths.data} /> : null}

            {pagination ? <Pagination page={page} total={pagination.total} totalPages={totalPages} onPage={setPage} /> : null}
          </section>

          {active.data?.methodology ? (
            <section className="v1-source-footer">
              <div><span>Interpretation boundary</span><strong>{active.data.methodology.interpretation}</strong><small>{active.data.methodology.purchaseTruth}</small></div>
              <div className="flex flex-wrap gap-2"><SourceBadge source="STRIDE" label="Observed journey" /><SourceBadge source="SHOPIFY" label="Purchase truth" /></div>
            </section>
          ) : null}
        </>
      ) : null}
    </div>
  );

  function changeTab(next: AttributionTab) {
    if (next === "PATHS" && !advancedAllowed) return;
    setTab(next);
    setPage(1);
  }
}

function ProviderSummary({ provider, label, icon, metrics }: { provider: "meta" | "tiktok" | "google"; label: string; icon: string; metrics: ProviderSummaryMetrics | null }) {
  return (
    <article className={`attribution-provider-card attribution-provider-${provider}`}>
      <div className="attribution-provider-identity"><i aria-hidden="true">{icon}</i><div><span>Observed source</span><strong>{label}</strong></div></div>
      <div className="attribution-provider-metrics">
        <div><span>Touched sessions</span><strong>{metrics ? formatNumber(metrics.touchedSessions) : "Unavailable"}</strong></div>
        <div><span>Linked purchases</span><strong>{metrics ? formatNumber(metrics.linkedPurchaseSessions) : "Unavailable"}</strong></div>
        <div><span>Touch → purchase</span><strong>{metrics ? formatPercent(metrics.touchToPurchaseRate) : "Unavailable"}</strong></div>
      </div>
    </article>
  );
}

function providerSummary(rows: SourceRow[], aliases: string[]): ProviderSummaryMetrics | null {
  const normalized = new Set(aliases.map((value) => value.toUpperCase()));
  const matching = rows.filter((item) => normalized.has((item.source ?? item.dimensionKey.replace(/^source:/, "")).toUpperCase()));
  if (!matching.length) return null;
  const touchedSessions = matching.reduce((sum, item) => sum + item.current.touchedSessions, 0);
  const linkedPurchaseSessions = matching.reduce((sum, item) => sum + item.current.linkedPurchaseSessions, 0);
  return {
    touchedSessions,
    linkedPurchaseSessions,
    touchToPurchaseRate: touchedSessions > 0 ? linkedPurchaseSessions / touchedSessions : null,
  };
}

function SourceAttributionTable({ data }: { data: PixelAttributionList }) {
  if (!data.items.length) return <StatePanel title="No source attribution is available for this period." description="Rows appear after first-party sessions are rolled up and eligible Shopify purchases can be linked." />;
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>Source</th><th>Touched sessions</th><th>Linked purchases</th><th>Touch → purchase</th><th>First touch</th><th>Last touch</th><th>Assists</th><th>Cross-session</th><th>Avg journey</th><th>vs prior purchases</th></tr></thead>
        <tbody>{data.items.map((item) => {
          const source = item.source ?? item.dimensionKey.replace(/^source:/, "");
          return (
            <tr key={item.dimensionKey}>
              <td><div className="v1-table-primary"><strong>{sourceLabel(source)}</strong><span>Observed first-party source</span></div></td>
              <td>{formatNumber(item.current.touchedSessions)}</td>
              <td>{formatNumber(item.current.linkedPurchaseSessions)}</td>
              <td>{formatPercent(item.current.touchToPurchaseRate)}</td>
              <td>{formatNumber(item.current.firstTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.lastTouchPurchaseSessions)}</td>
              <td>{formatNumber(item.current.assistedPurchaseSessions)}</td>
              <td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td>
              <td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td>
              <td>{formatChange(item.change.linkedPurchaseSessions)}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function PathTable({ data }: { data: PixelAttributionPaths }) {
  if (!data.items.length) return <StatePanel title="No journey paths have been rolled up yet." description="Session paths are observed source sequences. Purchase-journey paths remain descriptive rather than causal attribution." />;
  return (
    <div className="table-wrap">
      <table className="v1-analytics-table">
        <thead><tr><th>Observed path</th><th>Kind</th><th>Sessions</th><th>Linked purchases</th><th>Purchase rate</th><th>Cross-session</th><th>Avg journey</th><th>vs prior purchases</th></tr></thead>
        <tbody>{data.items.map((item) => <tr key={item.path}><td><div className="v1-table-primary"><strong>{prettyPath(item.path)}</strong><span>{item.current.kind === "PURCHASE_JOURNEY" ? "Purchase-only sequence" : "Observed session sequence"}</span></div></td><td><StatusBadge status={item.current.kind} tone={item.current.kind === "PURCHASE_JOURNEY" ? "info" : "neutral"} /></td><td>{item.current.kind === "PURCHASE_JOURNEY" ? "—" : formatNumber(item.current.sessions)}</td><td>{formatNumber(item.current.linkedPurchaseSessions)}</td><td>{formatPercent(item.current.purchaseRate)}</td><td>{formatNumber(item.current.crossSessionPurchaseSessions)}</td><td>{formatDuration(item.current.averageJourneyToPurchaseMs)}</td><td>{formatChange(item.change.linkedPurchaseSessions)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function Pagination({ page, total, totalPages, onPage }: { page: number; total: number; totalPages: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {totalPages}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}

function sourceLabel(source: string) {
  if (source.toUpperCase() === "GOOGLE_ADS") return "Google Ads";
  if (source.toUpperCase() === "META") return "Meta";
  if (source.toUpperCase() === "TIKTOK") return "TikTok";
  if (source.toUpperCase() === "UTM") return "Campaign link";
  if (source.toUpperCase() === "REFERRER") return "Referring site";
  return titleCase(source);
}

function prettyPath(path: string) {
  return path.replace(/^SESSION:/, "").replace(/^JOURNEY:/, "").split(">").map((part) => sourceLabel(part)).join(" → ");
}

function formatDuration(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = value / 60_000;
  if (minutes < 60) return `${minutes.toFixed(minutes < 10 ? 1 : 0)} min`;
  const hours = minutes / 60;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}
