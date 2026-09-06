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
import {
  getAdAnalytics,
  getAdSetAnalytics,
  getCampaignAnalytics,
  getCreativeAnalytics,
} from "../ads-analytics.api";
import type {
  AdAnalyticsList,
  AdSetAnalyticsList,
  CampaignAnalyticsList,
  CreativeAnalyticsList,
  MetaAdAnalyticsEntity,
  MetaAdSetAnalyticsEntity,
  MetaCampaignAnalyticsEntity,
  MetaCreativeAnalyticsEntity,
} from "../ads-analytics.types";

type MetaHierarchyLevel = "campaigns" | "adsets" | "ads" | "creatives";
type LevelData =
  | { level: "campaigns"; response: CampaignAnalyticsList }
  | { level: "adsets"; response: AdSetAnalyticsList }
  | { level: "ads"; response: AdAnalyticsList }
  | { level: "creatives"; response: CreativeAnalyticsList };

const levelMeta: Record<MetaHierarchyLevel, { title: string; description: string }> = {
  campaigns: { title: "Campaigns", description: "Historical Meta campaign delivery with backend-computed comparison metrics and provider-supplied budget/status context." },
  adsets: { title: "Ad Sets", description: "Optimization, billing and delivery at ad-set grain with a real immediately-preceding comparison period." },
  ads: { title: "Ads", description: "Ad-level delivery and creative context from the stable historical analytics read model." },
  creatives: { title: "Creatives", description: "Creative-level historical delivery. Fatigue remains an observed deterministic finding, never a predicted probability." },
};

