"use client";

import Link from "next/link";
import { useState } from "react";
import type {
  CustomerAnalytics,
  InventoryAnalyticsList,
  OverviewAnalytics,
  ProductAnalyticsList,
} from "@/modules/analytics/analytics.types";
import type { TikTokMonitorResponse } from "@/modules/ads/tiktok-monitor.api";
import type { IntelligenceSettings } from "@/modules/intelligence/intelligence.types";
import type { OverviewDashboardResponse } from "@/modules/overview/overview.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";

type AnalyticsView = "overview" | "products" | "acquisition" | "inventory";
type ProductAnalyticsRow = ProductAnalyticsList["items"][number];
type ProductLeaderboardAnalytics = {
  window: ProductAnalyticsList["window"];
  currency: string;
  methodology: string;
  ranking: {
    scope: "STORE_WIDE_WINDOW_ACTIVITY";
    metric: "NET_PRODUCT_REVENUE";
    limit: number;
    windowActiveProducts: number;
    catalogProducts: number;
  };
  totals: {
    current: ProductAnalyticsRow["current"];
    comparison: ProductAnalyticsRow["comparison"];
    change: ProductAnalyticsRow["change"];
  };
  items: Array<ProductAnalyticsRow & { rank: number }>;
};

const analyticsTabs: Array<{ view: AnalyticsView; href: string; label: string }> = [
  { view: "overview", href: "/app/analytics", label: "Performance" },
  { view: "products", href: "/app/analytics/products", label: "Products" },
  { view: "acquisition", href: "/app/analytics/acquisition", label: "Acquisition" },
  { view: "inventory", href: "/app/analytics/inventory", label: "Inventory" },
];

