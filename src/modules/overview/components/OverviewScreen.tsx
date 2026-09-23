"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getUnifiedHome, unifiedRangeKey } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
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
import { MetricCard } from "@/shared/components/analytics/MetricCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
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
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="Loading the current business picture…" /><StatePanel eyebrow="HOME" title="Loading Shopify business truth…" /></div>;
  }

  if (dashboard.error || !dashboard.data) {
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="A decision-first view of store performance and evidence health." /><StatePanel tone="error" title="Home could not be loaded." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} /></div>;
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return <div className="feature-page"><PageHeader eyebrow="Workspace" title="Home" description="Connect Shopify first so Stride can establish commerce truth." /><StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds, inventory and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const current = data.commerce.current;
  const commerceChange = data.commerce.change;
  const topProductsSection = dashboard.data.sections.topProducts;
  const topProducts = topProductsSection?.available ? topProductsSection.data.slice(0, 5) : [];
  const unified = unifiedHome.data;
  const economics = unified?.blendedEconomics.current;
  const paidLoading = unifiedHome.loading && !unified;
  const paidSpendAvailable = Boolean(economics?.evidenceAvailable && economics.compatiblePaidSpend != null);
  const merAvailable = Boolean(economics?.evidenceAvailable && economics.mer != null);
  const contributionAvailable = Boolean(economics?.evidenceAvailable && economics.contributionAfterAdvertising != null);
  const paidCurrency = unified?.blendedEconomics.currency ?? data.currency;
  const providerDistribution = (unified?.providerEvidence ?? [])
    .filter((entry) => entry.current.spend != null && entry.currency)
    .map((entry) => ({
      label: `${providerLabel(entry.provider)} · ${entry.currency}`,
      value: entry.current.spend!,
      displayValue: formatMoney(entry.current.spend!, entry.currency!),
      meta: `${entry.current.impressions == null ? "Impressions unavailable" : `${formatNumber(entry.current.impressions)} impressions`} · ${entry.current.providerConversions == null ? "Conversions unavailable" : `${formatNumber(entry.current.providerConversions)} provider conversions`}`,
      tone: "paid" as const,
    }));
  const activeProviderCount = new Set(unified?.accounts.map((account) => account.provider) ?? []).size;
  const paidLimitations = unified?.dataQuality.items.filter((item) => item.status !== "HEALTHY") ?? [];
  const behavior = pixelBehavior.data?.current;
  const behaviorUnderstanding = pixelBehavior.data?.understanding?.current;
  const selectedPeriodLabel = analyticsPeriodLabel(period);

  return (
    <div className="feature-page v3-home home-overview-dense">
      <PageHeader
        eyebrow="Workspace"
        title="Home"
        description="What happened, what changed, what needs attention, and where to investigate next."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={dashboard.loading || unifiedHome.loading} onChange={setPeriod} /><button className="secondary-button" type="button" disabled={dashboard.loading || unifiedHome.loading} onClick={() => void Promise.all([dashboard.reload(), unifiedHome.reload(), pixelBehavior.reload()])}>Refresh</button><Link className="primary-button" href="/app/intelligence">Review decisions</Link></>}
      />

      <section className="v3-home-summary home-summary-compact">
        <div><span>{store.name} · {selectedPeriodLabel}</span><strong>{data.window.current.from} → {data.window.current.to}</strong><small>Shopify remains commerce truth; paid-media values below use the unified backend evidence contract.</small></div>
        <div><span>Paid providers</span><strong>{paidLoading ? "Loading…" : formatNumber(activeProviderCount)}</strong><small>{paidLoading ? "Reading provider scope" : `${paidLimitations.length} paid-media evidence note${paidLimitations.length === 1 ? "" : "s"}`}</small></div>
      </section>

      {unifiedHome.error ? <StatePanel tone="error" eyebrow="PAID MEDIA" title="Unified paid-media economics could not be loaded." description={unifiedHome.error} action={<button className="secondary-button" onClick={() => void unifiedHome.reload()}>Retry paid media</button>} /> : null}

      <section className="v3-metric-grid home-kpi-grid" aria-label="Business performance summary">
        <MetricCard label="Shopify net revenue" value={formatMoney(current.netOrderValue, data.currency)} change={commerceChange.netOrderValue} tone="commerce" detail={`${formatNumber(current.orders)} completed orders`} />
        <MetricCard label="Orders" value={formatNumber(current.orders)} change={commerceChange.orders} tone="info" detail="Shopify orders in the selected range" />
        <MetricCard label="Units sold" value={formatNumber(current.units)} change={commerceChange.units} tone="commerce" detail={`${current.orders ? (current.units / current.orders).toFixed(2) : "0.00"} units / order`} />
        <MetricCard label="Average order value" value={current.aov == null ? "Unavailable" : formatMoney(current.aov, data.currency)} change={commerceChange.aov} tone="profit" detail="Shopify net order value ÷ orders" />
        <MetricCard label="Compatible paid spend" value={paidLoading ? "Loading…" : paidSpendAvailable ? formatMoney(economics!.compatiblePaidSpend!, paidCurrency) : "Unavailable"} change={paidSpendAvailable ? unified?.blendedEconomics.change.compatiblePaidSpend ?? null : null} tone="paid" detail={paidSpendAvailable ? "Complete same-currency selected-account evidence" : "Required paid-media evidence is missing or incompatible"} />
        <MetricCard label="Blended MER" value={paidLoading ? "Loading…" : merAvailable ? formatRatio(economics!.mer) : "Unavailable"} change={merAvailable ? unified?.blendedEconomics.change.mer ?? null : null} tone="profit" detail="Shopify net order value ÷ backend-validated compatible paid spend" />
        <MetricCard label="Contribution after advertising" value={paidLoading ? "Loading…" : contributionAvailable ? formatMoney(economics!.contributionAfterAdvertising!, paidCurrency) : "Unavailable"} change={contributionAvailable ? unified?.blendedEconomics.change.contributionAfterAdvertising ?? null : null} tone="profit" detail={contributionAvailable ? "Backend-owned blended economics" : "Missing paid-media evidence is not converted to zero"} />
        <MetricCard label="Checkout abandonment" value={behaviorUnderstanding?.checkoutAbandonmentRate == null ? pixelInstalled ? "Loading" : "Pixel off" : formatPercent(behaviorUnderstanding.checkoutAbandonmentRate)} tone={behaviorUnderstanding?.checkoutAbandonmentRate != null && behaviorUnderstanding.checkoutAbandonmentRate >= 0.7 ? "warning" : "commerce"} detail="First-party Pixel observation, not provider attribution" />
      </section>

      <div className="v3-dashboard-grid v3-equal home-context-grid">
        <ChartCard eyebrow="Paid media" title="Provider distribution" description="Provider-reported spend stays separated by provider and currency; attributed conversion value is never summed as Shopify revenue." action={<Link className="text-action" href="/app/ads">Open Advertising →</Link>}>
          {providerDistribution.length ? <RankedBars items={providerDistribution} /> : <StatePanel title="Paid-media distribution unavailable." description="No compatible provider spend is available for this range. Missing evidence is not displayed as zero." />}
        </ChartCard>

        <ChartCard eyebrow="Storefront" title="Conversion context" description="First-party storefront behavior is observational evidence, not causal attribution." action={<Link className="text-action" href="/app/behavior">Open Storefront →</Link>}>
          {pixelBehavior.error ? <StatePanel tone="error" title="Storefront evidence could not be loaded." description={pixelBehavior.error} /> : behavior ? <div className="v3-home-funnel"><div><span>Sessions</span><strong>{formatNumber(behavior.sessions)}</strong></div><div><span>Product views</span><strong>{formatNumber(behavior.productViewSessions)}</strong></div><div><span>Add to carts</span><strong>{formatNumber(behavior.addToCartSessions)}</strong></div><div><span>Checkouts</span><strong>{formatNumber(behavior.checkoutStartSessions)}</strong></div><div><span>Purchases</span><strong>{formatNumber(behavior.linkedPurchaseSessions)}</strong></div></div> : <StatePanel title={pixelInstalled ? "Loading storefront evidence…" : "Stride Pixel is not active."} />}
        </ChartCard>
      </div>

      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Products</span><h2>Top Shopify products</h2></div><Link className="text-action" href="/app/products">Open Products →</Link></div>
        {topProducts.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product</th><th>Net revenue</th><th>Orders</th><th>Units</th><th>Change</th></tr></thead><tbody>{topProducts.map((product) => <tr key={product.productId}><td><Link href={`/app/products/${product.productId}`}><strong>{product.title}</strong></Link></td><td>{formatMoney(product.current.netRevenue, data.currency)}</td><td>{formatNumber(product.current.orders)}</td><td>{formatNumber(product.current.units)}</td><td>{formatChange(product.change.netRevenue)}</td></tr>)}</tbody></table></div> : <StatePanel title="No product performance data for this range." />}
      </section>

      <ChartCard eyebrow="Attention" title="What needs attention" description="Unified backend limitations remain explicit instead of being collapsed into generic no-data states." action={<Link className="text-action" href="/app/settings/data-quality">Open Data Quality →</Link>}>
        <div className="grid gap-2">
          {paidLimitations.slice(0, 5).map((item) => <StatePanel key={`${item.code}:${item.accountId ?? item.provider ?? item.message}`} tone={item.status === "BLOCKED" ? "error" : "warning"} eyebrow={item.surface} title={titleCase(item.code)} description={item.message} />)}
          {!paidLimitations.length ? <StatePanel title="No active paid-media evidence warning." description="Open Decisions for current deterministic findings or Data Quality for the complete audit." /> : null}
        </div>
      </ChartCard>

      <section className="v1-source-footer">
        <div><span>Investigate</span><strong>Decisions</strong><small><Link href="/app/intelligence">Open deterministic findings →</Link></small></div>
        <div><span>Truth boundary</span><strong>Provider attribution is evidence, not Shopify revenue.</strong><small>{unified?.capabilities.providerAttribution.reason ?? "Paid-media attribution and commerce truth remain source-labelled."}</small></div>
      </section>
    </div>
  );
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  return "Meta";
}