export function MetaHierarchyScreen({ level }: { level: MetaHierarchyLevel }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const status = useApiResource<MetaStatus>(
    storeId ? `meta-status:${storeId}` : null,
    () => getMetaStatus(storeId!),
  );
  const ready = Boolean(status.data?.connected && status.data.configured);
  const analytics = useApiResource<LevelData>(
    storeId && ready ? `meta-analytics:${storeId}:${level}:${page}` : null,
    async () => {
      const listQuery = { days: 30, page, limit: 50 };
      if (level === "campaigns") return { level, response: await getCampaignAnalytics(storeId!, listQuery) };
      if (level === "adsets") return { level, response: await getAdSetAnalytics(storeId!, listQuery) };
      if (level === "ads") return { level, response: await getAdAnalytics(storeId!, listQuery) };
      return { level, response: await getCreativeAnalytics(storeId!, listQuery) };
    },
  );

  const meta = levelMeta[level];
  const needle = query.trim().toLowerCase();

  if (!store) return null;

  if (status.loading) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow="Advertising · Meta" title={meta.title} description="Reading Meta connection state…" /><div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div></div>;
  }

  if (!ready) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} />
        <StatePanel eyebrow="META REQUIRED" title="Connect and configure Meta Ads to open this view." description="Core historical advertising analytics require a selected Meta ad account and synced Insights." action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>} />
      </div>
    );
  }

  const response = analytics.data?.response;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · Meta historical analytics"
        title={meta.title}
        description={meta.description}
        actions={<><Link className="secondary-button" href="/app/ads">Advertising overview</Link><button className="secondary-button" type="button" onClick={() => void analytics.reload()}>Refresh</button></>}
      />

      {response ? (
        <section className="v1-context-bar">
          <div className="v1-context-main"><SourceBadge source="META" /><strong>{response.window.current.from} → {response.window.current.to}</strong><span>Insights synced {relativeTime(status.data?.connection?.lastSyncedAt)}</span></div>
          <div className="v1-context-caveat"><span>Comparison</span><strong>{response.window.comparison.from} → {response.window.comparison.to}</strong></div>
        </section>
      ) : null}

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div><span>Meta hierarchy</span><h2>{meta.title}</h2></div>
          <label className="v1-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${meta.title.toLowerCase()}`} /></label>
        </div>

        {analytics.error ? <StatePanel tone="error" title={`${meta.title} could not be loaded.`} description={analytics.error} action={<button className="secondary-button" onClick={() => void analytics.reload()}>Retry</button>} />
          : analytics.loading ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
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

function CampaignTable({ data, needle }: { data: CampaignAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.objective ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No campaigns match this view." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Campaign</th><th>Status</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>Spend change</th></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaCampaignId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{titleCase(entity.objective)}</td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><MetricCells currency={currency} current={current} /><td>{formatChange(change.spend)}</td></tr>)}</tbody></table></div>;
}

function AdSetTable({ data, needle }: { data: AdSetAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.optimizationGoal ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ad sets match this view." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Ad set</th><th>Status</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>Spend change</th></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><div className="v1-table-primary"><strong>{entity.name}</strong><span>{entity.metaAdSetId}</span></div></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td>{entity.campaign.name}</td><td><div className="v1-table-primary"><strong>{titleCase(entity.optimizationGoal)}</strong><span>{titleCase(entity.billingEvent)}</span></div></td><td>{minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)}</td><MetricCells currency={currency} current={current} /><td>{formatChange(change.spend)}</td></tr>)}</tbody></table></div>;
}

function AdTable({ data, needle }: { data: AdAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name} ${entity.campaign.name} ${entity.adSet.name} ${entity.creative?.title ?? ""} ${entity.targetScope ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No ads match this view." />;
  return <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Ad / creative</th><th>Status</th><th>Scope</th><th>Campaign</th><th>Ad set</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>Spend change</th><th /></tr></thead><tbody>{items.map(({ entity, currency, current, change }) => <tr key={entity.id}><td><AdCell ad={entity} /></td><td><StatusBadge status={entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN"} /></td><td><div className="v1-table-primary"><strong>{titleCase(entity.targetScope ?? "UNKNOWN")}</strong><span>{formatScopeConfidence(entity.targetScopeConfidence)}</span></div></td><td>{entity.campaign.name}</td><td>{entity.adSet.name}</td><MetricCells currency={currency} current={current} /><td>{formatChange(change.spend)}</td><td><Link className="row-action" href={`/app/ads/ads/${entity.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table></div>;
}

function CreativeGrid({ data, needle }: { data: CreativeAnalyticsList; needle: string }) {
  const items = data.items.filter(({ entity }) => !needle || `${entity.name ?? ""} ${entity.title ?? ""} ${entity.body ?? ""}`.toLowerCase().includes(needle));
  if (!items.length) return <StatePanel title="No creatives match this view." />;
  return <div className="v1-creative-grid">{items.map(({ entity, currency, current, change }) => {
    const image = entity.thumbnailUrl ?? entity.imageUrl ?? undefined;
    return <article className="v1-creative-card" key={entity.id}><div className="v1-creative-preview" style={image ? { backgroundImage: `url(${image})` } : undefined}>{!image ? <span>Meta creative</span> : null}</div><div className="v1-creative-body"><div className="v1-creative-title"><strong>{entity.title ?? entity.name ?? "Untitled creative"}</strong><SourceBadge source="META" /></div><p>{entity.body ?? "No primary text was returned for this creative."}</p><div className="v1-creative-metrics"><div><span>Spend</span><strong>{currency ? formatMoney(current.spend, currency) : "—"}</strong></div><div><span>CTR</span><strong>{formatPercent(current.ctr)}</strong></div><div><span>ROAS</span><strong>{formatRatio(current.providerRoas)}</strong></div></div><div className="v1-creative-foot"><span>{formatChange(change.spend)} spend vs prior</span><span>{titleCase(entity.callToActionType)}</span></div></div></article>;
  })}</div>;
}

function MetricCells({ currency, current }: { currency: string | null; current: { spend: number; purchases: number; providerRoas: number | null; ctr: number | null } }) {
  return <><td>{currency ? formatMoney(current.spend, currency) : current.spend ? "Currency unavailable" : "—"}</td><td>{formatNumber(current.purchases)}</td><td>{formatRatio(current.providerRoas)}</td><td>{formatPercent(current.ctr)}</td></>;
}

function AdCell({ ad }: { ad: MetaAdAnalyticsEntity }) {
  const image = ad.creative?.thumbnailUrl ?? undefined;
  return <div className="v1-creative-cell"><div className="v1-creative-thumb" style={image ? { backgroundImage: `url(${image})` } : undefined}>{!image ? "M" : null}</div><div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.metaAdId}</span></div></div>;
}

function minorMoney(value: string | number | null | undefined, currency: string | null | undefined) {
  if (value == null || !currency) return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  return formatMoney(parsed / 100, currency);
}

function formatScopeConfidence(value: string | number | null | undefined) {
  if (value == null) return "No confidence returned";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "No confidence returned";
  return `${Math.round(parsed * 100)}% confidence`;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} entities · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}

// Keep explicit entity imports checked by TypeScript as the backend evolves.
void (null as unknown as MetaCampaignAnalyticsEntity | MetaAdSetAnalyticsEntity | MetaCreativeAnalyticsEntity);