export function AnalyticsScreen({ view }: { view: AnalyticsView }) {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";

  const dashboard = useStoreResource<OverviewDashboardResponse>(
    connected ? "/analytics/dashboard?days=30" : null,
  );
  const products = useStoreResource<ProductLeaderboardAnalytics>(
    connected && view === "products" ? "/analytics/products/leaderboard?days=30&limit=100" : null,
  );
  const customers = useStoreResource<CustomerAnalytics>(
    connected && view === "acquisition" ? "/analytics/customers?days=30" : null,
  );
  const inventory = useStoreResource<InventoryAnalyticsList>(
    connected && view === "inventory" ? "/analytics/inventory?days=30&page=1&limit=100" : null,
  );
  const inventoryPolicy = useStoreResource<IntelligenceSettings>(
    connected && (view === "inventory" || view === "products") ? "/intelligence/settings" : null,
  );
  const tiktok = useStoreResource<TikTokMonitorResponse>(
    store ? "/analytics/tiktok-monitor?days=30&level=campaigns&page=1&limit=50" : null,
  );

  if (!store) return null;

  if (!connected) {
    return (
      <div className="feature-page analytics-page">
        <PageHeader
          eyebrow="Analytics"
          title="Connect Shopify to open analytics."
          description="Stride analytics starts with Shopify commerce truth, then layers paid-demand data and first-party behavior on top."
        />
        <StatePanel
          title="Shopify is required for commerce analytics."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  const refresh = () => void Promise.all([
    dashboard.reload(),
    products.reload(),
    customers.reload(),
    inventory.reload(),
    inventoryPolicy.reload(),
    tiktok.reload(),
  ]);

  return (
    <div className="feature-page analytics-page">
      <PageHeader
        eyebrow="Analytics · 30-day operating view"
        title={viewTitle(view)}
        description={viewDescription(view)}
        actions={<button className="secondary-button" type="button" onClick={refresh}>Refresh analytics</button>}
      />

      <nav className="analytics-tabs" aria-label="Analytics sections">
        {analyticsTabs.map((tab) => (
          <Link className={tab.view === view ? "active" : ""} href={tab.href} key={tab.view}>{tab.label}</Link>
        ))}
      </nav>

      {dashboard.loading && !dashboard.data ? (
        <StatePanel eyebrow="ANALYTICS" title="Building the 30-day operating view…" />
      ) : dashboard.error || !dashboard.data ? (
        <StatePanel
          tone="error"
          title="Analytics could not be loaded."
          description={dashboard.error ?? "The analytical overview is unavailable."}
          action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>}
        />
      ) : view === "overview" ? (
        <PerformanceView dashboard={dashboard.data} tiktok={tiktok.data} />
      ) : view === "products" ? (
        <ProductAnalyticsView data={products.data} loading={products.loading} error={products.error} policy={inventoryPolicy.data} />
      ) : view === "acquisition" ? (
        <AcquisitionView dashboard={dashboard.data} customers={customers.data} customerLoading={customers.loading} customerError={customers.error} tiktok={tiktok.data} />
      ) : (
        <InventoryAnalyticsView data={inventory.data} loading={inventory.loading} error={inventory.error} policy={inventoryPolicy.data} />
      )}
    </div>
  );
}

function viewTitle(view: AnalyticsView) {
  if (view === "products") return "Product analytics";
  if (view === "acquisition") return "Acquisition analytics";
  if (view === "inventory") return "Inventory analytics";
  return "Performance analytics";
}

function viewDescription(view: AnalyticsView) {
  if (view === "products") return "Store-wide product economics ranked by net product revenue, with current supply context attached.";
  if (view === "acquisition") return "Provider-reported paid demand and Shopify customer mix stay explicit so currencies and attribution models are never silently blended.";
  if (view === "inventory") return "Connect current supply with historical selling velocity, your restock lead time, and your low-stock threshold.";
  return "Shopify commerce truth, contribution after ads, paid-media pressure, and period-over-period movement in one analytical view.";
}

function PerformanceView({ dashboard, tiktok }: { dashboard: OverviewDashboardResponse; tiktok: TikTokMonitorResponse | null }) {
  const overview = dashboard.overview;
  const current = overview.commerce.current;
  const profitability = overview.profitability.current;
  const performance = dashboard.sections.performance.available ? dashboard.sections.performance.data : null;
  const meta = metaForStoreCurrency(overview);
  const refundRate = current.orderValue > 0 ? current.refunds / current.orderValue * 100 : 0;
  const orderMix = [
    { label: "New customer orders", value: current.newOrders },
    { label: "Returning customer orders", value: current.returningOrders },
    { label: "Unclassified orders", value: current.unknownCustomerOrders },
  ];

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Shopify order value" value={formatMoney(current.netOrderValue, overview.currency)} detail={changeDetail(overview.commerce.change.netOrderValue, "vs previous 30 days")} />
        <AnalyticsKpi label="Contribution after ads" value={profitability.contributionAfterAds == null ? "—" : formatMoney(profitability.contributionAfterAds, overview.currency)} detail={profitability.contributionAfterAds == null ? `COGS coverage ${(profitability.costCoverage * 100).toFixed(0)}%` : changeDetail(overview.profitability.change.contributionAfterAds, "vs previous 30 days")} />
        <AnalyticsKpi label="Blended MER" value={overview.blended.current.mer == null ? "—" : `${overview.blended.current.mer.toFixed(2)}×`} detail={changeDetail(overview.blended.change.mer, "Shopify value ÷ same-currency Meta spend")} />
        <AnalyticsKpi label="Refund pressure" value={`${refundRate.toFixed(1)}%`} detail={`${formatMoney(current.refunds, overview.currency)} across ${formatNumber(current.orders)} orders`} />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Commerce trend</span><h2>Daily Shopify order value</h2></div><small>Hover for exact day · merchant-local</small></div>
          {performance ? <LineChart values={performance.points.map((point) => point.commerce.netOrderValue)} labels={performance.points.map((point) => shortDate(point.date))} seriesLabel="Order value" formatValue={(value) => formatMoney(value, overview.currency)} /> : <div className="surface-loading">Daily performance series is temporarily unavailable.</div>}
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Paid pressure</span><h2>Daily Meta spend</h2></div><small>Hover for exact day · store currency</small></div>
          {performance ? <LineChart values={performance.points.map((point) => point.advertising.spend)} labels={performance.points.map((point) => shortDate(point.date))} seriesLabel="Meta spend" formatValue={(value) => formatMoney(value, overview.currency)} /> : <div className="surface-loading">Daily advertising series is temporarily unavailable.</div>}
        </section>
      </div>

      <div className="analytics-grid">
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Customer mix</span><h2>Who generated the orders</h2></div><small>All qualifying Shopify orders</small></div><BarList items={orderMix.map((item) => ({ ...item, display: formatNumber(item.value) }))} /></section>
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Paid demand</span><h2>Provider snapshots</h2></div><Link className="text-action" href="/app/analytics/acquisition">Deep dive →</Link></div><MetaChannelSummary overview={overview} meta={meta} /><TikTokChannelSummary monitor={tiktok} /></section>
      </div>
      <div className="analytics-note">Revenue and customer outcomes come from Shopify. Meta and TikTok outcomes remain provider-reported. Stride does not silently treat provider attribution as Shopify purchase truth.</div>
    </>
  );
}

