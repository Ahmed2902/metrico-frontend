"use client";

import Link from "next/link";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getOverviewAnalytics } from "@/modules/analytics/analytics.api";
import { getIntelligenceSnapshot } from "@/modules/intelligence/intelligence.api";
import type { IntelligenceRecommendation, RecommendationSeverity } from "@/modules/intelligence/intelligence.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatMoney, formatNumber, titleCase } from "@/shared/lib/format";

export function ReportsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const overview = useApiResource(
    storeId ? `report-overview:${storeId}` : null,
    () => getOverviewAnalytics(storeId!, { days: 30 }),
  );
  const intelligence = useApiResource(
    storeId ? `report-intelligence:${storeId}` : null,
    () => getIntelligenceSnapshot(storeId!),
  );

  if (!store) return null;

  const data = overview.data;
  const snapshot = intelligence.data;
  const recommendations = snapshot?.recommendations ?? [];
  const critical = recommendations.filter((item) => item.severity === "CRITICAL" || item.severity === "HIGH");
  const blockedQuality = snapshot?.dataQuality.filter((item) => item.status === "BLOCKED") ?? [];
  const warningQuality = snapshot?.dataQuality.filter((item) => item.status === "WARNING") ?? [];
  const primaryAdvertising = data?.advertising.find((item) => item.currency === data.currency) ?? null;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="Historical brief · read only"
        title="Reports"
        description="A current historical brief assembled from the stable Shopify commerce, Meta attribution, profitability, mapping, and deterministic Intelligence read models. It summarizes observed evidence; it is not a forecast."
        actions={<><Link className="secondary-button" href="/app/overview">Overview</Link><Link className="secondary-button" href="/app/intelligence">Decision feed</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([overview.reload(), intelligence.reload()])}>Refresh brief</button></>}
      />

      {overview.error ? <StatePanel tone="error" title="Historical analytics could not be loaded." description={overview.error} action={<button className="secondary-button" type="button" onClick={() => void overview.reload()}>Retry analytics</button>} /> : null}
      {intelligence.error ? <StatePanel tone="error" title="Decision evidence could not be loaded." description={intelligence.error} action={<button className="secondary-button" type="button" onClick={() => void intelligence.reload()}>Retry intelligence</button>} /> : null}
      {(overview.loading && !data) || (intelligence.loading && !snapshot) ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>compared with {data.window.comparison.from} → {data.window.comparison.to}</span></div>
            <div className="v1-context-caveat"><span>{data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} Meta account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Meta not connected"}</span><span>Inventory: {titleCase(data.availability.inventoryMode)}</span></div>
          </section>

          <section className="v1-kpi-grid">
            <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(data.commerce.current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} detail={`${formatNumber(data.commerce.current.orders)} orders`} />
            <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(data.commerce.current.orders)} change={data.commerce.change.orders} detail={`${formatNumber(data.commerce.current.units)} units`} />
            <AnalyticsKpi source="SHOPIFY" label="AOV" value={formatMoney(data.commerce.current.aov, data.currency)} change={data.commerce.change.aov} detail={`${formatNumber(data.commerce.current.returningOrders)} returning orders`} />
            <AnalyticsKpi source="META" label="Compatible Meta spend" value={formatMoney(data.profitability.current.adSpend, data.currency)} change={data.profitability.change.adSpend} detail={primaryAdvertising ? `${formatNumber(primaryAdvertising.current.purchases)} provider-attributed purchases` : "No same-currency Meta row"} />
            <AnalyticsKpi source="STRIDE" label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "—" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} detail={data.profitability.current.contributionAfterAds == null ? "Unavailable until required cost / currency evidence is complete" : `${formatPercent(data.profitability.current.costCoverage)} cost coverage`} />
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Commerce truth</span><h2>What changed in Shopify</h2></div><SourceBadge source="SHOPIFY" /></div>
              <div className="v1-evidence-list">
                <ReportRow label="Net order value" value={formatMoney(data.commerce.current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} />
                <ReportRow label="Refunds" value={formatMoney(data.commerce.current.refunds, data.currency)} change={data.commerce.change.refunds} />
                <ReportRow label="Discounts" value={formatMoney(data.commerce.current.discounts, data.currency)} change={data.commerce.change.discounts} />
                <ReportRow label="New orders" value={formatNumber(data.commerce.current.newOrders)} change={data.commerce.change.newOrders} />
                <ReportRow label="Returning orders" value={formatNumber(data.commerce.current.returningOrders)} change={data.commerce.change.returningOrders} />
              </div>
            </section>

            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Paid demand</span><h2>Meta provider attribution</h2></div><SourceBadge source="META" /></div>
              {data.advertising.length ? <div className="v1-evidence-list">{data.advertising.map((row) => <div key={row.currency}><strong>{row.currency} · {formatMoney(row.current.spend, row.currency)} spend</strong><span>{formatNumber(row.current.purchases)} purchases · {formatRatio(row.current.providerRoas)} provider ROAS · {formatPercent(row.current.ctr)} CTR · {formatChange(row.change.spend)} spend vs prior</span></div>)}</div> : <StatePanel title="No Meta historical rows are available in this period." description="Shopify commerce remains valid independently of provider attribution." />}
            </section>
          </div>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Profitability evidence</span><h2>Contribution bridge</h2></div><SourceBadge source="STRIDE" label="Derived from Shopify + compatible ad spend" /></div>
            <div className="v1-evidence-list">
              <div><strong>Net product revenue</strong><span>{formatMoney(data.profitability.current.netProductRevenue, data.currency)}</span></div>
              <div><strong>COGS</strong><span>{data.profitability.current.cogs == null ? "Unavailable" : formatMoney(data.profitability.current.cogs, data.currency)} · {formatPercent(data.profitability.current.costCoverage)} coverage</span></div>
              <div><strong>Contribution before ads</strong><span>{data.profitability.current.contributionBeforeAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionBeforeAds, data.currency)}</span></div>
              <div><strong>Same-currency ad spend</strong><span>{formatMoney(data.profitability.current.adSpend, data.currency)}</span></div>
              <div><strong>Contribution after ads</strong><span>{data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)}</span></div>
              <div><strong>Excluded provider currencies</strong><span>{data.profitability.excludedMetaCurrencies.join(", ") || "None"}</span></div>
            </div>
          </section>
        </>
      ) : null}

      {snapshot ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="STRIDE" label="Deterministic decision engine" /><strong>Decision evidence {snapshot.windows.decision.from} → {snapshot.windows.decision.to}</strong><span>Evaluated {formatDateTime(snapshot.evaluatedAt)}</span></div>
            <div className="v1-context-caveat"><span>{formatNumber(recommendations.length)} findings · {formatNumber(critical.length)} high/critical</span></div>
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Prioritized findings</span><h2>What deserves investigation</h2></div><Link className="row-action" href="/app/intelligence">Open feed ↗</Link></div>
              {recommendations.length ? <div className="grid gap-3 p-4">{recommendations.slice(0, 8).map((item) => <RecommendationRow item={item} key={`${item.ruleId}:${item.entityId ?? item.externalEntityId ?? item.title}`} />)}</div> : <StatePanel title="No deterministic recommendations are active." description="This means the current rule engine did not emit a finding from the evidence it was allowed to use; it does not prove the business has no opportunities or risks." />}
            </section>

            <aside className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Coverage & caveats</span><h2>Can this brief be trusted?</h2></div><StatusBadge status={blockedQuality.length ? "BLOCKED" : warningQuality.length ? "WARNING" : "HEALTHY"} tone={blockedQuality.length ? "danger" : warningQuality.length ? "warn" : "good"} /></div>
              <div className="v1-evidence-list">
                <div><strong>Shopify commerce</strong><span>{snapshot.evidence.shopifyCommerceUsable ? "Usable" : "Blocked"} · {formatNumber(snapshot.evidence.commerceRows)} rows</span></div>
                <div><strong>Meta evidence</strong><span>{formatNumber(snapshot.evidence.metaRows)} rows · {formatNumber(snapshot.evidence.campaigns)} campaigns · {formatNumber(snapshot.evidence.creatives)} creatives</span></div>
                <div><strong>Product mapping coverage</strong><span>{formatPercent(snapshot.evidence.mappingCoverage)}</span></div>
                <div><strong>Cost coverage</strong><span>{formatPercent(snapshot.evidence.costCoverage)}</span></div>
                <div><strong>Shared exposures</strong><span>{formatNumber(snapshot.evidence.sharedExposures)} retained as shared evidence</span></div>
              </div>
              {snapshot.dataQuality.length ? <div className="mt-4 grid gap-2">{snapshot.dataQuality.map((item) => <div className="rounded-xl border border-zinc-200/80 p-3 text-sm" key={`${item.surface}:${item.code}`}><div className="flex items-center justify-between gap-3"><strong>{item.surface}</strong><StatusBadge status={item.status} tone={item.status === "BLOCKED" ? "danger" : item.status === "WARNING" ? "warn" : "good"} /></div><span className="mt-1 block opacity-70">{item.message}</span></div>)}</div> : null}
            </aside>
          </div>
        </>
      ) : null}

      {(data || snapshot) ? <section className="v1-source-footer"><div><span>Report contract</span><strong>Live composition of stable read models</strong><small>No dedicated report backend is invented. Every number remains traceable to its domain source and comparison window.</small></div><SourceLegend /></section> : null}
    </div>
  );
}

function ReportRow({ label, value, change }: { label: string; value: string; change: number | null }) {
  return <div><strong>{label}</strong><span>{value} · {formatChange(change)} vs prior</span></div>;
}

function RecommendationRow({ item }: { item: IntelligenceRecommendation }) {
  return <article className="surface-card p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-60">{titleCase(item.category)}</span><strong className="mt-1 block">{item.title}</strong></div><StatusBadge status={item.severity} tone={severityTone(item.severity)} /></div><p className="mt-2 text-sm opacity-75">{item.summary}</p><div className="mt-3 flex flex-wrap gap-3 text-xs opacity-65"><span>Confidence {formatPercent(item.confidenceScore)}</span><span>Priority {formatNumber(item.priority)}</span><span>{titleCase(item.attributionPrecision)}</span><span>{titleCase(item.evidenceQuality)} evidence</span></div></article>;
}

function severityTone(severity: RecommendationSeverity) {
  if (severity === "CRITICAL") return "danger" as const;
  if (severity === "HIGH" || severity === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}
