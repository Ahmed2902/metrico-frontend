"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
import type {
  AdAnalyticsList,
  AdSetAnalyticsList,
  CampaignAnalyticsList,
  CreativeAnalyticsList,
  CreativeVideoRetention,
  CreativeVideoRetentionStage,
  MetaAdAnalyticsEntity,
} from "../ads-analytics.types";
import type { MetaMetrics } from "@/modules/analytics/analytics.types";
import { AdvertisingNav } from "./AdvertisingNav";
import { CreativePreview } from "./CreativePreview";

type MetaHierarchyLevel = "campaigns" | "adsets" | "ads" | "creatives";
type LevelData =
  | { level: "campaigns"; response: CampaignAnalyticsList }
  | { level: "adsets"; response: AdSetAnalyticsList }
  | { level: "ads"; response: AdAnalyticsList }
  | { level: "creatives"; response: CreativeAnalyticsList };

type DayRange = 7 | 14 | 30 | 90;
const dayRanges: DayRange[] = [7, 14, 30, 90];

const levelMeta: Record<MetaHierarchyLevel, { title: string; description: string }> = {
  campaigns: { title: "Campaigns", description: "Meta-style delivery reporting with spend, results, efficiency, traffic and period movement." },
  adsets: { title: "Ad Sets", description: "Budget, optimization, delivery and result efficiency at ad-set level." },
  ads: { title: "Ads", description: "Ad-level delivery, outcomes, creative context and mapped Shopify scope." },
  creatives: { title: "Creatives", description: "Creative delivery plus observed Meta video-retention checkpoints where applicable." },
};

export function MetaHierarchyScreen({ level }: { level: MetaHierarchyLevel }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const locallyConnected = store?.metaConnection?.status === "ACTIVE";
  const [page, setPage] = useState(1);
  const [days, setDays] = useState<DayRange>(30);
  const [query, setQuery] = useState("");
  const status = useApiResource<MetaStatus>(storeId ? `meta-status:${storeId}` : null, () => getMetaStatus(storeId!));
  const canLoadAnalytics = Boolean(storeId && (locallyConnected || status.data?.connected));
  const analytics = useApiResource<LevelData>(
    canLoadAnalytics ? `meta-analytics:${storeId}:${level}:${days}:${page}` : null,
    async () => {
      const listQuery = { days, page, limit: 100 };
      if (level === "campaigns") return { level, response: await getCampaignAnalytics(storeId!, listQuery) };
      if (level === "adsets") return { level, response: await getAdSetAnalytics(storeId!, listQuery) };
      if (level === "ads") return { level, response: await getAdAnalytics(storeId!, listQuery) };
      return { level, response: await getCreativeAnalytics(storeId!, listQuery) };
    },
  );

  if (!store) return null;
  const meta = levelMeta[level];
  const needle = query.trim().toLowerCase();
  const providerReady = status.data ? Boolean(status.data.connected && status.data.configured) : locallyConnected;

  if (!providerReady && status.loading && !status.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description="Loading Meta connection…" /><AdvertisingNav /><div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div></div>;
  }
  if (!providerReady && status.error && !status.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} /><AdvertisingNav /><StatePanel tone="error" title="Meta connection status could not be loaded." description={status.error} action={<button className="secondary-button" type="button" onClick={() => void status.reload()}>Retry Meta status</button>} /></div>;
  }
  if (!providerReady && status.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} /><AdvertisingNav /><StatePanel eyebrow="META REQUIRED" title="Connect Meta Ads to open this view." description="Select an ad account and sync Insights from Integrations." action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>} /></div>;
  }

  const response = analytics.data?.response;
  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} actions={<button className="secondary-button" type="button" disabled={analytics.loading} onClick={() => void Promise.all([analytics.reload(), status.reload()])}>{analytics.loading ? "Refreshing…" : "Refresh"}</button>} />
      <AdvertisingNav />

      <section className="meta-report-controls" aria-label="Reporting period">
        <div><strong>Reporting window</strong><span>Selected period compared with the immediately preceding period.</span></div>
        <div className="meta-range-buttons">{dayRanges.map((value) => <button className={days === value ? "active" : ""} key={value} type="button" onClick={() => { setDays(value); setPage(1); }}>{value} days</button>)}</div>
      </section>

      {status.error && locallyConnected ? <div className="analytics-note">Meta status refresh failed, but cached connection state is active. Reporting below is loaded independently.</div> : null}
      {response ? <section className="v1-context-bar"><div className="v1-context-main"><SourceBadge source="META" /><strong>{response.window.current.from} → {response.window.current.to}</strong><span>synced {relativeTime(status.data?.connection?.lastSyncedAt)}</span></div><div className="v1-context-caveat"><span>Previous</span><strong>{response.window.comparison.from} → {response.window.comparison.to}</strong></div></section> : null}
      {analytics.data?.level === "campaigns" ? <CampaignDashboard data={analytics.data.response} /> : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Meta provider reporting</span><h2>{meta.title}</h2></div><label className="v1-search"><span aria-hidden="true">⌕</span><input aria-label={`Search ${meta.title}`} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search this page" /></label></div>
        {analytics.error ? <StatePanel tone="error" title={`${meta.title} could not be loaded.`} description={analytics.error} action={<button className="secondary-button" onClick={() => void analytics.reload()}>Retry</button>} />
          : analytics.loading && !analytics.data ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
          : analytics.data?.level === "campaigns" ? <CampaignTable data={analytics.data.response} needle={needle} />
          : analytics.data?.level === "adsets" ? <AdSetTable data={analytics.data.response} needle={needle} />
          : analytics.data?.level === "ads" ? <AdTable data={analytics.data.response} needle={needle} />
          : analytics.data?.level === "creatives" ? <CreativeGrid data={analytics.data.response} needle={needle} />
          : null}
        {response ? <Pagination page={response.pagination.page} totalPages={response.pagination.totalPages} total={response.pagination.total} onPage={setPage} /> : null}
      </section>
    </div>
  );
}