function ProductAnalyticsView({ data, loading, error, policy }: { data: ProductLeaderboardAnalytics | null; loading: boolean; error: string | null; policy: IntelligenceSettings | null }) {
  if (loading && !data) return <StatePanel eyebrow="PRODUCT ANALYTICS" title="Calculating store-wide product economics…" description="The backend is aggregating product order cohorts across the full analytical window before ranking the top products." />;
  if (error || !data) return <StatePanel tone="error" title="Product analytics could not be loaded." description={error ?? "Product analytics is unavailable."} />;

  const ranked = data.items;
  const totals = data.totals.current;
  const lowStockThreshold = policy?.lowStockThreshold ?? 5;
  const supplyWarnings = ranked.filter((row) => row.product.tracksInventory && Number(row.product.totalInventory ?? 0) <= lowStockThreshold).length;

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Store-wide product revenue" value={formatMoney(totals.netProductRevenue, data.currency)} detail={changeDetail(data.totals.change.netProductRevenue, "vs previous 30 days")} />
        <AnalyticsKpi label="Store-wide net units" value={formatNumber(totals.netUnits)} detail={changeDetail(data.totals.change.netUnits, "after linked refunds")} />
        <AnalyticsKpi label="Product order touches" value={formatNumber(totals.orderCount)} detail="Summed across store-wide product aggregates" />
        <AnalyticsKpi label="Low-stock products" value={formatNumber(supplyWarnings)} detail={`Merchant threshold ≤ ${lowStockThreshold} units`} />
      </section>
      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Product economics</span><h2>Store-wide products ranked by net product revenue</h2></div><small>{ranked.length} shown · {data.ranking.windowActiveProducts} with window activity · {data.ranking.catalogProducts} catalog products</small></div>
        <div className="table-wrap"><table className="analytics-table"><thead><tr><th>Rank</th><th>Product</th><th>Net revenue</th><th>Change</th><th>Net units</th><th>Orders</th><th>Contribution</th><th>Inventory</th><th>Signal</th><th /></tr></thead><tbody>{ranked.map((row) => {
          const available = row.product.tracksInventory ? Number(row.product.totalInventory ?? 0) : null;
          const signal = available != null && available <= 0 ? "STOCKOUT" : available != null && available <= lowStockThreshold ? "LOW STOCK" : row.current.netProductRevenue > 0 ? "SELLING" : "WATCH";
          return <tr key={row.product.id}><td><strong>#{row.rank}</strong></td><td><strong>{row.product.title}</strong><small>{row.product.vendor ?? "No vendor"} · {row.product.productType ?? "No type"}</small></td><td><strong>{formatMoney(row.current.netProductRevenue, data.currency)}</strong></td><td>{formatChange(row.change.netProductRevenue)}</td><td>{formatNumber(row.current.netUnits)}</td><td>{formatNumber(row.current.orderCount)}</td><td>{row.current.contributionBeforeAds == null ? "—" : formatMoney(row.current.contributionBeforeAds, data.currency)}</td><td>{available == null ? "Untracked" : formatNumber(available)}</td><td><StatusBadge status={signal} tone={signal === "STOCKOUT" ? "danger" : signal === "LOW STOCK" ? "warn" : signal === "SELLING" ? "good" : "neutral"} /></td><td><Link className="row-action" href={`/app/products/${row.product.id}`}>Inspect ↗</Link></td></tr>;
        })}</tbody></table></div>
        {data.ranking.windowActiveProducts > ranked.length ? <div className="analytics-note">Showing the top {ranked.length} products by current net product revenue. KPI totals above remain store-wide across all current catalog products with activity in either analytical window.</div> : null}
      </section>
    </>
  );
}

