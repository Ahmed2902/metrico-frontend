"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getAdSetAnalyticsDetail, getCampaignAnalyticsDetail } from "../ads-analytics.api";
import type { AdSetAnalyticsDetail, CampaignAnalyticsDetail } from "../ads-analytics.types";
import { advertisingDetailHref, advertisingRangeFromSearchParams } from "../advertising-range";
import { AdvertisingNav } from "./AdvertisingNav";

type EntityKind = "campaign" | "adset";
type Detail = CampaignAnalyticsDetail | AdSetAnalyticsDetail;

export function MetaEntityDetailScreen({ kind, entityId }: { kind: EntityKind; entityId: string }) {
  const searchParams = useSearchParams();
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const range = advertisingRangeFromSearchParams(searchParams);
  const rangeKey = `${range.from ?? ""}:${range.to ?? ""}:${range.days ?? ""}:${range.accountId ?? "all"}`;
  const detail = useApiResource<Detail>(
    storeId ? `meta-${kind}-detail:${storeId}:${entityId}:${rangeKey}` : null,
    () => kind === "campaign"
      ? getCampaignAnalyticsDetail(storeId!, entityId, range)
      : getAdSetAnalyticsDetail(storeId!, entityId, range),
  );

  if (!store) return null;
  const label = kind === "campaign" ? "Campaign" : "Ad set";
  const listPath = kind === "campaign" ? "/app/ads/campaigns" : "/app/ads/ad-sets";
  const listHref = advertisingDetailHref(listPath, range, range.accountId);

  if (detail.loading && !detail.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow={`Advertising · ${label}`} title={`Loading ${label.toLowerCase()}…`} description="Reading provider delivery evidence." /><AdvertisingNav /><div className="v1-table-skeleton"><i /><i /><i /><i /></div></div>;
  }
  if (detail.error || !detail.data) {
    return <div className="feature-page v1-meta-hierarchy"><PageHeader eyebrow={`Advertising · ${label}`} title={label} description="Provider-reported Meta delivery evidence." actions={<Link className="secondary-button" href={listHref}>Back</Link>} /><AdvertisingNav /><StatePanel tone="error" title={`${label} analytics could not be loaded.`} description={detail.error ?? "No analytics response was returned."} action={<button className="secondary-button" type="button" onClick={() => void detail.reload()}>Retry</button>} /></div>;
  }

  const data = detail.data;
  const entity = data.entity;
  const name = entity.name;
  const externalId = kind === "campaign" ? (entity as CampaignAnalyticsDetail["entity"]).metaCampaignId : (entity as AdSetAnalyticsDetail["entity"]).metaAdSetId;
  const status = entity.effectiveStatus ?? entity.configuredStatus ?? "UNKNOWN";

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow={`Advertising · ${label}`}
        title={name}
        description="Exact Meta entity evidence for the selected evidence window. Provider attribution remains provider-reported."
        actions={<div className="flex flex-wrap gap-2"><Link className="secondary-button" href={listHref}>Back to {kind === "campaign" ? "campaigns" : "ad sets"}</Link><button className="secondary-button" type="button" onClick={() => void detail.reload()}>Refresh</button></div>}
      />
      <AdvertisingNav />

      <section className="v1-context-bar">
        <div className="v1-context-main"><SourceBadge source="META" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>{externalId}</span></div>
        <div className="v1-context-caveat"><span>Previous</span><strong>{data.window.comparison.from} → {data.window.comparison.to}</strong></div>
      </section>

      <section className="v1-kpi-grid">
        <MetricCard label="Spend" value={data.currency ? formatMoney(data.current.spend, data.currency) : "—"} detail={`${formatChange(data.change.spend)} vs previous`} />
        <MetricCard label="Provider ROAS" value={formatRatio(data.current.providerRoas)} detail={`${formatMoney(data.current.purchaseValue, data.currency)} attributed value`} />
        <MetricCard label="Purchases" value={formatNumber(data.current.purchases)} detail={data.current.cpa == null ? "CPA unavailable" : `${formatMoney(data.current.cpa, data.currency)} CPA`} />
        <MetricCard label="CTR" value={formatPercent(data.current.ctr)} detail={`${formatNumber(data.current.clicks)} clicks · ${formatNumber(data.current.impressions)} impressions`} />
      </section>

      <div className="v1-overview-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>{label}</span><h2>Entity context</h2></div><StatusBadge status={status} /></div>
          <div className="v1-evidence-list">
            <Fact label="Name" value={name} />
            <Fact label="Meta ID" value={externalId} />
            {kind === "campaign" ? <CampaignFacts entity={entity as CampaignAnalyticsDetail["entity"]} currency={data.currency} /> : <AdSetFacts entity={entity as AdSetAnalyticsDetail["entity"]} currency={data.currency} />}
          </div>
        </section>

        <aside className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Attribution</span><h2>Reporting context</h2></div><SourceBadge source="META" /></div>
          <div className="v1-evidence-list">
            <Fact label="Currency" value={data.currency ?? "Unavailable"} />
            <Fact label="Average frequency" value={data.current.averageDailyFrequency == null ? "Unavailable" : data.current.averageDailyFrequency.toFixed(2)} />
            <Fact label="CPC" value={data.current.cpc == null ? "Unavailable" : formatMoney(data.current.cpc, data.currency)} />
            <Fact label="CPM" value={data.current.cpm == null ? "Unavailable" : formatMoney(data.current.cpm, data.currency)} />
            <Fact label="Attribution settings" value={data.attributionSettings.length ? data.attributionSettings.join(", ") : "Provider setting unavailable"} />
          </div>
        </aside>
      </div>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Daily evidence</span><h2>Current-window delivery</h2></div><span className="text-sm opacity-60">{formatNumber(data.daily.length)} days</span></div>
        {data.daily.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Date</th><th>Spend</th><th>Impressions</th><th>Clicks</th><th>CTR</th><th>Purchases</th><th>ROAS</th></tr></thead><tbody>{data.daily.map((row) => <tr key={row.date}><td>{row.date}</td><td>{data.currency ? formatMoney(row.spend, data.currency) : "—"}</td><td>{formatNumber(row.impressions)}</td><td>{formatNumber(row.clicks)}</td><td>{formatPercent(row.ctr)}</td><td>{formatNumber(row.purchases)}</td><td>{formatRatio(row.providerRoas)}</td></tr>)}</tbody></table></div> : <StatePanel title="No daily rows in this window." />}
      </section>
    </div>
  );
}

function CampaignFacts({ entity, currency }: { entity: CampaignAnalyticsDetail["entity"]; currency: string | null }) {
  return <><Fact label="Objective" value={titleCase(entity.objective)} /><Fact label="Buying type" value={titleCase(entity.buyingType)} /><Fact label="Bid strategy" value={titleCase(entity.bidStrategy)} /><Fact label="Budget" value={minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)} /></>;
}

function AdSetFacts({ entity, currency }: { entity: AdSetAnalyticsDetail["entity"]; currency: string | null }) {
  return <><Fact label="Campaign" value={entity.campaign.name} /><Fact label="Optimization" value={titleCase(entity.optimizationGoal)} /><Fact label="Billing event" value={titleCase(entity.billingEvent)} /><Fact label="Budget" value={minorMoney(entity.dailyBudgetMinor ?? entity.lifetimeBudgetMinor, currency)} /></>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div><strong>{label}</strong><span>{value || "Unavailable"}</span></div>;
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function minorMoney(value: string | number | null | undefined, currency: string | null) {
  if (value == null || !currency) return "Unavailable";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? formatMoney(parsed / 100, currency) : "Unavailable";
}
