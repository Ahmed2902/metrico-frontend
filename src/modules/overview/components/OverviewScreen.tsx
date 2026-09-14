"use client";

import Link from "next/link";
import { AnalyticsKpi } from "@/modules/analytics/components/AnalyticsKpi";
import { PerformanceTrendChart } from "@/modules/analytics/components/PerformanceTrendChart";
import { ProfitabilityBridge } from "@/modules/analytics/components/ProfitabilityBridge";
import { formatPercent, formatRatio } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorOverview } from "@/modules/pixel/pixel.api";
import { pixelLiveRange } from "@/modules/pixel/pixel-live-range";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge, SourceLegend } from "@/shared/components/ui/SourceBadge";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber, relativeTime, titleCase } from "@/shared/lib/format";
import { getOverviewDashboard } from "../overview.api";

export function OverviewScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const dashboard = useApiResource(
    storeId ? `analytics-dashboard:${storeId}` : null,
    ({ fresh }) => getOverviewDashboard(storeId!, { fresh }),
  );
  const pixelInstalled = store?.pixelInstallation?.status === "ACTIVE";
  const liveRange = pixelLiveRange(store?.ianaTimezone ?? "UTC", 30);
  const pixelBehavior = useApiResource(
    storeId && pixelInstalled ? `overview-pixel:${storeId}:${liveRange.from}:${liveRange.to}` : null,
    () => getPixelBehaviorOverview(storeId!, liveRange),
  );

  if (!store) return null;

  if (dashboard.loading && !dashboard.data) {
    return (
      <div className="feature-page overview-page v1-overview-page overview-v2">
        <PageHeader eyebrow="Operating dashboard" title="Overview" description="Loading your latest commerce, advertising and storefront evidence." />
        <OverviewSkeleton />
      </div>
    );
  }

  if (dashboard.error || !dashboard.data) {
    return (
      <div className="feature-page overview-page v1-overview-page overview-v2">
        <PageHeader eyebrow="Operating dashboard" title="Overview" description="Commerce and advertising performance in one view." />
        <StatePanel tone="error" title="The analytics dashboard is unavailable." description={dashboard.error ?? "No dashboard was returned."} action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>} />
      </div>
    );
  }

  const data = dashboard.data.overview;
  if (!data.availability.shopify.connected) {
    return (
      <div className="feature-page overview-page v1-overview-page overview-v2">
        <PageHeader eyebrow="Operating dashboard" title="Overview" description="Connect Shopify to start building your operating picture." />
        <StatePanel eyebrow="SHOPIFY REQUIRED" title="Connect Shopify to begin." description="Products, orders, refunds and costs establish the commerce source of truth." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const current = data.commerce.current;
  const metaCurrency = data.advertising.find((item) => item.currency === data.currency);
  const intelligence = dashboard.data.sections.intelligence;
  const inventory = dashboard.data.sections.inventory;
  const recentOrders = dashboard.data.sections.recentOrders;
  const performance = dashboard.data.sections.performance;
  const recommendations = intelligence.available ? intelligence.data.recommendations : [];
  const criticalOrHigh = intelligence.available ? intelligence.data.highPriorityCount : 0;
  const behavior = pixelBehavior.data?.current;

  return (
    <div className="feature-page overview-page v1-overview-page overview-v2">
      <PageHeader
        eyebrow="Operating dashboard"
        title="Overview"
        description="The commerce, paid-media and first-party storefront signals that matter right now."
        actions={<><button className="secondary-button" type="button" disabled={dashboard.loading} onClick={() => void Promise.all([dashboard.reload(), pixelBehavior.reload()])}>Refresh</button><Link className="secondary-button" href="/app/behavior/sessions">Sessions</Link><Link className="secondary-button" href="/app/intelligence">Decision feed</Link></>}
      />

      <section className="overview-command-hero">
        <div className="overview-command-copy">
          <div className="overview-command-eyebrow"><i className="health-dot good" /><span>{store.name}</span><span>Shopify synced {relativeTime(data.availability.shopify.lastStoreSyncedAt)}</span></div>
          <div className="overview-command-value"><span>Net order value</span><strong>{formatMoney(current.netOrderValue, data.currency)}</strong><small>{formatNumber(current.orders)} orders · {formatNumber(current.units)} units · {data.window.current.from} → {data.window.current.to}</small></div>
          <div className="overview-command-actions"><Link className="primary-button" href="/app/intelligence">Review decisions</Link><Link className="secondary-button" href="/app/behavior">Open storefront analytics</Link></div>
        </div>
        <div className="overview-command-signals">
          <SignalCard label="Blended MER" value={formatRatio(data.blended.current.mer)} detail="Shopify value ÷ same-currency Meta spend" />
          <SignalCard label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} detail={`${formatPercent(data.profitability.current.costCoverage)} unit-cost coverage`} />
          <SignalCard
            label="Priority findings"
            value={intelligence.available ? formatNumber(criticalOrHigh) : "Unavailable"}
            detail={!intelligence.available ? "Decision intelligence could not be loaded" : criticalOrHigh ? "High / critical findings need review" : "No urgent deterministic findings"}
          />
          <SignalCard
            label="Pixel sessions"
            value={behavior ? formatNumber(behavior.sessions) : pixelBehavior.error ? "Unavailable" : pixelInstalled ? "Loading" : "Not active"}
            detail={behavior ? `${formatNumber(behavior.productViewSessions)} product-view sessions` : pixelBehavior.error ? "Live storefront analytics could not be loaded" : "Live first-party storefront evidence"}
          />
        </div>
      </section>

      <section className="v1-overview-toolbar overview-range-strip">
        <div><i className="health-dot good" /><div><strong>Business truth + paid evidence</strong><span>{store.ianaTimezone} · source-aware metrics</span></div></div>
        <div className="v1-overview-toolbar-meta"><span className="v1-range-chip">{data.window.current.from} → {data.window.current.to}</span><span className="v1-range-chip muted">vs {data.window.comparison.from} → {data.window.comparison.to}</span></div>
      </section>

      <section className="v1-kpi-grid overview-kpi-grid">
        <AnalyticsKpi source="SHOPIFY" label="Net order value" value={formatMoney(current.netOrderValue, data.currency)} change={data.commerce.change.netOrderValue} detail={`${formatNumber(current.orders)} orders · after current-state returns`} />
        <AnalyticsKpi source="SHOPIFY" label="Orders" value={formatNumber(current.orders)} change={data.commerce.change.orders} detail={`${formatNumber(current.units)} units`} />
        <AnalyticsKpi source="STRIDE" label="Blended MER" value={formatRatio(data.blended.current.mer)} change={data.blended.change.mer} detail="Shopify order value ÷ same-currency Meta spend" />
        <AnalyticsKpi source="STRIDE" label="Contribution after ads" value={data.profitability.current.contributionAfterAds == null ? "Unavailable" : formatMoney(data.profitability.current.contributionAfterAds, data.currency)} change={data.profitability.change.contributionAfterAds} detail={`${formatPercent(data.profitability.current.costCoverage)} unit-cost coverage`} />
      </section>

      {performance.available ? <PerformanceTrendChart data={performance.data} /> : <StatePanel tone="error" title="The performance trend is temporarily unavailable." description="Core Overview metrics are still available. Refresh to retry the chart-ready performance series." action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry trend</button>} />}

      <div className="overview-evidence-grid">
        <section className="v1-data-surface overview-storefront-pulse">
          <div className="v1-data-toolbar"><div><span>First-party storefront</span><h2>Live customer journey pulse</h2></div><Link className="text-action" href="/app/behavior/sessions">Session explorer →</Link></div>
          {!pixelInstalled ? <StatePanel eyebrow="STRIDE PIXEL" title="Turn on first-party storefront evidence." description="Install Stride Pixel to see observed sessions, product interaction and checkout progression here." action={<Link className="secondary-button" href="/app/integrations">Pixel setup</Link>} /> : pixelBehavior.error ? <StatePanel tone="error" title="Storefront pulse could not be loaded." description={pixelBehavior.error} action={<button className="secondary-button" onClick={() => void pixelBehavior.reload()}>Retry</button>} /> : behavior ? <>
            <div className="overview-pulse-metrics"><PulseMetric label="Sessions" value={behavior.sessions} /><PulseMetric label="Product views" value={behavior.productViewSessions} /><PulseMetric label="Add to cart" value={behavior.addToCartSessions} /><PulseMetric label="Checkout starts" value={behavior.checkoutStartSessions} /></div>
            <MiniFunnel sessions={behavior.sessions} productViews={behavior.productViewSessions} carts={behavior.addToCartSessions} checkouts={behavior.checkoutStartSessions} />
            <div className="overview-pulse-footer"><span>Includes the current store-local day · last event {relativeTime(store.pixelInstallation?.lastEventAt)}</span><Link href="/app/attribution">Journey attribution →</Link></div>
          </> : <div className="surface-loading">Loading live storefront evidence…</div>}
        </section>

        <aside className="v1-data-surface v1-attention-surface overview-attention-card">
          <div className="v1-data-toolbar"><div><span>Priority</span><h2>What needs attention</h2></div><Link className="text-action" href="/app/intelligence">Open feed →</Link></div>
          {!intelligence.available ? <StatePanel tone="error" title="Intelligence is temporarily unavailable." description="Core commerce analytics are still available. Open Intelligence to retry the full decision feed." /> : recommendations.length ? <div>{recommendations.slice(0, 4).map((item) => <Link className="v1-evidence-row" href="/app/intelligence" key={`${item.ruleId}:${item.entityId ?? item.title}`}><span>{titleCase(item.category)}</span><strong>{item.title}</strong><StatusBadge status={item.severity} tone={item.severity === "CRITICAL" || item.severity === "HIGH" ? "danger" : item.severity === "MEDIUM" ? "warn" : "neutral"} /></Link>)}</div> : <div className="v1-evidence-state"><div className="v1-evidence-icon">✓</div><div><strong>Nothing urgent in the current window.</strong><p>No high-priority deterministic rules fired. Data Quality still shows any coverage limitations.</p></div></div>}
        </aside>
      </div>

      <ProfitabilityBridge data={data.profitability.current} currency={data.currency} />

      <div className="v1-overview-grid overview-health-grid">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Inventory</span><h2>Supply context</h2></div><Link className="text-action" href="/app/inventory">Open inventory →</Link></div>
          <div className="v1-inventory-trust-banner"><strong>Inventory Intelligence: {titleCase(data.availability.inventoryMode)}</strong><span>{data.availability.inventoryMode === "TRUSTED" ? "Days cover can inform deterministic rules." : "Stock remains visible, but stock-driven rules stay disabled until inventory is trusted."}</span><Link href="/app/settings/inventory">Configure →</Link></div>
          {!inventory.available ? <StatePanel tone="error" title="Inventory analytics could not be loaded." description="The rest of the dashboard is still available." /> : inventory.data.items.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product / variant</th><th>Available</th><th>Incoming</th><th>30d units</th><th>Velocity</th><th>Days cover</th></tr></thead><tbody>{inventory.data.items.slice(0, 6).map((row) => <tr key={row.inventoryItemId}><td><div className="v1-table-primary"><strong>{row.product.title}</strong><span>{row.variant.displayName ?? row.variant.title}</span></div></td><td>{formatNumber(row.available)}</td><td>{formatNumber(row.incoming)}</td><td>{formatNumber(row.unitsSoldInWindow)}</td><td>{row.unitsPerDay.toFixed(2)}/day</td><td>{row.daysCover == null ? "Not used" : `${row.daysCover.toFixed(1)}d`}</td></tr>)}</tbody></table></div> : <div className="surface-loading">No inventory rows are available.</div>}
        </section>

        <aside className="v1-data-surface overview-source-card">
          <div className="v1-data-toolbar"><div><span>Sources</span><h2>Evidence health</h2></div><Link className="text-action" href="/app/settings/data-quality">Quality →</Link></div>
          <div className="v1-provider-row"><SourceBadge source="SHOPIFY" /><div><strong>Shopify</strong><span>{data.availability.shopify.orderHistory.syncReady ? "History ready" : "History needs attention"} · {data.availability.shopify.orderHistory.authorization === "ALL_ORDERS" ? "all orders" : "recent orders"}</span></div><StatusBadge status={data.availability.shopify.orderHistory.syncReady ? "READY" : "LIMITED"} tone={data.availability.shopify.orderHistory.syncReady ? "good" : "warn"} /></div>
          <div className="v1-provider-row"><SourceBadge source="META" /><div><strong>Meta Ads</strong><span>{data.availability.meta.selectedAdAccounts} account{data.availability.meta.selectedAdAccounts === 1 ? "" : "s"} · synced {relativeTime(data.availability.meta.lastInsightsSyncedAt)}</span></div><StatusBadge status={data.availability.meta.connected ? "ACTIVE" : "NOT CONNECTED"} tone={data.availability.meta.connected ? "good" : "warn"} /></div>
          <div className="v1-provider-row"><SourceBadge source="MAPPED" /><div><strong>Matched spend</strong><span>{metaCurrency ? `${formatMoney(metaCurrency.current.spend, data.currency)} in current window` : "No same-currency Meta evidence"}</span></div><StatusBadge status={metaCurrency ? "AVAILABLE" : "NO DATA"} tone={metaCurrency ? "good" : "neutral"} /></div>
          <div className="v1-provider-row"><SourceBadge source="STRIDE" /><div><strong>Stride Pixel</strong><span>{pixelInstalled ? `Last event ${relativeTime(store.pixelInstallation?.lastEventAt)}` : "Not installed"}</span></div><StatusBadge status={pixelInstalled ? "ACTIVE" : "NOT ACTIVE"} tone={pixelInstalled ? "good" : "neutral"} /></div>
        </aside>
      </div>

      {data.profitability.excludedMetaCurrencies.length ? <StatePanel eyebrow="CURRENCY ISOLATION" title="Some Meta currencies are excluded from blended economics." description={`Excluded currencies: ${data.profitability.excludedMetaCurrencies.join(", ")}. Stride does not silently convert or combine them.`} /> : null}

      <div className="v1-overview-grid v1-overview-grid-bottom">
        <section className="v1-data-surface">
          <div className="v1-data-toolbar"><div><span>Commerce</span><h2>Recent orders</h2></div><Link className="text-action" href="/app/orders">All orders →</Link></div>
          <div className="v1-recent-orders">{!recentOrders.available ? <StatePanel tone="error" title="Recent orders could not be loaded." description="The rest of the dashboard is still available." /> : recentOrders.data.length ? recentOrders.data.slice(0, 6).map((order) => <Link href={`/app/orders/${order.id}`} key={order.id}><div><strong>{order.name}</strong><span>{relativeTime(order.processedAt ?? order.shopifyCreatedAt)}</span></div><div><strong>{formatMoney(order.currentTotalAmount, order.currencyCode)}</strong><span>{order.currentQuantity} units</span></div></Link>) : <div className="surface-loading">No imported orders yet.</div>}</div>
        </section>
        <aside className="v1-data-surface overview-shortcuts">
          <div className="v1-data-toolbar"><div><span>Explore</span><h2>Go deeper</h2></div></div>
          <div className="overview-shortcut-grid">
            <Link href="/app/behavior"><strong>Storefront behavior</strong><span>Live funnel, products and landing pages →</span></Link>
            <Link href="/app/behavior/sessions"><strong>Session explorer</strong><span>Inspect event timelines and visitor journeys →</span></Link>
            <Link href="/app/attribution"><strong>Journey attribution</strong><span>Sources, paths and mapping evidence →</span></Link>
            <Link href="/app/intelligence/product-ads"><strong>Product × Ads</strong><span>Commerce and paid-media evidence together →</span></Link>
          </div>
        </aside>
      </div>

      <section className="v1-source-footer"><div><span>Sources</span><strong>Metrics keep their original provenance.</strong><small>{data.methodology.profitLabel.replaceAll("_", " ").toLowerCase()}</small></div><SourceLegend /></section>
    </div>
  );
}

function SignalCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="overview-signal-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function PulseMetric({ label, value }: { label: string; value: number }) {
  return <div><span>{label}</span><strong>{formatNumber(value)}</strong></div>;
}

function MiniFunnel({ sessions, productViews, carts, checkouts }: { sessions: number; productViews: number; carts: number; checkouts: number }) {
  const max = Math.max(1, sessions);
  const rows = [{ label: "Sessions", value: sessions }, { label: "Product view", value: productViews }, { label: "Add to cart", value: carts }, { label: "Checkout", value: checkouts }];
  return <div className="overview-mini-funnel" aria-label="Live storefront funnel">{rows.map((row) => <div key={row.label}><span>{row.label}</span><div aria-hidden="true"><i style={{ width: `${Math.max(row.value > 0 ? 7 : 0, Math.min(100, row.value / max * 100))}%` }} /></div><strong>{formatNumber(row.value)}</strong></div>)}</div>;
}

function OverviewSkeleton() {
  return <div className="monitor-skeleton overview-skeleton" aria-label="Loading overview"><div className="monitor-skeleton-hero" /><div className="monitor-skeleton-grid"><i /><i /><i /><i /></div><div className="monitor-skeleton-table"><i /><i /><i /><i /></div></div>;
}