function AcquisitionView({ dashboard, customers, customerLoading, customerError, tiktok }: { dashboard: OverviewDashboardResponse; customers: CustomerAnalytics | null; customerLoading: boolean; customerError: string | null; tiktok: TikTokMonitorResponse | null }) {
  const overview = dashboard.overview;
  const meta = metaForStoreCurrency(overview);
  const performance = dashboard.sections.performance.available ? dashboard.sections.performance.data : null;
  const metaReady = overview.availability.meta.connected && overview.availability.meta.selectedAdAccounts > 0;
  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Meta spend" value={metaReady && meta ? formatMoney(meta.current.spend, meta.currency) : "—"} detail={meta ? changeDetail(meta.change.spend, "vs previous 30 days") : "No store-currency Meta reporting"} />
        <AnalyticsKpi label="Meta ROAS" value={metaReady && meta?.current.providerRoas != null ? `${meta.current.providerRoas.toFixed(2)}×` : "—"} detail="Provider-reported attribution" />
        <AnalyticsKpi label="Meta CPA" value={metaReady && meta?.current.cpa != null ? formatMoney(meta.current.cpa, meta.currency) : "—"} detail="Provider purchases only" />
        <AnalyticsKpi label="Meta CTR" value={metaReady && meta?.current.ctr != null ? `${(meta.current.ctr * 100).toFixed(2)}%` : "—"} detail="Clicks ÷ impressions" />
      </section>
      <div className="analytics-grid">
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Paid trend</span><h2>Daily Meta clicks</h2></div><small>Hover for exact day</small></div>{performance ? <LineChart values={performance.points.map((point) => point.advertising.clicks)} labels={performance.points.map((point) => shortDate(point.date))} seriesLabel="Clicks" formatValue={(value) => formatNumber(Math.round(value))} /> : <div className="surface-loading">Daily advertising series is temporarily unavailable.</div>}</section>
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Customer acquisition</span><h2>New vs returning Shopify orders</h2></div><small>{customers ? `${(customers.coverage.current * 100).toFixed(0)}% classified` : "Classification coverage"}</small></div>{customerLoading && !customers ? <div className="surface-loading">Loading customer classification…</div> : customerError || !customers ? <div className="analytics-note">Customer mix is unavailable: {customerError ?? "unknown error"}</div> : <BarList items={[{ label: "New", value: customers.segments.new.current.orders, display: formatNumber(customers.segments.new.current.orders) }, { label: "Returning", value: customers.segments.returning.current.orders, display: formatNumber(customers.segments.returning.current.orders) }, { label: "Unknown", value: customers.segments.unknown.current.orders, display: formatNumber(customers.segments.unknown.current.orders) }]} />}</section>
      </div>
      <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Channel comparison</span><h2>Provider outcomes stay separate</h2></div><Link className="text-action" href="/app/ads">Open advertising →</Link></div><MetaChannelSummary overview={overview} meta={meta} /><TikTokChannelSummary monitor={tiktok} /><div className="analytics-note">Stride does not add Meta and TikTok spend, ROAS, or conversions together when currencies or attribution models may differ.</div></section>
    </>
  );
}

