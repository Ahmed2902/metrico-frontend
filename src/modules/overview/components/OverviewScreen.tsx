"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelCompletedRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { FunnelSteps } from "@/shared/components/analytics/FunnelSteps";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const periodKey = analyticsPeriodRangeKey(period);
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}:${periodKey}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { ...period.range, fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const pixelRange = useMemo(() => {
    if (period.range.from && period.range.to) return period.range;
    return pixelCompletedRange(timeZone, period.range.days ?? 30);
  }, [period, timeZone]);
  const pixelBehavior = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${pixelRange.from}:${pixelRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, pixelRange),
  );

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="Loading the signals that matter right now." /><StatePanel title="Building your operating picture…" description="Commerce, advertising, inventory and storefront data are loading together." /></div>;
  }

  if (dashboard.error || !dashboard.data) {
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="Your business pulse and the decisions that need attention." /><StatePanel tone="error" title="Home could not be loaded." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} /></div>;
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="Connect Shopify first so Stride can establish your commerce data." /><StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds, inventory and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const current = data.commerce.current;
  const commerceChange = data.commerce.change;
  const metaCurrency = data.advertising.find((item) => item.currency === data.currency) ?? null;
  const intelligence = dashboard.data.sections.intelligence;
  const inventory = dashboard.data.sections.inventory;
  const performance = dashboard.data.sections.performance;
  const topProductsSection = dashboard.data.sections.topProducts;
  const customerSection = dashboard.data.sections.customers;
  const acquisitionSection = dashboard.data.sections.acquisitionSources;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const highPriority = intelligence.available ? intelligence.data.highPriorityCount : 0;
  const behavior = pixelBehavior.data?.current;
  const behaviorUnderstanding = pixelBehavior.data?.understanding?.current;
  const pixelChange = pixelBehavior.data?.change;
  const pixelChangePoints = pixelBehavior.data?.understanding?.changePoints;
  const pixelUnavailable = pixelInstalled && Boolean(pixelBehavior.error);
  const inventoryItems = inventory.available
    ? [...inventory.data.items].sort((a, b) => (a.daysCover ?? Number.POSITIVE_INFINITY) - (b.daysCover ?? Number.POSITIVE_INFINITY)).slice(0, 6)
    : [];
  const topProducts = topProductsSection?.available ? topProductsSection.data : [];
  const points = performance.available ? performance.data.points : [];
  const revenueTrend = points.map((point) => point.commerce.netOrderValue);
  const refundTrend = points.map((point) => point.commerce.refunds);
  const spendTrend = points.map((point) => point.advertising.spend);
  const orderTrend = points.map((point) => point.commerce.orders);
  const unitTrend = points.map((point) => point.commerce.units ?? 0);
  const merTrend = points.map((point) => point.blended.mer ?? 0);
  const selectedPeriodLabel = analyticsPeriodLabel(period);
  const windowDays = data.window.days;

  const knownCustomerOrders = current.newOrders + current.returningOrders;
  const customerOrderTotal = knownCustomerOrders + current.unknownCustomerOrders;
  const customerOrderMix = [
    {
      label: "New customer orders",
      value: current.newOrders,
      displayValue: percentageOf(current.newOrders, customerOrderTotal),
      meta: `${formatNumber(current.newOrders)} orders`,
      tone: "commerce" as const,
    },
    {
      label: "Returning customer orders",
      value: current.returningOrders,
      displayValue: percentageOf(current.returningOrders, customerOrderTotal),
      meta: `${formatNumber(current.returningOrders)} orders`,
      tone: "profit" as const,
    },
    ...(current.unknownCustomerOrders > 0 ? [{
      label: "Unclassified orders",
      value: current.unknownCustomerOrders,
      displayValue: percentageOf(current.unknownCustomerOrders, customerOrderTotal),
      meta: `${formatNumber(current.unknownCustomerOrders)} orders`,
      tone: "warning" as const,
    }] : []),
  ];

  const acquisitionItems = acquisitionSection?.available
    ? acquisitionSection.data.items.map((item) => ({
        label: sourceLabel(item.platform),
        value: item.currentSessions,
        displayValue: formatNumber(item.currentSessions),
        meta: item.change == null
          ? `${formatNumber(item.comparisonSessions)} sessions in previous period`
          : `${formatRelativeChange(item.change)} vs previous`,
        tone: sourceTone(item.platform),
      }))
    : [];

  const customerAnalytics = customerSection?.available ? customerSection.data : null;
  const sameCurrencyAdSpendAvailable = data.profitability.sameCurrencyAdSpendAvailable;
  const sameCurrencyMetaAvailable = sameCurrencyAdSpendAvailable && Boolean(metaCurrency);
  const contributionAvailable = sameCurrencyAdSpendAvailable && data.profitability.current.contributionAfterAds != null;
  const merAvailable = data.blended.sameCurrencySpendAvailable;

  return (
    <div className="feature-page v3-home home-overview-dense">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="See what changed, what needs attention, and where to act across sales, ads, storefront conversion and inventory."
        actions={<>
          <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={dashboard.loading} onChange={setPeriod} />
          <button className="secondary-button" type="button" disabled={dashboard.loading} onClick={() => void Promise.all([dashboard.reload(), pixelBehavior.reload()])}>Refresh</button>
          <Link className="primary-button" href="/app/intelligence">Review decisions</Link>
        </>}
      />

      <section className="v3-home-summary home-summary-compact">
        <div>
          <span>{store.name} · {selectedPeriodLabel}</span>
          <strong>{data.window.current.from} → {data.window.current.to}</strong>
          <small>Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)} · Meta {data.availability.meta.connected ? `synced ${relativeTime(data.availability.meta.lastInsightsSyncedAt)}` : "not connected"}</small>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="secondary-button" href="/app/analytics">Analytics</Link>
          <Link className="secondary-button" href="/app/ads">Advertising</Link>
          <Link className="secondary-button" href="/app/inventory">Inventory</Link>
        </div>
      </section>

      <section className="v3-metric-grid home-kpi-grid" aria-label="Business performance summary">
        <MetricCard label="Net revenue" value={formatMoney(current.netOrderValue, data.currency)} change={commerceChange.netOrderValue} tone="commerce" points={revenueTrend} detail={`${formatNumber(current.orders)} orders`} />
        <MetricCard label="Contribution after ads" value={contributionAvailable ? formatMoney(data.profitability.current.contributionAfterAds, data.currency) : "Unavailable"} change={contributionAvailable ? data.profitability.change.contributionAfterAds : null} tone="profit" detail={sameCurrencyAdSpendAvailable ? `${Math.round(data.profitability.current.costCoverage * 100)}% cost coverage` : `${data.currency} Meta spend evidence is unavailable; ad-adjusted contribution is not calculated`} />
        <MetricCard label="Orders" value={formatNumber(current.orders)} change={commerceChange.orders} tone="info" points={orderTrend} detail="Completed Shopify orders" />
        <MetricCard label="Units sold" value={formatNumber(current.units)} change={commerceChange.units} tone="commerce" points={unitTrend} detail={`${current.orders ? (current.units / current.orders).toFixed(2) : "0.00"} units / order`} />
        <MetricCard label="Avg. order value" value={current.aov == null ? "—" : formatMoney(current.aov, data.currency)} change={commerceChange.aov} tone="profit" detail="Net order value ÷ orders" />
        <MetricCard label="Meta spend" value={sameCurrencyMetaAvailable && metaCurrency ? formatMoney(metaCurrency.current.spend, metaCurrency.currency) : "Unavailable"} change={sameCurrencyMetaAvailable && metaCurrency ? metaCurrency.change.spend : null} inverseChange tone="paid" points={sameCurrencyMetaAvailable ? spendTrend : undefined} detail={sameCurrencyMetaAvailable && metaCurrency ? `${formatNumber(metaCurrency.current.impressions)} impressions` : `${data.currency} Meta spend evidence is unavailable; other currencies remain separate`} />
        <MetricCard label="Blended MER" value={merAvailable ? formatRatio(data.blended.current.mer) : "Unavailable"} change={merAvailable ? data.blended.change.mer : null} tone="profit" points={merAvailable ? merTrend : undefined} detail={merAvailable ? "Shopify value ÷ same-currency Meta spend" : `Requires ${data.currency} Meta spend evidence`} />
        <MetricCard label="Checkout abandonment" value={behaviorUnderstanding?.checkoutAbandonmentRate == null ? pixelInstalled ? "Loading" : "Pixel off" : formatPercent(behaviorUnderstanding.checkoutAbandonmentRate)} tone={behaviorUnderstanding?.checkoutAbandonmentRate != null && behaviorUnderstanding.checkoutAbandonmentRate >= 0.7 ? "warning" : "commerce"} detail={pixelChangePoints?.checkoutAbandonmentRate == null ? "Observed checkout starts without linked purchase" : `${formatPointChange(pixelChangePoints.checkoutAbandonmentRate)} vs previous · lower is better`} />
      </section>

      {pixelUnavailable ? <StatePanel tone="error" eyebrow="STOREFRONT DATA" title="Stride Pixel analytics are temporarily unavailable." description={pixelBehavior.error ?? "The Pixel is active, but current behavior analytics could not be loaded."} action={<button className="secondary-button" type="button" onClick={() => void pixelBehavior.reload()}>Retry Pixel analytics</button>} /> : null}

      <ChartCard className="home-decisions-card home-decisions-compact" eyebrow="Decisions" title="What needs attention" description={highPriority ? `${formatNumber(highPriority)} high-priority finding${highPriority === 1 ? "" : "s"} currently need review. Decisions keep their rule-specific evidence windows when you change the dashboard period.` : "Stride surfaces the most important current deterministic findings here. Decision rules keep their own validated evidence windows."} action={<Link className="text-action" href="/app/intelligence">Open all decisions →</Link>}>
        {!intelligence.available ? <StatePanel tone="error" title="Decision intelligence is unavailable." description="Commerce analytics remain available; retry from Decisions." /> : recommendations.length ? (
          <div className="v3-attention-list home-decision-list">
            {recommendations.slice(0, 5).map((item) => (
              <Link className="v3-attention-row" href="/app/intelligence" key={`${item.ruleId}:${item.entityId ?? item.title}`}>
                <span>{titleCase(item.category)}</span>
                <div><strong>{item.title}</strong><small>{item.decisionMessage ?? item.suggestedAction}</small></div>
                <StatusBadge status={item.decisionAction ?? item.severity} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} />
              </Link>
            ))}
          </div>
        ) : <StatePanel title="Nothing urgent right now." description="No current deterministic rule crossed a high-priority threshold." />}
      </ChartCard>

      <div className="v3-dashboard-grid home-primary-grid">
        <ChartCard eyebrow="Performance" title="Revenue, refunds & paid spend" description="Daily Shopify net order value, linked refunds and same-currency Meta spend. They share a currency, not an attribution model." action={<Link className="text-action" href="/app/analytics">Open analytics →</Link>}>
          {performance.available ? (
            <SimpleLineChart
              labels={points.map((point) => point.date)}
              series={[
                { key: "revenue", label: "Net revenue", values: revenueTrend, tone: "commerce" },
                { key: "refunds", label: "Refunds", values: refundTrend, tone: "danger" },
                ...(sameCurrencyAdSpendAvailable ? [{ key: "spend", label: "Meta spend", values: spendTrend, tone: "paid" as const }] : []),
              ]}
              yLabel={data.currency}
            />
          ) : <div className="v3-chart-empty">Performance trend is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard eyebrow="Storefront" title="Conversion funnel" description="Observed first-party sessions from Stride Pixel." action={<Link className="text-action" href="/app/behavior">Open Storefront →</Link>}>
          {behavior ? (
            <>
              <div className="home-funnel-summary">
                <div><span>Conversion rate</span><strong>{formatPercent(behavior.linkedPurchaseRate)}</strong>{pixelChange?.linkedPurchaseRate == null ? null : <small>{formatRelativeChange(pixelChange.linkedPurchaseRate)} vs previous</small>}</div>
                <div><span>Checkout abandonment</span><strong>{behaviorUnderstanding?.checkoutAbandonmentRate == null ? "—" : formatPercent(behaviorUnderstanding.checkoutAbandonmentRate)}</strong><small>{formatNumber(behavior.linkedPurchaseSessions)} linked purchases</small></div>
              </div>
              <FunnelSteps steps={[
                { label: "Sessions", value: behavior.sessions },
                { label: "Product viewed", value: behavior.productViewSessions },
                { label: "Added to cart", value: behavior.addToCartSessions },
                { label: "Checkout started", value: behavior.checkoutStartSessions },
                { label: "Purchased", value: behavior.linkedPurchaseSessions },
              ]} />
            </>
          ) : <div className="v3-chart-empty">{pixelInstalled ? "Loading first-party funnel…" : "Activate Stride Pixel to see the storefront funnel."}</div>}
        </ChartCard>
      </div>

      <div className="v3-dashboard-grid v3-equal home-context-grid">
        <ChartCard eyebrow="Acquisition" title="Paid sessions by platform" description="Each first-party session is counted once from its first paid-platform touch. Meta is split into Facebook or Instagram only when UTM/referrer evidence identifies the surface; otherwise it stays Meta." action={<Link className="text-action" href="/app/attribution">Open attribution →</Link>}>
          {acquisitionSection?.available ? (
            <RankedBars items={acquisitionItems} empty="No supported paid-platform sessions were observed in this period." />
          ) : <div className="v3-chart-empty">{pixelInstalled ? "Paid-platform session evidence is temporarily unavailable." : "Activate Stride Pixel to see sessions from ad platforms."}</div>}
        </ChartCard>

        <ChartCard eyebrow="Customers" title="New vs returning order mix" description="Shopify customer-order classification for the selected period. This is order mix, not a unique-customer count." action={<Link className="text-action" href="/app/analytics/acquisition">Open acquisition →</Link>}>
          {customerAnalytics ? (
            <div className="home-customer-segments">
              <CustomerSegment
                label="New customer orders"
                orders={customerAnalytics.segments.new.current.orders}
                revenue={customerAnalytics.segments.new.current.netOrderValue}
                aov={customerAnalytics.segments.new.current.aov}
                totalOrders={customerAnalytics.total.current.orders}
                currency={customerAnalytics.currency}
                change={customerAnalytics.segments.new.change.orders}
              />
              <CustomerSegment
                label="Returning customer orders"
                orders={customerAnalytics.segments.returning.current.orders}
                revenue={customerAnalytics.segments.returning.current.netOrderValue}
                aov={customerAnalytics.segments.returning.current.aov}
                totalOrders={customerAnalytics.total.current.orders}
                currency={customerAnalytics.currency}
                change={customerAnalytics.segments.returning.change.orders}
              />
              <div className="home-customer-coverage"><span>Customer classification coverage</span><strong>{formatPercent(customerAnalytics.coverage.current)}</strong></div>
            </div>
          ) : <RankedBars items={customerOrderMix} empty="No customer-classified orders are available for this period." />}
        </ChartCard>
      </div>

      <div className="v3-dashboard-grid v3-equal home-context-grid">
        <ChartCard eyebrow="Products" title="Top products by net revenue" description={`The strongest Shopify products inside ${selectedPeriodLabel.toLowerCase()}.`} action={<Link className="text-action" href="/app/analytics/products">Open product analytics →</Link>}>
          {topProductsSection?.available ? (
            <RankedBars items={topProducts.map((row) => ({
              label: row.product.title,
              value: row.netRevenue,
              displayValue: formatMoney(row.netRevenue, data.currency),
              meta: `${formatNumber(row.netUnits)} net units · ${formatNumber(row.orderCount)} orders`,
              tone: "commerce",
            }))} empty="No product revenue is available for this period." />
          ) : <div className="v3-chart-empty">Top-product summary is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard eyebrow="Inventory" title="Products closest to stock pressure" description={`Lowest observed days of cover using selling velocity from the selected ${windowDays}-day window.`} action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}>
          {inventory.available ? (
            <RankedBars items={inventoryItems.map((row) => ({
              label: row.product.title,
              value: row.daysCover == null ? 0 : Math.max(0, 30 - Math.min(30, row.daysCover)),
              displayValue: row.daysCover == null ? "No velocity" : `${row.daysCover.toFixed(1)}d cover`,
              meta: `${formatNumber(row.available)} available · ${row.unitsPerDay.toFixed(2)}/day`,
              tone: row.daysCover != null && row.daysCover <= 7 ? "danger" : row.daysCover != null && row.daysCover <= 14 ? "warning" : "commerce",
            }))} empty="No inventory rows are available yet." />
          ) : <div className="v3-chart-empty">Inventory context is unavailable.</div>}
        </ChartCard>
      </div>

      <ChartCard className="home-data-health-card" eyebrow="Data health" title="Can Stride trust the inputs?" description="Data reliability stays visible, but stays secondary to the operating picture." action={<Link className="text-action" href="/app/settings/data-quality">Open data health →</Link>}>
        <div className="v3-health-grid home-health-row">
          <HealthItem tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"} title="Shopify" detail={data.availability.shopify.orderHistory.syncReady ? "Business data ready" : "Order history needs attention"} meta={relativeTime(data.availability.shopify.lastStoreSyncedAt)} />
          <HealthItem tone={data.availability.meta.connected ? "good" : "warn"} title="Meta Ads" detail={data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} selected account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Not connected"} meta={data.availability.meta.connected ? relativeTime(data.availability.meta.lastInsightsSyncedAt) : "—"} />
          <HealthItem tone={pixelInstalled && !pixelUnavailable ? "good" : "warn"} title="Stride Pixel" detail={!pixelInstalled ? "Not active" : pixelUnavailable ? "Analytics unavailable" : `${behavior ? formatNumber(behavior.sessions) : "Loading"} sessions in period`} meta={!pixelInstalled ? "—" : pixelUnavailable ? "Needs retry" : relativeTime(store.pixelInstallation?.lastEventAt)} />
          <HealthItem tone={data.availability.inventoryMode === "TRUSTED" ? "good" : "warn"} title="Inventory" detail={data.availability.inventoryMode === "TRUSTED" ? "Trusted for decisions" : "Visible, not trusted for rules"} meta={titleCase(data.availability.inventoryMode)} />
        </div>
      </ChartCard>

      {data.profitability.excludedMetaCurrencies.length ? <StatePanel eyebrow="SEPARATE CURRENCY REPORTING" title="Some Meta spend is reported in another currency." description={`${data.profitability.excludedMetaCurrencies.join(", ")} spend is kept separate from ${data.currency} economics so Stride does not distort the totals with an implicit conversion.`} /> : null}
    </div>
  );
}

