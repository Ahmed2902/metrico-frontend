"use client";

import Link from "next/link";
import { useState } from "react";
import { getUnifiedDecisions, getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatRatio } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const periodKey = analyticsPeriodRangeKey(period);
  const unifiedKey = unifiedRangeKey(period.range);

  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}:${periodKey}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { ...period.range, fresh }),
  );
  const unifiedHome = useApiResource(
    storeId ? `unified-home:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedHome(storeId!, period.range, { fresh }),
  );
  const decisions = useApiResource(
    storeId ? `unified-decisions:${storeId}:${unifiedKey}` : null,
    ({ fresh }) => getUnifiedDecisions(storeId!, period.range, { fresh }),
  );

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Workspace" title="Home" description="Loading the signals that matter right now." />
        <StatePanel title="Building your operating picture…" description="Commerce, advertising, inventory and intelligence are loading together." />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Workspace" title="Home" description="Your business pulse and the decisions that need attention." />
        <StatePanel tone="error" title="Home could not be loaded." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Workspace" title="Home" description="Connect Shopify first so Stride can establish your commerce data." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds, inventory and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const current = data.commerce.current;
  const commerceChange = data.commerce.change;
  const performance = dashboard.data.sections.performance;
  const topProductsSection = dashboard.data.sections.topProducts;
  const inventorySection = dashboard.data.sections.inventory;
  const points = performance.available ? performance.data.points : [];
  const revenueTrend = points.map((point) => point.commerce.netOrderValue);
  const refundTrend = points.map((point) => point.commerce.refunds);
  const selectedPeriodLabel = analyticsPeriodLabel(period);

  const unified = unifiedHome.data;
  const economics = unified?.blendedEconomics.current;
  const paidLoading = unifiedHome.loading && !unified;
  const paidSpendAvailable = Boolean(economics?.evidenceAvailable && economics.compatiblePaidSpend != null);
  const merAvailable = Boolean(economics?.evidenceAvailable && economics.mer != null);
  const contributionAvailable = Boolean(economics?.evidenceAvailable && economics.contributionAfterAdvertising != null);
  const paidCurrency = unified?.blendedEconomics.currency ?? data.currency;
  const paidLimitations = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const recommendations = (decisions.data?.recommendations ?? []).filter((item) => item.lifecycleState === "OPEN" || item.lifecycleState === "REVIEWED");
  const decisionsHref = scopedDecisionsHref(period.range);

  const topProducts = topProductsSection?.available ? topProductsSection.data.slice(0, 6) : [];
  const inventoryItems = inventorySection.available
    ? [...inventorySection.data.items]
      .sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY))
      .slice(0, 6)
    : [];

  const greeting = greetingForTimeZone(timeZone);

  return (
    <div className="feature-page v3-home home-overview-dense">
      <PageHeader
        eyebrow="Workspace"
        title={greeting}
        description={`${store.name} · ${selectedPeriodLabel} · Here’s what matters across commerce and paid media.`}
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={dashboard.loading || unifiedHome.loading || decisions.loading} onChange={setPeriod} />
            <button className="secondary-button" type="button" disabled={dashboard.loading || unifiedHome.loading || decisions.loading} onClick={() => void Promise.all([dashboard.reload(), unifiedHome.reload(), decisions.reload()])}>Refresh</button>
            <Link className="primary-button" href={decisionsHref}>Review decisions</Link>
          </>
        }
      />

      {unifiedHome.error ? (
        <StatePanel tone="error" eyebrow="PAID MEDIA" title="Paid-media economics could not be loaded." description={unifiedHome.error} action={<button className="secondary-button" onClick={() => void unifiedHome.reload()}>Retry paid media</button>} />
      ) : null}
      {paidLimitations.length ? (
        <StatePanel
          tone={paidLimitations.some((item) => item.status === "BLOCKED") ? "error" : "warning"}
          eyebrow="DATA AVAILABILITY"
          title="Some paid-media metrics are unavailable."
          description={`${paidLimitations[0]?.message ?? "Required evidence is incomplete."} Missing evidence is not treated as zero.`}
          action={<Link className="secondary-button" href="/app/settings/data-quality">Review data availability</Link>}
        />
      ) : null}

      <section className="v3-metric-grid" aria-label="Business performance summary">
        <MetricCard
          label="Net revenue"
          value={formatMoney(current.netOrderValue, data.currency)}
          change={commerceChange.netOrderValue}
          tone="commerce"
          points={revenueTrend}
          detail={`${formatNumber(current.orders)} Shopify orders`}
        />
        <MetricCard
          label="Paid spend"
          value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(economics!.compatiblePaidSpend!, paidCurrency) : "Unavailable"}
          change={paidSpendAvailable ? unified?.blendedEconomics.change.compatiblePaidSpend ?? null : null}
          inverseChange
          tone="paid"
          detail={paidSpendAvailable ? "Compatible selected-account spend" : "Required paid evidence is incomplete"}
        />
        <MetricCard
          label="Contribution after ads"
          value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(economics!.contributionAfterAdvertising!, paidCurrency) : "Unavailable"}
          change={contributionAvailable ? unified?.blendedEconomics.change.contributionAfterAdvertising ?? null : null}
          tone="profit"
          detail={contributionAvailable ? "Revenue after costs and paid spend" : "Requires compatible paid and cost evidence"}
        />
        <MetricCard
          label="Blended MER"
          value={paidLoading ? "Loading…" : merAvailable ? formatRatio(economics!.mer) : "Unavailable"}
          change={merAvailable ? unified?.blendedEconomics.change.mer ?? null : null}
          tone="info"
          detail="Shopify net revenue ÷ compatible paid spend"
        />
      </section>

      <div className="v3-dashboard-grid home-primary-grid">
        <ChartCard
          className="home-revenue-card"
          eyebrow="Performance"
          title="Revenue trend"
          description="Shopify net revenue and refunds across the selected period"
          action={<Link className="text-action" href="/app/analytics">Open analytics →</Link>}
        >
          <div className="home-revenue-totals">
            <div><span>Net revenue</span><strong>{formatMoney(current.netOrderValue, data.currency)}</strong></div>
            <div><span>Refunds</span><strong>{formatMoney(current.refunds, data.currency)}</strong></div>
          </div>
          {performance.available ? (
            <SimpleLineChart
              labels={points.map((point) => point.date)}
              series={[
                { key: "revenue", label: "Net revenue", values: revenueTrend, tone: "commerce" },
                { key: "refunds", label: "Refunds", values: refundTrend, tone: "danger" },
              ]}
              yLabel={data.currency}
            />
          ) : <div className="v3-chart-empty">Performance trend is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard
          className="home-funnel-card home-decisions-card"
          eyebrow="Needs attention"
          title="Current findings"
          description="Deterministic issues and opportunities that crossed Stride thresholds"
          action={<Link className="text-action" href={decisionsHref}>Open all →</Link>}
        >
          {decisions.error ? (
            <StatePanel tone="error" title="Decision intelligence is unavailable." description={decisions.error} action={<button className="secondary-button" type="button" onClick={() => void decisions.reload()}>Retry</button>} />
          ) : recommendations.length ? (
            <div className="v3-attention-list home-decision-list">
              {recommendations.slice(0, 5).map((item) => (
                <Link className="v3-attention-row" href={decisionsHref} key={item.occurrenceKey}>
                  <span>{titleCase(item.category)}</span>
                  <div><strong>{item.title}</strong><small>{item.decisionMessage ?? item.suggestedAction}</small></div>
                  <StatusBadge status={item.decisionAction} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} />
                </Link>
              ))}
            </div>
          ) : decisions.loading ? <StatePanel title="Loading current findings…" /> : <StatePanel title="Nothing urgent right now." description="No current deterministic finding crossed a backend rule threshold." />}
        </ChartCard>
      </div>

      <div className="v3-dashboard-grid v3-equal home-context-grid">
        <ChartCard eyebrow="Products" title="Top products" description="Net revenue leaders in the selected period" action={<Link className="text-action" href="/app/analytics/products">Product analytics →</Link>}>
          {topProductsSection?.available ? (
            <RankedBars
              items={topProducts.map((row) => ({
                label: row.product.title,
                value: row.netRevenue,
                displayValue: formatMoney(row.netRevenue, data.currency),
                meta: `${formatNumber(row.netUnits)} net units · ${formatNumber(row.orderCount)} orders`,
                tone: "commerce",
              }))}
              empty="No product revenue is available for this period."
            />
          ) : <div className="v3-chart-empty">Product performance is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard eyebrow="Inventory" title="Stock pressure" description="Products with the lowest observed days of cover" action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}>
          {inventorySection.available ? (
            <RankedBars
              items={inventoryItems.map((row) => ({
                label: row.product.title,
                value: row.daysCover == null ? 0 : Math.max(0, 30 - Math.min(30, row.daysCover)),
                displayValue: row.daysCover == null ? "No velocity" : `${row.daysCover.toFixed(1)}d cover`,
                meta: `${formatNumber(row.available)} available · ${row.unitsPerDay.toFixed(2)}/day`,
                tone: row.daysCover != null && row.daysCover <= 7 ? "danger" : row.daysCover != null && row.daysCover <= 14 ? "warning" : "commerce",
              }))}
              empty="No inventory rows are available yet."
            />
          ) : <div className="v3-chart-empty">Inventory context is unavailable.</div>}
        </ChartCard>
      </div>
    </div>
  );
}

function greetingForTimeZone(timeZone: string) {
  try {
    const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "2-digit", hourCycle: "h23", timeZone }).format(new Date()));
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  } catch {
    return "Business overview";
  }
}

function scopedDecisionsHref(range: AnalyticsPeriodSelection["range"]) {
  const params = new URLSearchParams({ provider: "ALL" });
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  return `/app/intelligence?${params.toString()}`;
}