function InventoryAnalyticsView({ data, loading, error, policy }: { data: InventoryAnalyticsList | null; loading: boolean; error: string | null; policy: IntelligenceSettings | null }) {
  if (loading && !data) return <StatePanel eyebrow="INVENTORY ANALYTICS" title="Calculating inventory velocity…" description="Joining current Shopify stock with sales velocity from the selected analytical window." />;
  if (error || !data) return <StatePanel tone="error" title="Inventory analytics could not be loaded." description={error ?? "Inventory analytics is unavailable."} />;

  const restockLeadDays = policy?.restockLeadDays ?? 14;
  const lowStockThreshold = policy?.lowStockThreshold ?? 5;
  const tracked = data.items.filter((row) => row.tracked);
  const stockouts = tracked.filter((row) => row.available <= 0).length;
  const lowStock = tracked.filter((row) => row.available > 0 && row.available <= lowStockThreshold).length;
  const restockRisk = tracked.filter((row) => row.available > 0 && row.daysCover != null && row.daysCover <= restockLeadDays).length;
  const velocity = tracked.reduce((sum, row) => sum + row.unitsPerDay, 0);
  const watchlist = [...tracked].sort((a, b) => inventoryRiskScore(a, restockLeadDays, lowStockThreshold) - inventoryRiskScore(b, restockLeadDays, lowStockThreshold)).slice(0, 30);

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Tracked levels" value={formatNumber(tracked.length)} detail={`${data.items.length} analytical rows loaded`} />
        <AnalyticsKpi label="Stockouts" value={formatNumber(stockouts)} detail="Available inventory ≤ 0" />
        <AnalyticsKpi label="Low stock" value={formatNumber(lowStock)} detail={`Merchant threshold ≤ ${lowStockThreshold} units`} />
        <AnalyticsKpi label="Restock pressure" value={formatNumber(restockRisk)} detail={`Days cover ≤ ${restockLeadDays}-day replenishment time`} />
      </section>
      <div className="analytics-grid">
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Supply pressure</span><h2>Merchant-defined inventory risk</h2></div><small>Historical velocity, not a forecast</small></div><BarList items={[{ label: "Stockout", value: stockouts, display: formatNumber(stockouts) }, { label: `≤ ${lowStockThreshold} units`, value: lowStock, display: formatNumber(lowStock) }, { label: `≤ ${restockLeadDays} days cover`, value: restockRisk, display: formatNumber(restockRisk) }, { label: "Loaded selling velocity", value: velocity, display: `${formatNumber(velocity)} units/day` }]} /></section>
        <section className="analytics-panel"><div className="analytics-panel-head"><div><span>Inventory policy</span><h2>How Stride reads supply</h2></div><Link className="text-action" href="/app/settings/inventory-intelligence">Edit policy →</Link></div><div className="analytics-bar-list"><InventoryStat label="Low-stock threshold" value={`${lowStockThreshold} units`} /><InventoryStat label="Typical restock lead time" value={`${restockLeadDays} days`} /><InventoryStat label="Days cover" value="Available ÷ observed units/day" /><InventoryStat label="Prediction" value="None — historical velocity only" /></div></section>
      </div>
      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Supply watchlist</span><h2>Levels most likely to interrupt demand</h2></div><small>{data.items.length} loaded · {data.pagination.total} total levels</small></div>
        <div className="table-wrap"><table className="analytics-table"><thead><tr><th>Product / variant</th><th>Available</th><th>Committed</th><th>Incoming</th><th>Units / day</th><th>Days cover</th><th>State</th><th /></tr></thead><tbody>{watchlist.map((row) => { const state = inventoryState(row, restockLeadDays, lowStockThreshold); return <tr key={row.inventoryItemId}><td><strong>{row.product.title}</strong><small>{row.variant.displayName ?? row.variant.title} · {row.variant.sku ?? "No SKU"}</small></td><td>{formatNumber(row.available)}</td><td>{formatNumber(row.committed)}</td><td>{formatNumber(row.incoming)}</td><td>{row.unitsPerDay.toFixed(2)}</td><td>{row.daysCover == null ? "—" : row.daysCover.toFixed(1)}</td><td><StatusBadge status={state.label} tone={state.tone} /></td><td><Link className="row-action" href={`/app/products/${row.product.id}`}>Inspect ↗</Link></td></tr>; })}</tbody></table></div>
        {data.pagination.total > data.items.length ? <div className="analytics-note">The watchlist is ranked within the loaded analytical page. Inventory intelligence uses historical velocity and current supply; it is not a demand forecast.</div> : null}
      </section>
    </>
  );
}

