"use client";

import Link from "next/link";
import { useState } from "react";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getMetaStatus } from "@/modules/advertising/advertising.api";
import type { MetaStatus } from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getAdAnalytics, getAdSetAnalytics, getCampaignAnalytics, getCreativeAnalytics } from "../ads-analytics.api";
import type { AdAnalyticsList, AdSetAnalyticsList, CampaignAnalyticsList, CreativeAnalyticsList, CreativeVideoRetention, CreativeVideoRetentionStage, MetaAdAnalyticsEntity } from "../ads-analytics.types";
import { AdvertisingNav } from "./AdvertisingNav";
import { CreativePreview } from "./CreativePreview";

type MetaHierarchyLevel = "campaigns" | "adsets" | "ads" | "creatives";
type LevelData =
  | { level: "campaigns"; response: CampaignAnalyticsList }
  | { level: "adsets"; response: AdSetAnalyticsList }
  | { level: "ads"; response: AdAnalyticsList }
  | { level: "creatives"; response: CreativeAnalyticsList };

type Days = 7 | 14 | 30 | 60 | 90;
const dayOptions: Days[] = [7, 14, 30, 60, 90];

const levelMeta: Record<MetaHierarchyLevel, { title: string; description: string }> = {
  campaigns: { title: "Campaigns", description: "Meta campaign delivery with spend, traffic, purchases, efficiency, budget context, and period-over-period movement." },
  adsets: { title: "Ad Sets", description: "Budget, optimization and delivery performance at ad-set level." },
  ads: { title: "Ads", description: "Ad-level spend, outcomes, creative context and mapped product scope." },
  creatives: { title: "Creatives", description: "Creative performance, delivery changes and observed video-retention evidence." },
};

export function MetaHierarchyScreen({ level }: { level: MetaHierarchyLevel }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const locallyConnected = store?.metaConnection?.status === "ACTIVE";
  const [page, setPage] = useState(1);
  const [days, setDays] = useState<Days>(30);
  const [query, setQuery] = useState("");
  const status = useApiResource<MetaStatus>(storeId ? `meta-status:${storeId}` : null, () => getMetaStatus(storeId!));
  const canLoadAnalytics = Boolean(storeId && (locallyConnected || status.data?.connected));
  const analytics = useApiResource<LevelData>(
    canLoadAnalytics ? `meta-analytics:${storeId}:${level}:${page}:${days}` : null,
    async () => {
      const listQuery = { days, page, limit: 50 };
      if (level === "campaigns") return { level, response: await getCampaignAnalytics(storeId!, listQuery) };
      if (level === "adsets") return { level, response: await getAdSetAnalytics(storeId!, listQuery) };
      if (level === "ads") return { level, response: await getAdAnalytics(storeId!, listQuery) };
      return { level, response: await getCreativeAnalytics(storeId!, listQuery) };
    },
  );

  const meta = levelMeta[level];
  const needle = query.trim().toLowerCase();
  if (!store) return null;
  const providerReady = status.data ? Boolean(status.data.connected && status.data.configured) : locallyConnected;

  if (!providerReady && status.loading && !status.data) return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description="Loading Meta connection…" /><AdvertisingNav /><div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div></div>;
  if (!providerReady && status.error && !status.data) return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} /><AdvertisingNav /><StatePanel tone="error" title="Meta connection status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry Meta status</button>} /></div>;
  if (!providerReady && status.data) return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} /><AdvertisingNav /><StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open this view." description="Select an ad account and sync Insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>} /></div>;

  const response = analytics.data?.response;
  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · Meta"
        title={meta.title}
        description={meta.description}
        actions={<div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3 py-2 text-sm"><span className="opacity-60">Range</span><select className="bg-transparent font-semibold outline-none" value={days} onChange={(event) => { setDays(Number(event.target.value) as Days); setPage(1); }}>{dayOptions.map((value) => <option key={value} value={value}>{value} days</option>)}</select></label><button className="secondary-button" type="button" disabled={analytics.loading} onClick={() => void Promise.all([analytics.reload(), status.reload()])}>{analytics.loading ? "Refreshing…" : "Refresh"}</button></div>}
      />
      <AdvertisingNav />

      {status.error && locallyConnected ? <div className="analytics-note">Meta status refresh failed, but cached connection state is active. Analytics data below is loaded independently.</div> : null}

      {response ? <section className="v1-context-bar"><div className="v1-context-main"><SourceBadge source="META" /><strong>{response.window.current.from} → {response.window.current.to}</strong><span>synced {relativeTime(status.data?.connection?.lastSyncedAt)}</span></div><div className="v1-context-caveat"><span>Previous</span><strong>{response.window.comparison.from} → {response.window.comparison.to}</strong></div></section> : null}

      {analytics.data?.level === "campaigns" ? <CampaignDashboard data={analytics.data.response} /> : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Meta Ads Manager view</span><h2>{meta.title}</h2></div><label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={`Search ${meta.title.toLowerCase()}`} /></label></div>
        {analytics.error ? <StatePanel tone="error" title={`${meta.title} could not be loaded.`} description={analytics.error} action={<button className="secondary-button" onClick={() => void analytics.reload()}>Retry</button>} /> : analytics.loading && !analytics.data ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : analytics.data?.level === "campaigns" ? <CampaignTable data={analytics.data.response} needle={needle} /> : analytics.data?.level === "adsets" ? <AdSetTable data={analytics.data.response} needle={needle} /> : analytics.data?.level === "ads" ? <AdTable data={analytics.data.response} needle={needle} /> : analytics.data?.level === "creatives" ? <CreativeGrid data={analytics.data.response} needle={needle} /> : null}
        {response ? <Pagination page={response.pagination.page} totalPages={response.pagination.totalPages} total={response.pagination.total} onPage={setPage} /> : null}
      </section>
    </div>
  );
}

