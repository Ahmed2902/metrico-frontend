"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  MetaAd,
  MetaAdSet,
  MetaCampaign,
  MetaInsight,
  MetaStatus,
} from "@/modules/advertising/advertising.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { aggregateMeta, dateWindow, type PaidSummary } from "../paid-monitoring";

type MetaHierarchyLevel = "campaigns" | "adsets" | "ads" | "creatives";

const levelMeta: Record<MetaHierarchyLevel, { title: string; description: string }> = {
  campaigns: {
    title: "Campaigns",
    description: "Historical Meta campaign delivery with provider-supplied status, objective and budget context. Comparison-period analytics will move to the backend V1 read model.",
  },
  adsets: {
    title: "Ad Sets",
    description: "Inspect optimization, billing and delivery at ad-set grain without inferring budget from realized spend.",
  },
  ads: {
    title: "Ads",
    description: "Review ad-level delivery, creative context and Shopify mapping confidence. Low-confidence mappings stay visibly uncertain.",
  },
  creatives: {
    title: "Creatives",
    description: "Creative evidence from the current Meta ad hierarchy. V1 fatigue signals will be historical symptoms, never predicted probabilities.",
  },
};

export function MetaHierarchyScreen({ level }: { level: MetaHierarchyLevel }) {
  const { store } = useSession();
  const [query, setQuery] = useState("");
  const window = useMemo(() => dateWindow(14), []);

  const status = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null);
  const ready = Boolean(status.data?.connected && status.data.configured);
  const campaigns = useStorePagedResource<MetaCampaign>(ready ? "/integrations/meta/campaigns" : null, 20);
  const adSets = useStorePagedResource<MetaAdSet>(ready ? "/integrations/meta/adsets" : null, 20);
  const ads = useStorePagedResource<MetaAd>(ready ? "/integrations/meta/ads" : null, 20);
  const insights = useStorePagedResource<MetaInsight>(
    ready ? `/integrations/meta/insights?from=${window.from}&to=${window.to}` : null,
    50,
  );

  if (!store) return null;

  const meta = levelMeta[level];
  if (status.loading) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · Meta" title={meta.title} description="Reading the selected Meta account and current synced hierarchy." />
        <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="feature-page v1-meta-hierarchy">
        <PageHeader eyebrow="Advertising · Meta" title={meta.title} description={meta.description} />
        <StatePanel
          eyebrow="META REQUIRED"
          title="Connect and configure Meta Ads to open this view."
          description="Stride V1 launches around Shopify business truth plus Meta paid-media evidence. Core advertising analytics only require the base read permission and a selected ad account."
          action={<Link className="primary-button" href="/app/integrations">Open integrations</Link>}
        />
      </div>
    );
  }

  const metrics =
    level === "campaigns"
      ? aggregateMeta(insights.data?.items ?? [], "campaign")
      : level === "adsets"
        ? aggregateMeta(insights.data?.items ?? [], "adSet")
        : aggregateMeta(insights.data?.items ?? [], "ad");
  const q = query.trim().toLowerCase();

  const loading = campaigns.loading || adSets.loading || ads.loading || insights.loading;
  const error = campaigns.error ?? adSets.error ?? ads.error ?? insights.error;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Advertising · Meta"
        title={meta.title}
        description={meta.description}
        actions={<Link className="secondary-button" href="/app/ads">Advertising overview</Link>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main">
          <SourceBadge source="META" />
          <strong>Current 14-day provider window</strong>
          <span>Data through {relativeTime(status.data?.connection?.lastSyncedAt)}</span>
        </div>
        <div className="v1-context-caveat">
          <span>Comparison</span>
          <strong>Backend V1 contract pending</strong>
        </div>
      </section>

      <section className="v1-hierarchy-summary">
        <div><span>Campaigns</span><strong>{formatNumber(campaigns.data?.total)}</strong></div>
        <div><span>Ad sets</span><strong>{formatNumber(adSets.data?.total)}</strong></div>
        <div><span>Ads</span><strong>{formatNumber(ads.data?.total)}</strong></div>
        <div><span>Insight rows</span><strong>{formatNumber(insights.data?.items.length)}</strong><small>{insights.data?.complete ? "Window complete" : "Partial window"}</small></div>
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar">
          <div>
            <span>Meta hierarchy</span>
            <h2>{meta.title}</h2>
          </div>
          <label className="v1-search">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${meta.title.toLowerCase()}`} />
          </label>
        </div>

        {error ? (
          <StatePanel tone="error" title={`${meta.title} could not be loaded.`} description={error} />
        ) : loading ? (
          <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div>
        ) : level === "campaigns" ? (
          <CampaignTable items={(campaigns.data?.items ?? []).filter((item) => !q || `${item.name} ${item.objective ?? ""}`.toLowerCase().includes(q))} metrics={metrics} complete={insights.data?.complete === true} />
        ) : level === "adsets" ? (
          <AdSetTable items={(adSets.data?.items ?? []).filter((item) => !q || `${item.name} ${item.campaign.name}`.toLowerCase().includes(q))} metrics={metrics} complete={insights.data?.complete === true} />
        ) : level === "ads" ? (
          <AdTable items={(ads.data?.items ?? []).filter((item) => !q || `${item.name} ${item.campaign.name} ${item.adSet.name}`.toLowerCase().includes(q))} metrics={metrics} complete={insights.data?.complete === true} />
        ) : (
          <CreativeGrid ads={(ads.data?.items ?? []).filter((item) => !q || `${item.creative?.title ?? ""} ${item.creative?.body ?? ""} ${item.name}`.toLowerCase().includes(q))} metrics={metrics} complete={insights.data?.complete === true} />
        )}
      </section>
    </div>
  );
}

function CampaignTable({ items, metrics, complete }: { items: MetaCampaign[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <StatePanel title="No campaigns match this view." />;
  return (
    <div className="table-wrap"><table className="v1-analytics-table">
      <thead><tr><th>Campaign</th><th>Status</th><th>Objective</th><th>Budget</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>CPC</th></tr></thead>
      <tbody>{items.map((item) => {
        const metric = metrics.get(item.metaCampaignId);
        return <tr key={item.metaCampaignId}>
          <td><div className="v1-table-primary"><strong>{item.name}</strong><span>{item.adAccount.name}</span></div></td>
          <td><StatusBadge status={item.effectiveStatus ?? item.configuredStatus ?? "UNKNOWN"} /></td>
          <td>{titleCase(item.objective)}</td>
          <td>{minorMoney(item.dailyBudgetMinor ?? item.lifetimeBudgetMinor, item.adAccount.currency)}</td>
          <PaidCells metric={metric} complete={complete} />
        </tr>;
      })}</tbody>
    </table></div>
  );
}

function AdSetTable({ items, metrics, complete }: { items: MetaAdSet[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <StatePanel title="No ad sets match this view." />;
  return (
    <div className="table-wrap"><table className="v1-analytics-table">
      <thead><tr><th>Ad set</th><th>Status</th><th>Campaign</th><th>Optimization</th><th>Budget</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>CPC</th></tr></thead>
      <tbody>{items.map((item) => {
        const metric = metrics.get(item.metaAdSetId);
        return <tr key={item.metaAdSetId}>
          <td><div className="v1-table-primary"><strong>{item.name}</strong><span>{item.metaAdSetId}</span></div></td>
          <td><StatusBadge status={item.effectiveStatus ?? item.configuredStatus ?? "UNKNOWN"} /></td>
          <td>{item.campaign.name}</td>
          <td><div className="v1-table-primary"><strong>{titleCase(item.optimizationGoal)}</strong><span>{titleCase(item.billingEvent)}</span></div></td>
          <td>{minorMoney(item.dailyBudgetMinor ?? item.lifetimeBudgetMinor, item.adAccount.currency)}</td>
          <PaidCells metric={metric} complete={complete} />
        </tr>;
      })}</tbody>
    </table></div>
  );
}

function AdTable({ items, metrics, complete }: { items: MetaAd[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!items.length) return <StatePanel title="No ads match this view." />;
  return (
    <div className="table-wrap"><table className="v1-analytics-table">
      <thead><tr><th>Ad / creative</th><th>Status</th><th>Campaign</th><th>Ad set</th><th>Mapping</th><th>Spend</th><th>Purchases</th><th>ROAS</th><th>CTR</th><th>CPC</th></tr></thead>
      <tbody>{items.map((item) => {
        const metric = metrics.get(item.metaAdId);
        return <tr key={item.metaAdId}>
          <td><CreativeCell ad={item} /></td>
          <td><StatusBadge status={item.effectiveStatus ?? item.configuredStatus ?? "UNKNOWN"} /></td>
          <td>{item.campaign.name}</td>
          <td>{item.adSet.name}</td>
          <td><MappingCell ad={item} /></td>
          <PaidCells metric={metric} complete={complete} />
        </tr>;
      })}</tbody>
    </table></div>
  );
}

function CreativeGrid({ ads, metrics, complete }: { ads: MetaAd[]; metrics: Map<string, PaidSummary>; complete: boolean }) {
  if (!ads.length) return <StatePanel title="No creatives match this view." />;
  return (
    <div className="v1-creative-grid">
      {ads.map((ad) => {
        const metric = metrics.get(ad.metaAdId);
        const image = ad.creative?.thumbnailUrl ?? ad.creative?.imageUrl ?? undefined;
        return (
          <article className="v1-creative-card" key={ad.metaAdId}>
            <div className="v1-creative-preview" style={image ? { backgroundImage: `url(${image})` } : undefined}>
              {!image ? <span>Meta creative</span> : null}
            </div>
            <div className="v1-creative-body">
              <div className="v1-creative-title"><strong>{ad.creative?.title ?? ad.name}</strong><StatusBadge status={ad.effectiveStatus ?? "UNKNOWN"} /></div>
              <p>{ad.creative?.body ?? "No primary text was returned for this creative."}</p>
              <div className="v1-creative-metrics">
                <div><span>Spend</span><strong>{complete ? metricMoney(metric) : "Partial"}</strong></div>
                <div><span>CTR</span><strong>{complete && metric?.ctr != null ? `${metric.ctr.toFixed(2)}%` : "—"}</strong></div>
                <div><span>ROAS</span><strong>{complete && metric?.roas != null ? `${metric.roas.toFixed(2)}×` : "—"}</strong></div>
              </div>
              <div className="v1-creative-foot"><SourceBadge source="META" /><span>{ad.campaign.name} · {ad.adSet.name}</span></div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function PaidCells({ metric, complete }: { metric?: PaidSummary; complete: boolean }) {
  if (!complete) return <><td>Partial</td><td>—</td><td>—</td><td>—</td><td>—</td></>;
  return <>
    <td>{metricMoney(metric)}</td>
    <td>{metric ? formatNumber(metric.conversions) : "—"}</td>
    <td>{metric?.roas != null ? `${metric.roas.toFixed(2)}×` : "—"}</td>
    <td>{metric?.ctr != null ? `${metric.ctr.toFixed(2)}%` : "—"}</td>
    <td>{metric?.cpc != null ? formatMoney(metric.cpc, metric.currency) : "—"}</td>
  </>;
}

function CreativeCell({ ad }: { ad: MetaAd }) {
  const image = ad.creative?.thumbnailUrl ?? ad.creative?.imageUrl ?? undefined;
  return <div className="v1-creative-cell">
    <div className="v1-creative-thumb" style={image ? { backgroundImage: `url(${image})` } : undefined}>{!image ? "M" : null}</div>
    <div className="v1-table-primary"><strong>{ad.name}</strong><span>{ad.creative?.title ?? ad.creative?.body ?? ad.metaAdId}</span></div>
  </div>;
}

function MappingCell({ ad }: { ad: MetaAd }) {
  const confidence = Number(ad.targetScopeConfidence ?? 0);
  return <div className="v1-table-primary"><strong>{titleCase(ad.targetScope)}</strong><span>{Number.isFinite(confidence) && confidence > 0 ? `${Math.round(confidence * 100)}% confidence` : "Needs review"}</span></div>;
}

function metricMoney(metric?: PaidSummary) {
  if (!metric || metric.currencyConflict || !metric.currency) return metric?.spend ? "Unavailable" : "—";
  return formatMoney(metric.spend, metric.currency);
}

function minorMoney(value: string | null | undefined, currency: string | null | undefined) {
  if (!value || !currency) return "—";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "—";
  return formatMoney(parsed / 100, currency);
}
