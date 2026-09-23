"use client";

import Link from "next/link";
import { useState } from "react";
import { getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelDashboard } from "@/modules/pixel/pixel.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";
import { sourceLabel, sourceTone } from "@/shared/lib/source-labels";
import { getOverviewData } from "../overview.api";
import type { OverviewMetric, OverviewSection } from "../overview.types";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const range = period.range;
  const rangeKey = unifiedRangeKey(range);
  const overview = useApiResource(
    storeId ? `overview:${storeId}:${rangeKey}` : null,
    ({ fresh }) => getOverviewData(storeId!, range, { fresh }),
  );
  const unifiedHome = useApiResource(
    storeId ? `unified-home:${storeId}:${rangeKey}` : null,
    ({ fresh }) => getUnifiedHome(storeId!, range, { fresh }),
  );
  const pixel = useApiResource(
    storeId ? `overview-pixel:${storeId}:${rangeKey}` : null,
    ({ fresh }) => getPixelDashboard(storeId!, range, { fresh }),
  );

  if (!store) return null;

  const data = overview.data;
  const periodLabel = analyticsPeriodLabel(period);

  if (overview.loading && !data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Workspace" title="Home" description="Loading the current business picture…" />
        <StatePanel eyebrow="HOME" title="Loading Shopify business truth…" />
      </div>
    );
  }

  if (overview.error || !data) {
    return (
      <div className="feature-page">
        <PageHeader eyebrow="Workspace" title="Home" description="A decision-first view of store performance and evidence health." />
        <StatePanel tone="error" title="Home could not be loaded." description={overview.error ?? "No overview data was returned."} action={<button className="secondary-button" onClick={() => void overview.reload()}>Retry</button>} />
      </div>
    );
  }

  const revenue = metric(data, "netRevenue");
  const orders = metric(data, "orders");
  const aov = metric(data, "averageOrderValue");
  const contribution = metric(data, "contributionBeforeAds");
  const contributionMargin = metric(data, "contributionMargin");
  const acquisitionSection = section(data, "acquisition");
  const customerSection = section(data, "customers");
  const inventorySection = section(data, "inventory");
  const productSection = section(data, "products");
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
  const unified = unifiedHome.data;
  const paidEconomics = unified?.blendedEconomics.current;
  const paidLoading = unifiedHome.loading && !unified;
  const contributionAvailable = Boolean(paidEconomics?.evidenceAvailable && paidEconomics.contributionAfterAdvertising != null);
  const merAvailable = Boolean(paidEconomics?.evidenceAvailable && paidEconomics.mer != null);
  const paidSpendAvailable = Boolean(paidEconomics?.evidenceAvailable && paidEconomics.compatiblePaidSpend != null);
  const paidCurrency = unified?.blendedEconomics.currency ?? data.currency;
  const providerDistribution = (unified?.providerEvidence ?? [])
    .filter((entry) => entry.current.spend != null && entry.currency)
    .map((entry) => ({
      label: `${providerLabel(entry.provider)} · ${entry.currency}`,
      value: entry.current.spend!,
      displayValue: formatMoney(entry.current.spend!, entry.currency!),
      meta: `${entry.current.impressions == null ? "impressions unavailable" : `${formatNumber(entry.current.impressions)} impressions`} · ${entry.current.providerConversions == null ? "conversions unavailable" : `${formatNumber(entry.current.providerConversions)} provider conversions`}`,
      tone: "paid" as const,
    }));
  const activeProviderCount = new Set(unified?.accounts.map((account) => account.provider) ?? []).size;
  const paidLimitationCount = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY").length ?? 0;
  const topProducts = productSection?.available ? productSection.data.items.slice(0, 5) : [];
  const inventory = inventorySection?.available ? inventorySection.data : null;
  const storefront = pixel.data;

  return (
    <div className="feature-page v3-home-page">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="What happened, what changed, what needs attention, and where to investigate next."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={overview.loading || unifiedHome.loading || pixel.loading} onChange={setPeriod} /><button className="secondary-button" type="button" onClick={() => { void overview.reload(); void unifiedHome.reload(); void pixel.reload(); }}>Refresh</button></>}
      />

      <section className="v3-home-summary">
        <div><span>Selected period</span><strong>{periodLabel}</strong><small>{range.from} → {range.to}</small></div>
        <div><span>Store currency</span><strong>{data.currency}</strong><small>{store.ianaTimezone}</small></div>
        <div><span>Paid providers</span><strong>{paidLoading ? "Loading…" : formatNumber(activeProviderCount)}</strong><small>{paidLoading ? "Reading unified provider scope" : `${paidLimitationCount} paid-media limitations`}</small></div>
        <div><span>Data health</span><strong>{unified?.dataQuality.confidence ?? data.dataQuality.confidence}</strong><small>{data.dataQuality.issues.length + paidLimitationCount} current evidence notes</small></div>
      </section>

      {unifiedHome.error ? <StatePanel tone="error" eyebrow="PAID MEDIA" title="Unified paid-media economics could not be loaded." description={unifiedHome.error} action={<button className="secondary-button" onClick={() => void unifiedHome.reload()}>Retry paid media</button>} /> : null}

      <section className="v3-metric-grid">
        <MetricCard label="Shopify net revenue" value={formatMoney(revenue.current, data.currency)} change={revenue.change} detail="Shopify commerce truth" tone="commerce" />
        <MetricCard label="Orders" value={formatNumber(orders.current)} change={orders.change} detail="Shopify orders in the selected range" tone="commerce" />
        <MetricCard label="Average order value" value={formatMoney(aov.current, data.currency)} change={aov.change} detail="Net revenue ÷ orders" tone="commerce" />
        <MetricCard label="Contribution before ads" value={formatMoney(contribution.current, data.currency)} change={contribution.change} detail={`${formatPercent(contributionMargin.current)} contribution margin`} tone="profit" />
        <MetricCard label="Compatible paid spend" value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(paidEconomics!.compatiblePaidSpend!, paidCurrency) : "Unavailable"} change={unified?.blendedEconomics.change.compatiblePaidSpend ?? null} detail={paidSpendAvailable ? "Backend-validated same-currency provider spend" : "Required paid-media evidence is incomplete"} tone="paid" />
        <MetricCard label="Blended MER" value={paidLoading ? "Loading…" : merAvailable ? formatRatio(paidEconomics!.mer) : "Unavailable"} change={unified?.blendedEconomics.change.mer ?? null} detail="Shopify net revenue ÷ compatible paid spend" tone="profit" />
        <MetricCard label="Contribution after advertising" value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(paidEconomics!.contributionAfterAdvertising!, paidCurrency) : "Unavailable"} change={unified?.blendedEconomics.change.contributionAfterAdvertising ?? null} detail={contributionAvailable ? "Backend-owned blended economics" : "Missing paid-media evidence is not zero"} tone="profit" />
      </section>

      <section className="v3-home-grid">
        <ChartCard eyebrow="Paid media" title="Provider distribution" summary={providerDistribution.length ? "Provider-reported spend remains separate by provider and currency." : "No compatible paid spend is available for this range."}>
          {providerDistribution.length ? <RankedBars items={providerDistribution} /> : <StatePanel title="Paid-media distribution unavailable." description="Connect/select accounts or resolve current evidence limitations. Missing spend is not displayed as zero." />}
        </ChartCard>

        <ChartCard eyebrow="Acquisition" title="First-party paid sessions" summary={acquisitionItems.length ? "Paid sessions observed by the Stride Pixel; this is not ad-platform conversion attribution." : "No paid session evidence was observed in this range."}>
          {acquisitionItems.length ? <RankedBars items={acquisitionItems} /> : <StatePanel title="No paid session evidence for this range." description="This does not imply zero provider delivery; it means first-party paid-session evidence is unavailable or empty." />}
        </ChartCard>
      </section>

      <section className="v3-home-grid">
        <ChartCard eyebrow="Storefront" title="Conversion context" summary="First-party storefront behavior is observational evidence, not causal attribution.">
          {pixel.loading && !storefront ? <StatePanel title="Loading storefront evidence…" /> : pixel.error ? <StatePanel tone="error" title="Storefront evidence could not be loaded." description={pixel.error} /> : storefront ? <div className="v3-home-funnel"><div><span>Sessions</span><strong>{formatNumber(storefront.current.sessions)}</strong></div><div><span>Product views</span><strong>{formatNumber(storefront.current.productViews)}</strong></div><div><span>Add to carts</span><strong>{formatNumber(storefront.current.addToCarts)}</strong></div><div><span>Checkouts</span><strong>{formatNumber(storefront.current.checkoutStarts)}</strong></div><div><span>Purchases</span><strong>{formatNumber(storefront.current.purchases)}</strong></div></div> : <StatePanel title="No storefront evidence is available." />}
        </ChartCard>

        <ChartCard eyebrow="Inventory" title="Pressure signals" summary="Inventory stays Shopify truth; paid-media pressure only influences interpretation when the backend says the evidence is usable.">
          {inventory ? <div className="v3-home-funnel"><div><span>Out of stock</span><strong>{formatNumber(inventory.outOfStock)}</strong></div><div><span>Low stock</span><strong>{formatNumber(inventory.lowStock)}</strong></div><div><span>Healthy</span><strong>{formatNumber(inventory.healthy)}</strong></div></div> : <StatePanel title="Inventory context unavailable for this period." />}
        </ChartCard>
      </section>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Products</span><h2>Top Shopify products</h2></div><Link className="text-action" href="/app/products">Open Products →</Link></div>
        {topProducts.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product</th><th>Net revenue</th><th>Orders</th><th>Units</th><th>Change</th></tr></thead><tbody>{topProducts.map((product) => <tr key={product.productId}><td><Link href={`/app/products/${product.productId}`}><strong>{product.title}</strong></Link></td><td>{formatMoney(product.current.netRevenue, data.currency)}</td><td>{formatNumber(product.current.orders)}</td><td>{formatNumber(product.current.units)}</td><td>{formatChange(product.change.netRevenue)}</td></tr>)}</tbody></table></div> : <StatePanel title="No product performance data for this range." />}
      </section>

      <section className="v3-home-grid">
        <ChartCard eyebrow="Customers" title="Customer context" summary="Shopify customer/order evidence for this period.">
          {customerAnalytics ? <div className="v3-home-funnel"><div><span>New</span><strong>{formatNumber(customerAnalytics.newCustomers)}</strong></div><div><span>Returning</span><strong>{formatNumber(customerAnalytics.returningCustomers)}</strong></div><div><span>Returning revenue share</span><strong>{formatPercent(customerAnalytics.returningRevenueShare)}</strong></div></div> : <StatePanel title="Customer context unavailable for this period." />}
        </ChartCard>

        <ChartCard eyebrow="Attention" title="What needs attention" summary="Backend limitations remain explicit instead of being collapsed into generic no-data states.">
          <div className="grid gap-2">
            {(unified?.dataQuality.items ?? []).filter((item) => item.status !== "HEALTHY").slice(0, 4).map((item) => <StatePanel key={`${item.code}:${item.accountId ?? item.provider ?? item.message}`} tone={item.status === "BLOCKED" ? "error" : "warning"} eyebrow={item.surface} title={humanize(item.code)} description={item.message} />)}
            {!paidLimitationCount ? <StatePanel title="No active paid-media evidence warning." description="Open Decisions for current deterministic findings or Data Quality for the complete audit." /> : null}
          </div>
        </ChartCard>
      </section>

      <section className="v1-source-footer">
        <div><span>Investigate</span><strong>Decisions</strong><small><Link href="/app/intelligence">Open deterministic findings →</Link></small></div>
        <div><span>Evidence</span><strong>Data Quality</strong><small><Link href="/app/settings/data-quality">Review limitations →</Link></small></div>
      </section>
    </div>
  );
}

function metric(data: { metrics: Record<string, OverviewMetric> }, key: string) {
  return data.metrics[key] ?? { current: 0, comparison: 0, change: null };
}

function section<T>(data: { sections: Record<string, OverviewSection<unknown>> }, key: string) {
  return data.sections[key] as OverviewSection<T> | undefined;
}

function formatRelativeChange(value: number) {
  const direction = value > 0 ? "+" : "";
  return `${direction}${(value * 100).toFixed(1)}%`;
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}

function humanize(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}