function CampaignDashboard({ data }: { data: CampaignAnalyticsList }) {
  const currencies = [...new Set(data.items.map((item) => item.currency).filter((value): value is string => Boolean(value)))];
  const currency = currencies.length === 1 ? currencies[0]! : null;
  const totals = data.items.reduce((sum, item) => {
    sum.spend += item.current.spend;
    sum.impressions += item.current.impressions;
    sum.clicks += item.current.clicks;
    sum.purchases += item.current.purchases;
    sum.purchaseValue += item.current.purchaseValue;
    return sum;
  }, { spend: 0, impressions: 0, clicks: 0, purchases: 0, purchaseValue: 0 });
  const ctr = totals.impressions > 0 ? totals.clicks / totals.impressions : null;
  const roas = totals.spend > 0 ? totals.purchaseValue / totals.spend : null;
  const cpa = totals.purchases > 0 ? totals.spend / totals.purchases : null;
  const active = data.items.filter((item) => (item.entity.effectiveStatus ?? item.entity.configuredStatus) === "ACTIVE").length;
  return (
    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
      <DashboardMetric label="Campaigns" value={formatNumber(data.pagination.total)} detail={`${active} active on loaded page`} />
      <DashboardMetric label="Spend" value={currency ? formatMoney(totals.spend, currency) : formatNumber(totals.spend)} detail={currency ?? "Multiple currencies"} />
      <DashboardMetric label="Impressions" value={formatNumber(totals.impressions)} detail="Meta delivery" />
      <DashboardMetric label="Clicks" value={formatNumber(totals.clicks)} detail={ctr == null ? "CTR unavailable" : `${(ctr * 100).toFixed(2)}% CTR`} />
      <DashboardMetric label="Purchases" value={formatNumber(totals.purchases)} detail="Meta-attributed" />
      <DashboardMetric label="ROAS" value={formatRatio(roas)} detail="Provider attributed" />
      <DashboardMetric label="CPA" value={currency && cpa != null ? formatMoney(cpa, currency) : cpa == null ? "—" : cpa.toFixed(2)} detail="Provider purchases" />
    </section>
  );
}

function DashboardMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi min-w-0"><span>{label}</span><strong className="truncate">{value}</strong><small>{detail}</small></div>;
}