function CampaignDashboard({ data }: { data: CampaignAnalyticsList }) {
  const totals = useMemo(() => sumMetrics(data.items.map((item) => item.current)), [data.items]);
  const currency = data.items.find((item) => item.currency)?.currency ?? null;
  return <section className="meta-campaign-dashboard"><MetricCard label="Amount spent" value={currency ? formatMoney(totals.spend, currency) : formatNumber(totals.spend)} detail={`${formatNumber(data.pagination.total)} campaigns`} /><MetricCard label="Purchases" value={formatNumber(totals.purchases)} detail="Meta-attributed results" /><MetricCard label="Purchase ROAS" value={formatRatio(totals.providerRoas)} detail="Attributed value ÷ spend" /><MetricCard label="Cost per purchase" value={currency && totals.cpa != null ? formatMoney(totals.cpa, currency) : "—"} detail="Spend ÷ provider purchases" /><MetricCard label="Impressions" value={formatNumber(totals.impressions)} detail={`${formatNumber(totals.clicks)} clicks`} /><MetricCard label="CTR" value={formatPercent(totals.ctr)} detail={totals.cpm != null && currency ? `${formatMoney(totals.cpm, currency)} CPM` : "Traffic efficiency"} /></section>;
}

function CampaignTable({ data, needle }: { data: CampaignAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.objective ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No campaigns match this page." />;
  return <div className="table-wrap meta-table-wrap"><table className="v1-analytics-table meta-dense-table"><thead><tr><th>Campaign</th><th>Delivery</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Results</th><th>Cost / result</th><th>ROAS</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>CPM</th><th>Frequency</th><th>Spend change</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaCampaignId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{titleCase(entity.objective)}</td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><td>{currency ? formatMoney(current.spend, currency) : formatNumber(current.spend)}</td><td>{formatNumber(current.purchases)}</td><td>{currency && current.cpa != null ? formatMoney(current.cpa, currency) : "—"}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatNumber(current.impressions)}</td><td>{formatNumber(current.clicks)}</td><td>{formatPercent(current.ctr)}</td><td>{currency && current.cpm != null ? formatMoney(current.cpm, currency) : "—"}</td><td>{current.averageDailyFrequency?.toFixed(2) ?? "—"}</td><td>{formatChange(change.spend)}</td><td><Link className="row-action" href={`/app/ads/campaigns/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function AdSetTable({ data, needle }: { data: AdSetAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.optimizationGoal ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ad sets match this page." />;
  return <div className="table-wrap meta-table-wrap"><table className="v1-analytics-table meta-dense-table"><thead><tr><th>Ad set</th><th>Delivery</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Results</th><th>CPA</th><th>ROAS</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaAdSetId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{entity.campaign.name}</td><td>{titleCase(entity.optimizationGoal)}</td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><td>{currency ? formatMoney(current.spend, currency) : formatNumber(current.spend)}</td><td>{formatNumber(current.purchases)}</td><td>{currency && current.cpa != null ? formatMoney(current.cpa, currency) : "—"}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatNumber(current.impressions)}</td><td>{formatNumber(current.clicks)}</td><td>{formatPercent(current.ctr)}</td><td><Link className="row-action" href={`/app/ads/ad-sets/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function AdTable({ data, needle }: { data: AdAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.adSet.name} ${entity.creative?.title ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ads match this page." />;
  return <div className="table-wrap meta-table-wrap"><table className="v1-analytics-table meta-dense-table"><thead><tr><th>Ad / creative</th><th>Delivery</th><th>Scope</th><th>Campaign</th><th>Ad set</th><th>Spend</th><th>Results</th><th>CPA</th><th>ROAS</th><th>Impressions</th><th>CTR</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current }) => <tr key={entity.id}><td><AdCell ad={entity} /></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{titleCase(entity.targetScope ?? "UNKNOWN")}</td><td>{entity.campaign.name}</td><td>{entity.adSet.name}</td><td>{currency ? formatMoney(current.spend, currency) : formatNumber(current.spend)}</td><td>{formatNumber(current.purchases)}</td><td>{currency && current.cpa != null ? formatMoney(current.cpa, currency) : "—"}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatNumber(current.impressions)}</td><td>{formatPercent(current.ctr)}</td><td><Link className="row-action" href={`/app/ads/ads/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function CreativeGrid({ data, needle }: { data: CreativeAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name ?? ""} ${entity.title ?? ""} ${entity.body ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No creatives match this page." />;
  return <div className="v1-creative-grid">{items.map(({ entity, currency, current, change, videoRetention }) => { const isVideo = Boolean(entity.videoId) || Boolean(videoRetention && videoRetention.status !== "NOT_VIDEO"); const title = entity.title ?? entity.name ?? "Untitled creative"; return <article className="v1-creative-card" key={entity.id}><CreativePreview thumbnailUrl={entity.thumbnailUrl} imageUrl={entity.imageUrl} alt={title} /><div className="v1-creative-body"><div className="v1-creative-title"><strong>{title}</strong><SourceBadge source="META" /></div><p>{entity.body ?? "No primary text was returned for this creative."}</p><div className="v1-creative-metrics"><div><span>Spend</span><strong>{currency ? formatMoney(current.spend, currency) : "—"}</strong></div><div><span>CTR</span><strong>{formatPercent(current.ctr)}</strong></div><div><span>ROAS</span><strong>{formatRatio(current.providerRoas)}</strong></div></div><CreativeRetentionSummary entityIsVideo={isVideo} retention={videoRetention} /><div className="v1-creative-foot"><span>{formatChange(change.spend)} spend vs prior</span><span>{titleCase(entity.callToActionType)}</span></div><Link className="row-action mt-3 inline-flex" href={`/app/ads/creatives/${entity.id}`}>{isVideo ? "Inspect retention ↗" : "Inspect creative ↗"}</Link></div></article>; })}</div>;
}

function CreativeRetentionSummary({ entityIsVideo, retention }: { entityIsVideo: boolean; retention: CreativeVideoRetention | null }) {
  if (!entityIsVideo || retention?.status === "NOT_VIDEO") return <div className="creative-retention-mini"><strong>Video retention</strong><span>Not applicable to this creative format.</span></div>;
  if (!retention?.current) return <div className="creative-retention-mini"><strong>Video retention</strong><span>No current Meta retention evidence.</span></div>;
  return <div className="creative-retention-mini"><div><strong>Video retention</strong><StatusBadge status={retention.status} tone={retentionStatusTone(retention.status)} /></div><div className="creative-retention-mini-metrics"><span>25% <strong>{formatPercent(retention.current.rates.to25)}</strong></span><span>100% <strong>{formatPercent(retention.current.rates.completion)}</strong></span><span>Largest loss <strong>{retention.current.largestDropStage ? retentionStageLabel(retention.current.largestDropStage) : "—"}</strong></span></div></div>;
}

function AdCell({ ad }: { ad: MetaAdAnalyticsEntity }) { const title = ad.creative?.title ?? ad.name; return <div className="v1-creative-cell"><CreativePreview className="v1-creative-thumb" thumbnailUrl={ad.creative?.thumbnailUrl} imageUrl={ad.creative?.imageUrl} alt={title} /><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.metaAdId}</span></div></div>; }
function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) { return <div className="meta-metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>; }
function sumMetrics(rows: MetaMetrics[]): MetaMetrics { const spend = rows.reduce((s,r)=>s+r.spend,0); const impressions=rows.reduce((s,r)=>s+r.impressions,0); const clicks=rows.reduce((s,r)=>s+r.clicks,0); const purchases=rows.reduce((s,r)=>s+r.purchases,0); const purchaseValue=rows.reduce((s,r)=>s+r.purchaseValue,0); return { spend, impressions, clicks, purchases, purchaseValue, providerRoas:spend>0?purchaseValue/spend:null, cpa:purchases>0?spend/purchases:null, ctr:impressions>0?clicks/impressions:null, cpc:clicks>0?spend/clicks:null, cpm:impressions>0?spend/impressions*1000:null, averageDailyFrequency:null }; }
function Pagination({ page,totalPages,total,onPage }:{page:number;totalPages:number;total:number;onPage(page:number):void}) { return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} rows · page {page} of {Math.max(1,totalPages)}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page<=1} onClick={()=>onPage(page-1)}>Previous</button><button className="secondary-button" type="button" disabled={page>=totalPages} onClick={()=>onPage(page+1)}>Next</button></div></div>; }
function minorMoney(value:string|number|null|undefined,currency:string|null){ if(value==null||!currency)return "—"; const n=Number(value); return Number.isFinite(n)?formatMoney(n/100,currency):"—"; }
function retentionStatusTone(status:CreativeVideoRetention["status"]){ if(status==="READY")return "good" as const; if(status==="INCONSISTENT_PROVIDER_DATA")return "danger" as const; return "warn" as const; }
function retentionStageLabel(stage:CreativeVideoRetentionStage){ if(stage==="START_TO_25")return "Start–25%"; if(stage==="P25_TO_50")return "25–50%"; if(stage==="P50_TO_75")return "50–75%"; if(stage==="P75_TO_95")return "75–95%"; return "95–100%"; }
