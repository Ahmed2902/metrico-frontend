"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  type AnalyticsPeriodDays,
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
  const [periodDays, setPeriodDays] = useState<AnalyticsPeriodDays>(30);
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}:${periodDays}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh, days: periodDays }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", periodDays);
  const pixelBehavior = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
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
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const highPriority = intelligence.available ? intelligence.data.highPriorityCount : 0;
  const behavior = pixelBehavior.data?.current;
  const behaviorUnderstanding = pixelBehavior.data?.understanding?.current;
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
  const merTrend = points.map((point) => point.blended.mer ?? 0);
  const pixelChange = pixelBehavior.data?.change;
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

  return (
    <div className="feature-page v3-home">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="See what changed, what needs attention, and where to act across sales, ads, storefront conversion and inventory."
        actions={<>
          <AnalyticsPeriodSelect value={periodDays} disabled={dashboard.loading} onChange={setPeriodDays} />
          <button className="secondary-button" type="button" disabled={dashboard.loading} onClick={() => void Promise.all([dashboard.reload(), pixelBehavior.reload()])}>Refresh</button>
          <Link className="primary-button" href="/app/intelligence">Review decisions</Link>
        </>}
      />

      <section className="v3-home-summary">
        <div>
          <span>{store.name} · {analyticsPeriodLabel(periodDays)}</span>
          <strong>{data.window.current.from} → {data.window.current.to}</strong>
          <small>Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)} · Meta {data.availability.meta.connected ? `synced ${relativeTime(data.availability.meta.lastInsightsSyncedAt)}` : "not connected"}</small>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="secondary-button" href="/app/analytics">Analytics</Link>
          <Link className="secondary-button" href="/app/ads">Advertising</Link>
          <Link className="secondary-button" href="/app/inventory">Inventory</Link>
        </div>
      </section>

      <section className="v3-metric-grid v3-grid-6" aria-label="Business performance summary">
        <MetricCard label="Net revenue" value={formatMoney(current.netOrderValue, data.currency)} change={commerceChange.netOrderValue} tone="commerce" points={revenueTrend} detail={`${formatNumber(current.orders)} orders`} />
        <MetricCard label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} tone="profit" detail={`${Math.round(data.profitability.current.costCoverage * 100)}% cost coverage`} />
        <MetricCard label="Orders" value={formatNumber(current.orders)} change={commerceChange.orders} tone="info" points={orderTrend} detail={`${formatNumber(current.units)} units · AOV ${current.aov == null ? "—" : formatMoney(current.aov, data.currency)}`} />
        <MetricCard label="Blended MER" value={formatRatio(data.blended.current.mer)} change={data.blended.change.mer} tone="profit" points={merTrend} detail="Shopify value ÷ same-currency Meta spend" />
        <MetricCard label="Meta spend" value={metaCurrency ? formatMoney(metaCurrency.current.spend, metaCurrency.currency) : "No same-currency data"} change={metaCurrency?.change.spend} inverseChange tone="paid" points={metaCurrency ? spendTrend : undefined} detail={metaCurrency ? `${formatNumber(metaCurrency.current.impressions)} impressions` : `${data.currency} spend is not available; other currencies are shown separately`} />
        <MetricCard label="Storefront conversion" value={behavior ? formatPercent(behavior.linkedPurchaseRate) : pixelInstalled ? "Loading" : "Pixel off"} change={pixelChange?.linkedPurchaseRate} tone="commerce" detail={behavior ? `${formatNumber(behavior.linkedPurchaseSessions)} linked purchase sessions${behaviorUnderstanding?.checkoutAbandonmentRate == null ? "" : ` · ${formatPercent(behaviorUnderstanding.checkoutAbandonmentRate)} checkout abandonment`}` : "First-party observed sessions"} />
      </section>

      {pixelUnavailable ? <StatePanel tone="error" eyebrow="STOREFRONT DATA" title="Stride Pixel analytics are temporarily unavailable." description={pixelBehavior.error ?? "The Pixel is active, but current behavior analytics could not be loaded."} action={<button className="secondary-button" type="button" onClick={() => void pixelBehavior.reload()}>Retry Pixel analytics</button>} /> : null}

      <ChartCard className="home-decisions-card" eyebrow="Decisions" title="What needs attention" description={highPriority ? `${formatNumber(highPriority)} high-priority finding${highPriority === 1 ? "" : "s"} currently need review. Decisions keep their rule-specific evidence windows when you change the dashboard period.` : "Stride surfaces the most important current deterministic findings here. Decision rules keep their own validated evidence windows."} action={<Link className="text-action" href="/app/intelligence">Open all decisions →</Link>}>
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

      <div className="v3-dashboard-grid">
        <ChartCard eyebrow="Performance" title="Revenue, refunds & paid spend" description="Daily Shopify net order value, linked refunds and same-currency Meta spend. They share a currency, not an attribution model." action={<Link className="text-action" href="/app/analytics">Open analytics →</Link>}>
          {performance.available ? (
            <SimpleLineChart
              labels={points.map((point) => point.date)}
              series={[
                { key: "revenue", label: "Net revenue", values: revenueTrend, tone: "commerce" },
                { key: "refunds", label: "Refunds", values: refundTrend, tone: "danger" },
                { key: "spend", label: "Meta spend", values: spendTrend, tone: "paid" },
              ]}
              yLabel={data.currency}
            />
          ) : <div className="v3-chart-empty">Performance trend is temporarily unavailable.</div>}
        </ChartCard>

        <ChartCard eyebrow="Storefront" title="Conversion funnel" description="Observed first-party sessions from Stride Pixel." action={<Link className="text-action" href="/app/behavior">Open Storefront →</Link>}>
          {behavior ? (
            <FunnelSteps steps={[
              { label: "Sessions", value: behavior.sessions },
              { label: "Product viewed", value: behavior.productViewSessions },
              { label: "Added to cart", value: behavior.addToCartSessions },
              { label: "Checkout started", value: behavior.checkoutStartSessions },
              { label: "Purchased", value: behavior.linkedPurchaseSessions },
            ]} />
          ) : <div className="v3-chart-empty">{pixelInstalled ? "Loading first-party funnel…" : "Activate Stride Pixel to see the storefront funnel."}</div>}
        </ChartCard>
      </div>

      <div className="v3-dashboard-grid v3-equal">
        <ChartCard eyebrow="Products" title="Top products by net revenue" description={`The strongest Shopify products inside the selected ${periodDays}-day window.`} action={<Link className="text-action" href="/app/analytics/products">Open product analytics →</Link>}>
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

        <ChartCard eyebrow="Customers" title="New vs returning order mix" description="Shopify customer-order classification for the selected period. This is order mix, not a unique-customer count." action={<Link className="text-action" href="/app/analytics/acquisition">Open acquisition →</Link>}>
          <RankedBars items={customerOrderMix} empty="No customer-classified orders are available for this period." />
        </ChartCard>
      </div>

      <div className="v3-dashboard-grid">
        <ChartCard eyebrow="Inventory" title="Products closest to stock pressure" description={`Lowest observed days of cover using selling velocity from the selected ${periodDays}-day window.`} action={<Link className="text-action" href="/app/inventory">Open inventory →</Link>}>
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

        <ChartCard eyebrow="Data health" title="Can Stride trust the inputs?" description="Data reliability stays visible so a business change is not confused with a sync problem." action={<Link className="text-action" href="/app/settings/data-quality">Open data health →</Link>}>
          <div className="v3-health-grid">
            <HealthItem tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"} title="Shopify" detail={data.availability.shopify.orderHistory.syncReady ? "Business data ready" : "Order history needs attention"} meta={relativeTime(data.availability.shopify.lastStoreSyncedAt)} />
            <HealthItem tone={data.availability.meta.connected ? "good" : "warn"} title="Meta Ads" detail={data.availability.meta.connected ? `${data.availability.meta.selectedAdAccounts} selected account${data.availability.meta.selectedAdAccounts === 1 ? "" : "s"}` : "Not connected"} meta={data.availability.meta.connected ? relativeTime(data.availability.meta.lastInsightsSyncedAt) : "—"} />
            <HealthItem tone={pixelInstalled && !pixelUnavailable ? "good" : "warn"} title="Stride Pixel" detail={!pixelInstalled ? "Not active" : pixelUnavailable ? "Analytics unavailable" : `${behavior ? formatNumber(behavior.sessions) : "Loading"} recent sessions`} meta={!pixelInstalled ? "—" : pixelUnavailable ? "Needs retry" : relativeTime(store.pixelInstallation?.lastEventAt)} />
            <HealthItem tone={data.availability.inventoryMode === "TRUSTED" ? "good" : "warn"} title="Inventory" detail={data.availability.inventoryMode === "TRUSTED" ? "Trusted for decisions" : "Visible, not trusted for rules"} meta={titleCase(data.availability.inventoryMode)} />
          </div>
        </ChartCard>
      </div>

      {data.profitability.excludedMetaCurrencies.length ? <StatePanel eyebrow="SEPARATE CURRENCY REPORTING" title="Some Meta spend is reported in another currency." description={`${data.profitability.excludedMetaCurrencies.join(", ")} spend is kept separate from ${data.currency} economics so Stride does not distort the totals with an implicit conversion.`} /> : null}
    </div>
  );
}

function percentageOf(value: number, total: number) {
  return total > 0 ? `${((value / total) * 100).toFixed(1)}%` : "—";
}

function HealthItem({ tone, title, detail, meta }: { tone: "good" | "warn"; title: string; detail: string; meta: string }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{title}</strong><small>{detail}</small></div><span>{meta}</span></div>;
}
