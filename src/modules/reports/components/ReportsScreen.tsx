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
        eyebrow="30-day brief"
        title="Reports"
        description="Commerce, paid-media, profitability, and decision evidence in one historical brief."
        actions={<><Link className="secondary-button" href="/app/overview">Overview</Link><Link className="secondary-button" href="/app/intelligence">Decision feed</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([overview.reload(), intelligence.reload()])}>Refresh</button></>}
      />

      {overview.error ? <StatePanel tone="error" title="Historical analytics could not be loaded." description={overview.error} action={<button className="secondary-button" type="button" onClick={() => void overview.reload()}>Retry analytics</button>} /> : null}
      {intelligence.error ? <StatePanel tone="error" title="Decision evidence could not be loaded." description={intelligence.error} action={<button className="secondary-button" type="button" onClick={() => void intelligence.reload()}>Retry intelligence</button>} /> : null}
      {(overview.loading && !data) || (intelligence.loading && !snapshot) ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>vs {data.window.comparison.from} → {data.window.comparison.to}</span></div>
            <div className="v1-context-caveat"><span>{data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} Meta account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Meta not connected"}</span><span>Inventory {titleCase(data.availability.inventoryMode)}</span></div>
          </section>

          <section className="v1-kpi-grid">
            <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(data.commerce.current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} detail={`${formatNumber(data.commerce.current.orders)} orders`} />
            <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(data.commerce.current.orders)} change={data.commerce.change.orders} detail={`${formatMoney(data.commerce.current.aov, data.currency)} AOV · ${formatNumber(data.commerce.current.units)} units`} />
            <AnalyticsKpi source="META" label="Compatible Meta spend" value={formatMoney(data.profitability.current.adSpend, data.currency)} change={data.profitability.change.adSpend} detail={primaryAdvertising ? `${formatNumber(primaryAdvertising.current.purchases)} provider-attributed purchases` : "No same-currency Meta row"} />
            <AnalyticsKpi source="STRIDE" label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "—" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} detail={data.profitability.current.contributionAfterAds == null ? "Cost or currency evidence incomplete" : `${formatPercent(data.profitability.current.costCoverage)} cost coverage`} />
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Shopify</span><h2>Commerce movement</h2></div><SourceBadge source="SHOPIFY" /></div>
              <div className="v1-evidence-list">
                <ReportRow label="Net order value" value={formatMoney(data.commerce.current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} />
                <ReportRow label="Refunds" value={formatMoney(data.commerce.current.refunds, data.currency)} change={data.commerce.change.refunds} />
                <ReportRow label="Discounts" value={formatMoney(data.commerce.current.discounts, data.currency)} change={data.commerce.change.discounts} />
                <ReportRow label="New orders" value={formatNumber(data.commerce.current.newOrders)} change={data.commerce.change.newOrders} />
                <ReportRow label="Returning orders" value={formatNumber(data.commerce.current.returningOrders)} change={data.commerce.change.returningOrders} />
              </div>
            </section>

            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Meta</span><h2>Provider attribution</h2></div><SourceBadge source="META" /></div>
              {data.advertising.length ? <div className="v1-evidence-list">{data.advertising.map((row) => <div key={row.currency}><strong>{row.currency} · {formatMoney(row.current.spend, row.currency)} spend</strong><span>{formatNumber(row.current.purchases)} purchases · {formatRatio(row.current.providerRoas)} ROAS · {formatPercent(row.current.ctr)} CTR</span><small>{formatChange(row.change.spend)} spend vs prior</small></div>)}</div> : <StatePanel title="No Meta rows in this period." description="Shopify commerce remains valid independently of provider attribution." />}
            </section>
          </div>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Profitability</span><h2>Contribution bridge</h2></div><SourceBadge source="STRIDE" label="Derived" /></div>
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
            <div className="v1-context-main"><SourceBadge source="STRIDE" label="Decision engine" /><strong>{snapshot.windows.decision.from} → {snapshot.windows.decision.to}</strong><span>Evaluated {formatDateTime(snapshot.evaluatedAt)}</span></div>
            <div className="v1-context-caveat"><span>{formatNumber(recommendations.length)} findings · {formatNumber(critical.length)} high/critical</span></div>
          </section>

          <div className="v1-overview-grid">
            <section className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Decision feed</span><h2>Priority findings</h2></div><Link className="row-action" href="/app/intelligence">Open feed ↗</Link></div>
              {recommendations.length ? <div className="v1-evidence-list">{recommendations.slice(0, 8).map((item) => <RecommendationRow item={item} key={`${item.ruleId}:${item.entityId ?? item.externalEntityId ?? item.title}`} />)}</div> : <StatePanel title="No active findings." description="No deterministic rule crossed its threshold in the current evidence window." />}
            </section>

            <aside className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Evidence</span><h2>Data quality</h2></div><StatusBadge status={blockedQuality.length ? "BLOCKED" : warningQuality.length ? "WARNING" : "HEALTHY"} tone={blockedQuality.length ? "danger" : warningQuality.length ? "warn" : "good"} /></div>
              <div className="v1-evidence-list">
                <div><strong>Shopify commerce</strong><span>{snapshot.evidence.shopifyCommerceUsable ? "Usable" : "Blocked"} · {formatNumber(snapshot.evidence.commerceRows)} rows</span></div>
                <div><strong>Meta evidence</strong><span>{formatNumber(snapshot.evidence.metaRows)} rows · {formatNumber(snapshot.evidence.campaigns)} campaigns · {formatNumber(snapshot.evidence.creatives)} creatives</span></div>
                <div><strong>Product mapping coverage</strong><span>{formatPercent(snapshot.evidence.mappingCoverage)}</span></div>
                <div><strong>Cost coverage</strong><span>{formatPercent(snapshot.evidence.costCoverage)}</span></div>
                <div><strong>Shared exposures</strong><span>{formatNumber(snapshot.evidence.sharedExposures)} retained without client allocation</span></div>
                {snapshot.dataQuality.map((item) => <div key={`${item.surface}:${item.code}`}><div className="flex items-center justify-between gap-3"><strong>{item.surface}</strong><StatusBadge status={item.status} tone={item.status === "BLOCKED" ? "danger" : item.status === "WARNING" ? "warn" : "good"} /></div><span>{item.message}</span></div>)}
              </div>
            </aside>
          </div>
        </>
      ) : null}

      {(data || snapshot) ? <section className="v1-source-footer"><div><span>Interpretation</span><strong>Historical, source-labelled evidence</strong><small>Provider attribution stays provider attribution. Derived profitability stays dependent on compatible currency and cost coverage. No forecast is implied.</small></div><SourceLegend /></section> : null}
    </div>
  );
}

function ReportRow({ label, value, change }: { label: string; value: string; change: number | null }) {
  return <div><strong>{label}</strong><span>{value}</span><small>{formatChange(change)} vs prior</small></div>;
}

function RecommendationRow({ item }: { item: IntelligenceRecommendation }) {
  return <div><div className="flex items-center justify-between gap-3"><strong>{item.title}</strong><StatusBadge status={item.severity} tone={severityTone(item.severity)} /></div><span>{item.summary}</span><small>{titleCase(item.category)} · {formatPercent(item.confidenceScore)} confidence · {titleCase(item.attributionPrecision)}</small></div>;
}

function severityTone(severity: RecommendationSeverity) {
  if (severity === "CRITICAL") return "danger" as const;
  if (severity === "HIGH" || severity === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}