function MetaChannelSummary({ overview, meta }: { overview: OverviewAnalytics; meta: OverviewAnalytics["advertising"][number] | null }) {
  const ready = overview.availability.meta.connected && overview.availability.meta.selectedAdAccounts > 0;
  return <div className="analytics-channel-card"><div className="analytics-channel-card-head"><strong>Meta Ads</strong><StatusBadge status={ready ? "LIVE" : "NOT CONNECTED"} tone={ready ? "good" : "neutral"} /></div><div className="analytics-channel-metrics"><div><span>Spend</span><strong>{ready && meta ? formatMoney(meta.current.spend, meta.currency) : "—"}</strong></div><div><span>ROAS</span><strong>{ready && meta?.current.providerRoas != null ? `${meta.current.providerRoas.toFixed(2)}×` : "—"}</strong></div><div><span>Impressions</span><strong>{ready && meta ? formatNumber(meta.current.impressions) : "—"}</strong></div><div><span>Clicks</span><strong>{ready && meta ? formatNumber(meta.current.clicks) : "—"}</strong></div></div></div>;
}

function TikTokChannelSummary({ monitor }: { monitor: TikTokMonitorResponse | null }) {
  const ready = Boolean(monitor?.connection.configured && monitor.connection.status === "ACTIVE" && monitor.connection.selectedAdvertisers > 0);
  const currencies = monitor?.summary.currencies ?? [];
  return <div className="analytics-channel-card"><div className="analytics-channel-card-head"><strong>TikTok Ads</strong><StatusBadge status={ready ? "LIVE" : "NOT CONNECTED"} tone={ready ? "good" : "neutral"} /></div>{!ready ? <div className="analytics-note">Connect and select a TikTok advertiser to add provider reporting here.</div> : currencies.length === 0 ? <div className="analytics-note">TikTok is connected, but no reporting rows are available in this 30-day window.</div> : currencies.map((metric) => <div className="analytics-channel-metrics" key={metric.currency ?? "unknown"}><div><span>Spend · {metric.currency ?? "currency n/a"}</span><strong>{formatMoney(metric.spend, metric.currency)}</strong></div><div><span>ROAS</span><strong>{metric.roas == null ? "—" : `${metric.roas.toFixed(2)}×`}</strong></div><div><span>Impressions</span><strong>{formatNumber(metric.impressions)}</strong></div><div><span>Clicks</span><strong>{formatNumber(metric.clicks)}</strong></div></div>)}</div>;
}

function AnalyticsKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function InventoryStat({ label, value }: { label: string; value: string }) {
  return <div className="analytics-bar-row"><div className="analytics-bar-top"><span>{label}</span><strong>{value}</strong></div></div>;
}

function BarList({ items }: { items: Array<{ label: string; value: number; display: string }> }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return <div className="analytics-bar-list">{items.length ? items.map((item) => <div className="analytics-bar-row" key={item.label}><div className="analytics-bar-top"><span>{item.label}</span><strong>{item.display}</strong></div><div className="analytics-bar-track"><i style={{ width: `${Math.max(2, item.value / max * 100)}%` }} /></div></div>) : <div className="surface-loading">No data in the current window.</div>}</div>;
}