function CampaignTable({ data, needle }: { data: CampaignAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.objective ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No campaigns match this page." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Campaign</th><th>Status</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>CPA</th><th>ROAS</th><th>Spend change</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaCampaignId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{titleCase(entity.objective)}</td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><td>{currency ? formatMoney(current.spend, currency) : current.spend ? formatNumber(current.spend) : "—"}</td><td>{formatNumber(current.impressions)}</td><td>{formatNumber(current.clicks)}</td><td>{formatPercent(current.ctr)}</td><td>{formatNumber(current.purchases)}</td><td>{current.cpa != null && currency ? formatMoney(current.cpa, currency) : "—"}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatChange(change.spend)}</td><td><Link className="row-action" href={`/app/ads/campaigns/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function AdSetTable({ data, needle }: { data: AdSetAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.optimizationGoal ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ad sets match this page." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Ad set</th><th>Status</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>Spend change</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaAdSetId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{entity.campaign.name}</td><td><div className="v1-table-primary"><strong>{titleCase(entity.optimizationGoal)}</strong><span>{titleCase(entity.billingEvent)}</span></div></td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><MetricCells currency={currency} current={current} /><td>{formatChange(change.spend)}</td><td><Link className="row-action" href={`/app/ads/ad-sets/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function AdTable({ data, needle }: { data: AdAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.adSet.name} ${entity.creative?.title ?? ""} ${entity.targetScope ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ads match this page." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Ad / creative</th><th>Status</th><th>Scope</th><th>Campaign</th><th>Ad set</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>Spend change</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><AdCell ad={entity} /></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td><div className="v1-table-primary"><strong>{titleCase(entity.targetScope ?? "UNKNOWN")}</strong><span>{formatScopeConfidence(entity.targetScopeConfidence)}</span></div></td><td>{entity.campaign.name}</td><td>{entity.adSet.name}</td><MetricCells currency={currency} current={current} /><td>{formatChange(change.spend)}</td><td><Link className="row-action" href={`/app/ads/ads/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function CreativeGrid({ data, needle }: { data: CreativeAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name ?? ""} ${entity.title ?? ""} ${entity.body ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No creatives match this page." />;
  return <div className="v1-creative-grid">{items.map(({ entity, currency, current, change, videoRetention }) => {
    const isVideo = Boolean(entity.videoId) || Boolean(videoRetention && videoRetention.status !== "NOT_VIDEO");
    const title = entity.title ?? entity.name ?? "Untitled creative";
    return <article className="v1-creative-card" key={entity.id}><CreativePreview thumbnailUrl={entity.thumbnailUrl} imageUrl={entity.imageUrl} alt={title} /><div className="v1-creative-body"><div className="v1-creative-title"><strong>{title}</strong><SourceBadge source="META" /></div><p>{entity.body ?? "No primary text was returned for this creative."}</p><div className="v1-creative-metrics"><div><span>Spend</span><strong>{currency ? formatMoney(current.spend, currency) : "—"}</strong></div><div><span>CTR</span><strong>{formatPercent(current.ctr)}</strong></div><div><span>ROAS</span><strong>{formatRatio(current.providerRoas)}</strong></div></div><CreativeRetentionSummary entityIsVideo={isVideo} retention={videoRetention} /><div className="v1-creative-foot"><span>{formatChange(change.spend)} spend vs prior</span><span>{titleCase(entity.callToActionType)}</span></div><Link className="row-action mt-3 inline-flex" href={`/app/ads/creatives/${entity.id}`}>{isVideo ? "Inspect retention ↗" : "Inspect creative ↗"}</Link></div></article>;
  })}</div>;
}

function CreativeRetentionSummary({ entityIsVideo, retention }: { entityIsVideo: boolean; retention: CreativeVideoRetention | null }) {
  if (!entityIsVideo || retention?.status === "NOT_VIDEO") return <div className="mt-4 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800"><strong>Video retention</strong><span className="mt-1 block opacity-60">Not applicable to this creative format.</span></div>;
  if (!retention) return <div className="mt-4 rounded-xl border border-zinc-200 p-3 text-sm dark:border-zinc-800"><strong>Video retention</strong><span className="mt-1 block opacity-60">Retention evidence unavailable until Meta video analytics are refreshed.</span></div>;
  const current = retention.current;
  return <div className="mt-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Video retention</strong><StatusBadge status={retention.status} tone={retentionStatusTone(retention.status)} /></div>{current ? <div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><span className="block text-xs opacity-55">25% reached</span><strong>{formatPercent(current.rates.to25)}</strong></div><div><span className="block text-xs opacity-55">Completion</span><strong>{formatPercent(current.rates.completion)}</strong></div><div><span className="block text-xs opacity-55">Largest loss</span><strong>{retention.status === "READY" && current.largestDropStage ? retentionStageLabel(current.largestDropStage) : "No diagnosis"}</strong></div></div> : <p className="mt-2 text-sm opacity-60">No Meta video-retention metrics were returned in the current window.</p>}<p className="mt-2 text-xs opacity-55">{retention.evidenceQuality} evidence · observed Meta checkpoints, not semantic hook/body analysis.</p></div>;
}

function retentionStageLabel(stage: CreativeVideoRetentionStage) {
  if (stage === "START_TO_25") return "Start–25%";
  if (stage === "P25_TO_50") return "25–50%";
  if (stage === "P50_TO_75") return "50–75%";
  if (stage === "P75_TO_95") return "75–95%";
  return "95–100%";
}
function retentionStatusTone(status: CreativeVideoRetention["status"]) { if (status === "READY") return "good" as const; if (status === "INCONSISTENT_PROVIDER_DATA") return "danger" as const; return "warn" as const; }
function MetricCells({ currency, current }: { currency: string | null; current: { spend: number; purchases: number; providerRoas: number | null; ctr: number | null } }) { return <><td>{currency ? formatMoney(current.spend, currency) : current.spend ? "Currency unavailable" : "—"}</td><td>{formatNumber(current.purchases)}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatPercent(current.ctr)}</td></>; }
function AdCell({ ad }: { ad: MetaAdAnalyticsEntity }) { return <div className="v1-creative-cell"><CreativePreview thumbnailUrl={ad.creative?.thumbnailUrl} imageUrl={ad.creative?.imageUrl} alt={ad.creative?.title ?? ad.name} className="v1-creative-thumb" /><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.metaAdId}</span></div></div>; }
function minorMoney(value: string | number | null | undefined, currency: string | null | undefined) { if (value == null || !currency) return "—"; const parsed = Number(value); return Number.isFinite(parsed) ? formatMoney(parsed / 100, currency) : "—"; }
function formatScopeConfidence(value: string | number | null | undefined) { if (value == null) return "No confidence returned"; const parsed = Number(value); return Number.isFinite(parsed) ? `${Math.round(parsed * 100)}% confidence` : "No confidence returned"; }
function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) { return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} entities · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>; }