function percentageOf(value: number, total: number) {
  return total > 0 ? `${((value / total) * 100).toFixed(1)}%` : "—";
}

function formatPointChange(value: number) {
  const points = value * 100;
  if (Math.abs(points) < 0.05) return "No material change";
  return `${points > 0 ? "+" : ""}${points.toFixed(1)} pts`;
}

function formatRelativeChange(value: number) {
  const percent = value * 100;
  if (Math.abs(percent) < 0.05) return "No material change";
  return `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
}

function sourceLabel(source: string) {
  switch (source) {
    case "FACEBOOK": return "Facebook";
    case "INSTAGRAM": return "Instagram";
    case "META": return "Meta (surface unknown)";
    case "GOOGLE": return "Google";
    case "TIKTOK": return "TikTok";
    default: return titleCase(source);
  }
}

function sourceTone(source: string): "commerce" | "paid" | "profit" | "warning" | "danger" | "info" {
  if (source === "FACEBOOK" || source === "INSTAGRAM" || source === "META" || source === "TIKTOK") return "paid";
  if (source === "GOOGLE") return "commerce";
  return "info";
}

function CustomerSegment({
  label,
  orders,
  revenue,
  aov,
  totalOrders,
  currency,
  change,
}: {
  label: string;
  orders: number;
  revenue: number;
  aov: number | null;
  totalOrders: number;
  currency: string;
  change: number | null;
}) {
  return (
    <div className="home-customer-segment">
      <div><span>{label}</span><strong>{formatNumber(orders)}</strong><small>{percentageOf(orders, totalOrders)} of classified + unclassified orders</small></div>
      <div><span>Net revenue</span><strong>{formatMoney(revenue, currency)}</strong></div>
      <div><span>AOV</span><strong>{aov == null ? "—" : formatMoney(aov, currency)}</strong></div>
      <div><span>Orders vs previous</span><strong>{change == null ? "—" : formatRelativeChange(change)}</strong></div>
    </div>
  );
}

function HealthItem({ tone, title, detail, meta }: { tone: "good" | "warn"; title: string; detail: string; meta: string }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{title}</strong><small>{detail}</small></div><span>{meta}</span></div>;
}