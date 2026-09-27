"use client";

import Link from "next/link";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { recommendationEntityLabel, recommendationHref } from "@/modules/intelligence/intelligence.navigation";
import type { IntelligenceRecommendation, RecommendationSeverity } from "@/modules/intelligence/intelligence.types";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatDateTime, formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getHistoricalReport } from "../reports.api";

export function ReportsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const report = useApiResource(
    storeId ? `historical-report:${storeId}` : null,
    ({ fresh }) => getHistoricalReport(storeId!, { fresh }),
  );

  if (!store) return null;

  const data = report.data?.overview ?? null;
  const intelligenceSection = report.data?.sections.intelligence ?? null;
  const snapshot = intelligenceSection?.available ? intelligenceSection.data : null;
  const recommendations = snapshot?.recommendations ?? [];
  const critical = recommendations.filter((item) => item.severity === "CRITICAL" || item.severity === "HIGH");
  const blockedQuality = snapshot?.dataQuality.filter((item) => item.status === "BLOCKED") ?? [];
  const warningQuality = snapshot?.dataQuality.filter((item) => item.status === "WARNING") ?? [];
  const primaryAdvertising = data?.advertising.find((item) => item.currency === data.currency) ?? null;
  const sameCurrencySpendAvailable = data?.profitability.sameCurrencyAdSpendAvailable ?? false;

  return (
    <div className="feature-page v1-meta-hierarchy">
      <PageHeader
        eyebrow="30-day business brief"
        title="Business brief"
        description="A fixed current-vs-previous 30-day summary of commerce, paid media, contribution, priority decisions, and data availability. This is not a saved or scheduled report builder."
        actions={<><Link className="secondary-button" href="/app/analytics">Analytics</Link><Link className="secondary-button" href="/app/intelligence">Decision feed</Link><button className="secondary-button" type="button" disabled={report.loading} onClick={() => void report.reload()}>Refresh brief</button></>}
      />

      <section className="v1-context-bar">
        <div className="v1-context-main"><strong>What this brief answers</strong><span>What changed · what the economics look like · what deserves attention · which inputs are available or limited</span></div>
        <div className="v1-context-caveat"><span>Current 30 days</span><span>vs previous 30 days</span></div>
      </section>

      {report.error ? <StatePanel tone="error" title="Business brief could not be loaded." description={report.error} action={<button className="secondary-button" type="button" onClick={() => void report.reload()}>Retry brief</button>} /> : null}
      {report.loading && !report.data ? <div className="v1-table-skeleton"><i /><i /><i /><i /><i /></div> : null}
      {intelligenceSection && !intelligenceSection.available ? <StatePanel tone="error" title="Decision evidence could not be loaded." description="Historical analytics remain available. Open the decision feed to retry the full intelligence snapshot." /> : null}

      {data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{data.window.current.from} → {data.window.current.to}</strong><span>vs {data.window.comparison.from} → {data.window.comparison.to}</span></div>
            <div className="v1-context-caveat"><span>{data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} Meta account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Meta not connected"}</span><span>Inventory {titleCase(data.availability.inventoryMode)}</span></div>
          </section>

          <section className="v1-kpi-grid">
            <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(data.commerce.current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} detail={`${formatNumber(data.commerce.current.orders)} orders`} />
            <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(data.commerce.current.orders)} change={data.commerce.change.orders} detail={`${formatMoney(data.commerce.current.aov, data.currency)} AOV · ${formatNumber(data.commerce.current.units)} units`} />
            <AnalyticsKpi source="META" label="Compatible Meta spend" value={sameCurrencySpendAvailable ? formatMoney(data.profitability.current.adSpend, data.currency) : "Unavailable"} change={sameCurrencySpendAvailable ? data.profitability.change.adSpend : null} detail={primaryAdvertising ? `${formatNumber(primaryAdvertising.current.purchases)} provider-attributed purchases` : `No ${data.currency} Meta spend row`} />
            <AnalyticsKpi source="STRIDE" label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "—" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} detail={data.profitability.current.contributionAfterAds == null ? "Cost or same-currency ad-spend evidence incomplete" : `${formatPercent(data.profitability.current.costCoverage)} cost coverage`} />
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
              <div><strong>Same-currency ad spend</strong><span>{sameCurrencySpendAvailable ? formatMoney(data.profitability.current.adSpend, data.currency) : "Unavailable"}</span></div>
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
              {recommendations.length ? <div className="v1-evidence-list">{recommendations.slice(0, 8).map((item) => <RecommendationRow item={item} key={item.occurrenceKey ?? `${item.ruleId}:${item.entityId ?? item.externalEntityId ?? item.title}`} />)}</div> : <StatePanel title="No active findings." description="No deterministic rule crossed its threshold in the current evidence window." />}
            </section>

            <aside className="v1-data-surface">
              <div className="v1-data-toolbar"><div><span>Inputs</span><h2>Data availability</h2></div><StatusBadge status={blockedQuality.length ? "BLOCKED" : warningQuality.length ? "LIMITED" : "AVAILABLE"} tone={blockedQuality.length ? "danger" : warningQuality.length ? "warn" : "good"} /></div>
              <div className="v1-evidence-list">
                <div><strong>Shopify commerce</strong><span>{snapshot.evidence.shopifyCommerceUsable ? "Usable" : "Blocked"} · {formatNumber(snapshot.evidence.commerceRows)} rows</span></div>
                <div><strong>Meta evidence</strong><span>{formatNumber(snapshot.evidence.metaRows)} rows · {formatNumber(snapshot.evidence.campaigns)} campaigns · {formatNumber(snapshot.evidence.ads ?? 0)} ads · {formatNumber(snapshot.evidence.creatives)} creatives</span></div>
                <div><strong>Storefront evidence</strong><span>{formatNumber(snapshot.evidence.storefrontRows ?? 0)} rolled-up rows · {formatNumber(snapshot.evidence.storefrontDimensions ?? 0)} analyzed dimensions</span></div>
                <div><strong>Product mapping coverage</strong><span>{formatPercent(snapshot.evidence.mappingCoverage)}</span></div>
                <div><strong>Cost coverage</strong><span>{formatPercent(snapshot.evidence.costCoverage)}</span></div>
                <div><strong>Shared exposures</strong><span>{formatNumber(snapshot.evidence.sharedExposures)} retained without client allocation</span></div>
                {snapshot.dataQuality.map((item) => <div key={`${item.surface}:${item.code}`}><div className="flex items-center justify-between gap-3"><strong>{item.surface}</strong><StatusBadge status={item.status === "WARNING" ? "LIMITED" : item.status} tone={item.status === "BLOCKED" ? "danger" : item.status === "WARNING" ? "warn" : "good"} /></div><span>{item.message}</span></div>)}
              </div>
            </aside>
          </div>
        </>
      ) : null}

      {(data || snapshot) ? <section className="v1-source-footer"><div><span>Interpretation</span><strong>Historical, source-labelled evidence</strong><small>Provider attribution stays provider attribution. Derived profitability stays dependent on compatible currency and cost coverage. Storefront behavior is observational. No forecast or causal claim is implied.</small></div><SourceLegend /></section> : null}
    </div>
  );
}

function ReportRow({ label, value, change }: { label: string; value: string; change: number | null }) {
  return <div><strong>{label}</strong><span>{value}</span><small>{formatChange(change)} vs prior</small></div>;
}

function RecommendationRow({ item }: { item: IntelligenceRecommendation }) {
  const href = recommendationHref(item);
  const entity = recommendationEntityLabel(item);
  return <div><div className="flex items-start justify-between gap-3"><div><strong>{item.title}</strong><span className="mt-1 block font-semibold">{titleCase(item.entityType)} · {entity}</span></div><StatusBadge status={item.severity} tone={severityTone(item.severity)} /></div><span>{item.summary}</span><small>{titleCase(item.category)} · {titleCase(item.decisionAction)} · {titleCase(item.attributionPrecision)}</small>{href ? <Link className="row-action mt-2 inline-flex" href={href}>Inspect {entity} ↗</Link> : null}</div>;
}

function severityTone(severity: RecommendationSeverity) {
  if (severity === "CRITICAL") return "danger" as const;
  if (severity === "HIGH" || severity === "MEDIUM") return "warn" as const;
  return "neutral" as const;
}