function LineChart({ values, labels, seriesLabel, formatValue }: { values: number[]; labels: string[]; seriesLabel: string; formatValue(value: number): string }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const safe = values.length ? values : [0];
  const width = 900;
  const height = 280;
  const left = 72;
  const right = 22;
  const top = 20;
  const bottom = 34;
  const maxValue = Math.max(0, ...safe);
  const niceMax = niceCeiling(maxValue || 1);
  const ticks = [0, .25, .5, .75, 1].map((ratio) => ({ ratio, value: niceMax * ratio }));
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const points = safe.map((value, index) => ({
    x: safe.length === 1 ? left + plotWidth / 2 : left + index / (safe.length - 1) * plotWidth,
    y: top + plotHeight - Math.max(0, value) / niceMax * plotHeight,
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const selected = activeIndex == null ? null : points[activeIndex] ?? null;
  const labelStep = Math.max(1, Math.ceil(labels.length / 5));

  function selectFromPointer(clientX: number, element: SVGSVGElement) {
    const rect = element.getBoundingClientRect();
    const scaledX = (clientX - rect.left) / rect.width * width;
    const ratio = Math.max(0, Math.min(1, (scaledX - left) / Math.max(1, plotWidth)));
    setActiveIndex(Math.round(ratio * Math.max(0, safe.length - 1)));
  }

  return (
    <div className="analytics-chart-wrap relative overflow-visible">
      <svg
        className="analytics-chart"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${seriesLabel} trend chart`}
        onPointerMove={(event) => selectFromPointer(event.clientX, event.currentTarget)}
        onPointerLeave={() => setActiveIndex(null)}
      >
        {ticks.map((tick) => {
          const y = top + plotHeight - tick.ratio * plotHeight;
          return <g key={tick.ratio}><line className="grid" x1={left} x2={width - right} y1={y} y2={y} /><text x={left - 12} y={y + 4} textAnchor="end" className="fill-current text-[11px] opacity-60">{compactNumber(tick.value)}</text></g>;
        })}
        <polyline className="line" points={line} />
        {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={activeIndex === index ? 5 : 2.5} className="dot" opacity={activeIndex == null || activeIndex === index ? 1 : .4} />)}
        {selected ? <line x1={selected.x} x2={selected.x} y1={top} y2={top + plotHeight} className="stroke-current opacity-20" strokeDasharray="4 4" /> : null}
        {labels.map((label, index) => index % labelStep === 0 || index === labels.length - 1 ? <text key={`${label}-${index}`} x={points[index]?.x ?? left} y={height - 7} textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"} className="fill-current text-[10px] opacity-55">{label}</text> : null)}
      </svg>
      {activeIndex != null && selected ? <div className="pointer-events-none absolute top-3 z-10 rounded-xl border border-[var(--ws-border)] bg-[var(--ws-surface)] px-3 py-2 shadow-lg" style={{ left: `${Math.max(14, Math.min(86, selected.x / width * 100))}%`, transform: "translateX(-50%)" }}><span className="block text-xs opacity-60">{labels[activeIndex] ?? `Point ${activeIndex + 1}`}</span><strong className="mt-1 block whitespace-nowrap text-sm">{seriesLabel}: {formatValue(safe[activeIndex] ?? 0)}</strong></div> : null}
    </div>
  );
}

function niceCeiling(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function compactNumber(value: number) {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}m`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}k`;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function metaForStoreCurrency(overview: OverviewAnalytics) {
  return overview.advertising.find((row) => row.currency === overview.currency) ?? null;
}

function changeDetail(value: number | null, fallback: string) {
  if (value == null) return fallback;
  return `${formatChange(value)} ${fallback}`;
}

function formatChange(value: number | null) {
  if (value == null) return "—";
  const percent = value * 100;
  return `${percent > 0 ? "+" : ""}${percent.toFixed(1)}%`;
}

function shortDate(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function inventoryRiskScore(row: InventoryAnalyticsList["items"][number], restockLeadDays: number, lowStockThreshold: number) {
  if (row.available <= 0) return -100000;
  if (row.available <= lowStockThreshold) return -50000 + row.available;
  if (row.daysCover != null && row.daysCover <= restockLeadDays) return row.daysCover;
  if (row.daysCover != null) return 1000 + row.daysCover;
  return 100000 + row.available;
}

function inventoryState(row: InventoryAnalyticsList["items"][number], restockLeadDays: number, lowStockThreshold: number): { label: string; tone: "danger" | "warn" | "good" | "neutral" } {
  if (!row.tracked) return { label: "UNTRACKED", tone: "neutral" };
  if (row.available <= 0) return { label: "STOCKOUT", tone: "danger" };
  if (row.available <= lowStockThreshold) return { label: "LOW STOCK", tone: "danger" };
  if (row.daysCover != null && row.daysCover <= restockLeadDays) return { label: "RESTOCK NOW", tone: "warn" };
  return { label: "HEALTHY", tone: "good" };
}
