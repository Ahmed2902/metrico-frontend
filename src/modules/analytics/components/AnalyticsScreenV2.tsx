"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { MetaInsight, MetaStatus, TikTokInsight, TikTokStatus } from "@/modules/advertising/advertising.types";
import { dateWindow, summarizeMeta, summarizeTikTok } from "@/modules/ads/paid-monitoring";
import { useSession } from "@/modules/session/SessionProvider";
import { shopifyStoreApi } from "@/modules/shopify/shopify.api";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type {
  InventoryResponse,
  OrdersResponse,
  ProductListItem,
  ProductListResponse,
  ProductSales,
  ShopifySummary,
} from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { useStorePagedResource } from "@/shared/hooks/useStorePagedResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

type AnalyticsView = "overview" | "products" | "acquisition" | "inventory";
type ProductSalesRow = { product: ProductListItem; sales: ProductSales | null };

const analyticsTabs: Array<{ view: AnalyticsView; href: string; label: string }> = [
  { view: "overview", href: "/app/analytics", label: "Performance" },
  { view: "products", href: "/app/analytics/products", label: "Products" },
  { view: "acquisition", href: "/app/analytics/acquisition", label: "Acquisition" },
  { view: "inventory", href: "/app/analytics/inventory", label: "Inventory" },
];

export function AnalyticsScreen({ view }: { view: AnalyticsView }) {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const reportingWindow = useMemo(() => dateWindow(30), []);

  const summary = useShopifyResource<ShopifySummary>(connected ? "/summary?lowStockBelow=5" : null);
  const products = useShopifyResource<ProductListResponse>(connected ? "/products?limit=100" : null);
  const orders = useShopifyResource<OrdersResponse>(connected ? "/orders?limit=100&isTest=false" : null);
  const inventory = useShopifyResource<InventoryResponse>(connected ? "/inventory?limit=100" : null);

  const metaStatus = useStoreResource<MetaStatus>(store ? "/integrations/meta/status" : null);
  const tiktokStatus = useStoreResource<TikTokStatus>(store ? "/integrations/tiktok/status" : null);
  const metaReady = Boolean(metaStatus.data?.connected && metaStatus.data.configured);
  const tiktokReady = Boolean(tiktokStatus.data?.status === "ACTIVE" && tiktokStatus.data.selectedAdvertiserIds.length);
  const metaInsights = useStorePagedResource<MetaInsight>(metaReady ? `/integrations/meta/insights?from=${reportingWindow.from}&to=${reportingWindow.to}` : null, 25);
  const tiktokInsights = useStorePagedResource<TikTokInsight>(tiktokReady ? `/integrations/tiktok/insights?from=${reportingWindow.from}&to=${reportingWindow.to}` : null, 25);
  const productSales = useProductSalesSample(view === "products" && connected, products.data?.items ?? null);

  if (!store) return null;

  if (!connected) {
    return (
      <div className="feature-page analytics-page">
        <PageHeader eyebrow="Analytics" title="Connect Shopify to open analytics." description="Stride analytics starts with Shopify commerce truth, then layers paid-demand data from connected ad platforms." />
        <StatePanel title="Shopify is required for commerce analytics." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} />
      </div>
    );
  }

  const meta = summarizeMeta(metaInsights.data?.items ?? []);
  const tiktok = summarizeTikTok(tiktokInsights.data?.items ?? []);

  return (
    <div className="feature-page analytics-page">
      <PageHeader
        eyebrow="Analytics · 30-day operating view"
        title={viewTitle(view)}
        description={viewDescription(view)}
        actions={<button className="secondary-button" type="button" onClick={() => void Promise.all([summary.reload(), products.reload(), orders.reload(), inventory.reload(), metaInsights.reload(), tiktokInsights.reload()])}>Refresh analytics</button>}
      />

      <nav className="analytics-tabs" aria-label="Analytics sections">
        {analyticsTabs.map((tab) => <Link className={tab.view === view ? "active" : ""} href={tab.href} key={tab.view}>{tab.label}</Link>)}
      </nav>

      {summary.loading ? <StatePanel eyebrow="ANALYTICS" title="Building the 30-day operating view…" />
        : summary.error || !summary.data ? <StatePanel tone="error" title="Analytics could not be loaded." description={summary.error ?? "Shopify summary is unavailable."} action={<button className="secondary-button" onClick={() => void summary.reload()}>Retry</button>} />
        : view === "overview" ? <PerformanceView summary={summary.data} orders={orders.data} storeCurrency={store.currencyCode} meta={meta} tiktok={tiktok} metaReady={metaReady} tiktokReady={tiktokReady} />
        : view === "products" ? <ProductAnalyticsView rows={productSales.rows} loading={productSales.loading || products.loading} error={productSales.error ?? products.error} totalProducts={products.data?.total ?? 0} currency={store.currencyCode} />
        : view === "acquisition" ? <AcquisitionView meta={meta} tiktok={tiktok} metaReady={metaReady} tiktokReady={tiktokReady} metaInsights={metaInsights.data?.items ?? []} tiktokInsights={tiktokInsights.data?.items ?? []} loading={metaInsights.loading || tiktokInsights.loading} />
        : <InventoryAnalyticsView summary={summary.data} inventory={inventory.data} />}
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
  if (view === "products") return "Find products driving Shopify sales, units, and order volume, then compare those results with the inventory available to support more demand.";
  if (view === "acquisition") return "Compare provider-reported paid demand without silently blending attribution or currencies. Meta and TikTok remain explicit.";
  if (view === "inventory") return "See stock pressure as an operating signal: what is available, what is committed, what is incoming, and which product-location levels can interrupt growth.";
  return "A commerce analytics workspace built around Stride's model: performance, product outcomes, paid demand, and supply pressure in one readable view.";
}

function PerformanceView({ summary, orders, storeCurrency, meta, tiktok, metaReady, tiktokReady }: {
  summary: ShopifySummary;
  orders: OrdersResponse | null;
  storeCurrency: string;
  meta: ReturnType<typeof summarizeMeta>;
  tiktok: ReturnType<typeof summarizeTikTok>;
  metaReady: boolean;
  tiktokReady: boolean;
}) {
  const sales = Number(summary.commerce.totalSales || 0);
  const refunded = Number(summary.commerce.refundedAmount || 0);
  const aov = summary.commerce.orders ? sales / summary.commerce.orders : 0;
  const refundRate = sales > 0 ? refunded / sales * 100 : 0;
  const series = orderSeries(orders?.items ?? [], 30);
  const sources = sourceBreakdown(orders?.items ?? []);

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Net sales" value={formatMoney(sales, storeCurrency)} detail={`${formatNumber(summary.commerce.orders)} Shopify orders`} />
        <AnalyticsKpi label="Average order value" value={formatMoney(aov, storeCurrency)} detail="Net sales ÷ orders" />
        <AnalyticsKpi label="Refund rate" value={`${refundRate.toFixed(1)}%`} detail={`${formatMoney(refunded, storeCurrency)} refunded`} />
        <AnalyticsKpi label="Stock pressure" value={formatNumber(summary.inventory.lowStockLevels + summary.inventory.outOfStockLevels)} detail={`${summary.inventory.outOfStockLevels} out · ${summary.inventory.lowStockLevels} low`} />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Commerce trend</span><h2>Daily Shopify order value</h2></div><small>Last 30 days · loaded order history</small></div>
          <LineChart values={series.map((item) => item.value)} labels={series.map((item) => item.label)} />
          {orders && orders.total > orders.items.length ? <div className="analytics-note">The trend uses the latest {orders.items.length} of {orders.total} matching orders returned by the current list endpoint. The headline totals above come from Shopify's aggregate summary.</div> : null}
        </section>

        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Order mix</span><h2>Revenue by Shopify source</h2></div><small>Loaded order rows</small></div>
          <BarList items={sources.map((item) => ({ label: item.label, value: item.value, display: formatMoney(item.value, storeCurrency) }))} />
        </section>
      </div>

      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Paid demand</span><h2>Channel performance snapshot</h2></div><Link className="text-action" href="/app/analytics/acquisition">Deep dive →</Link></div>
        <div className="analytics-channel-card"><ChannelSummary name="Meta Ads" ready={metaReady} spend={meta.spend} currency={meta.currency} impressions={meta.impressions} clicks={meta.clicks} roas={meta.roas} /></div>
        <div className="analytics-channel-card"><ChannelSummary name="TikTok Ads" ready={tiktokReady} spend={tiktok.spend} currency={tiktok.currency} impressions={tiktok.impressions} clicks={tiktok.clicks} roas={tiktok.roas} /></div>
      </section>
    </>
  );
}

function ProductAnalyticsView({ rows, loading, error, totalProducts, currency }: { rows: ProductSalesRow[]; loading: boolean; error: string | null; totalProducts: number; currency: string }) {
  if (loading && !rows.length) return <StatePanel eyebrow="PRODUCT ANALYTICS" title="Calculating product performance…" description="Joining Shopify product state with product-level 30-day sales history." />;
  if (error && !rows.length) return <StatePanel tone="error" title="Product analytics could not be loaded." description={error} />;

  const ranked = [...rows].sort((a, b) => Number(b.sales?.summary.netSales ?? 0) - Number(a.sales?.summary.netSales ?? 0));
  const measured = ranked.filter((row) => row.sales !== null);
  const netSales = measured.reduce((sum, row) => sum + Number(row.sales?.summary.netSales ?? 0), 0);
  const units = measured.reduce((sum, row) => sum + Number(row.sales?.summary.currentUnits ?? 0), 0);
  const productOrders = measured.reduce((sum, row) => sum + Number(row.sales?.summary.orderCount ?? 0), 0);
  const supplyWarnings = ranked.filter((row) => row.product.tracksInventory && row.product.availableInventory <= 5).length;

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Measured product sales" value={formatMoney(netSales, currency)} detail={`${measured.length} products sampled`} />
        <AnalyticsKpi label="Net units" value={formatNumber(units)} detail="After Shopify refunds" />
        <AnalyticsKpi label="Product orders" value={formatNumber(productOrders)} detail="Product-level 30-day order counts" />
        <AnalyticsKpi label="Supply warnings" value={formatNumber(supplyWarnings)} detail="Measured products at ≤ 5 available" />
      </section>

      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Product ranking</span><h2>Which products deserve more attention</h2></div><small>{measured.length} of {totalProducts} catalog products measured in this frontend pass</small></div>
        <div className="table-wrap">
          <table className="analytics-table">
            <thead><tr><th>Product</th><th>Net sales</th><th>Units</th><th>Orders</th><th>Available</th><th>Incoming</th><th>Signal</th><th /></tr></thead>
            <tbody>{ranked.map((row) => {
              const sales = row.sales?.summary ?? null;
              const available = row.product.tracksInventory ? row.product.availableInventory : null;
              const netSalesValue = sales ? Number(sales.netSales) : 0;
              const signal = !sales ? "NO SALES DATA" : available != null && available <= 0 ? "STOCKOUT" : available != null && available <= 5 ? "SUPPLY RISK" : netSalesValue > 0 ? "SELLING" : "WATCH";
              return (
                <tr key={row.product.id}>
                  <td><strong>{row.product.title}</strong><small>{row.product.vendor ?? "No vendor"} · {row.product.variantCount} variants</small></td>
                  <td><strong>{sales ? formatMoney(sales.netSales, currency) : "—"}</strong></td>
                  <td>{sales ? formatNumber(sales.currentUnits) : "—"}</td>
                  <td>{sales ? formatNumber(sales.orderCount) : "—"}</td>
                  <td>{available == null ? "Untracked" : formatNumber(available)}</td>
                  <td>{row.product.tracksInventory ? formatNumber(row.product.incomingInventory) : "—"}</td>
                  <td><StatusBadge status={signal} tone={signal === "STOCKOUT" ? "danger" : signal === "SUPPLY RISK" ? "warn" : signal === "SELLING" ? "good" : "neutral"} /></td>
                  <td><Link className="row-action" href={`/app/products/${row.product.id}`}>Inspect ↗</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <div className="analytics-note">This view measures the first 24 products returned by the current catalog endpoint with Shopify's product-level sales endpoint. Full-catalog aggregation should eventually move server-side. Stride does not show product conversion rate until storefront view events exist.</div>
      </section>
    </>
  );
}

function AcquisitionView({ meta, tiktok, metaReady, tiktokReady, metaInsights, tiktokInsights, loading }: {
  meta: ReturnType<typeof summarizeMeta>;
  tiktok: ReturnType<typeof summarizeTikTok>;
  metaReady: boolean;
  tiktokReady: boolean;
  metaInsights: MetaInsight[];
  tiktokInsights: TikTokInsight[];
  loading: boolean;
}) {
  const combinedImpressions = meta.impressions + tiktok.impressions;
  const combinedClicks = meta.clicks + tiktok.clicks;
  const dailyClicks = paidClickSeries(metaInsights, tiktokInsights);

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Connected channels" value={formatNumber(Number(metaReady) + Number(tiktokReady))} detail="Meta Ads + TikTok Ads" />
        <AnalyticsKpi label="Impressions" value={formatNumber(combinedImpressions)} detail="Provider-reported · 30d" />
        <AnalyticsKpi label="Clicks" value={formatNumber(combinedClicks)} detail="Provider-reported · 30d" />
        <AnalyticsKpi label="Attribution" value="Explicit" detail="Currencies and provider models are never silently blended" />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Paid trend</span><h2>Daily paid clicks</h2></div><small>{loading ? "Loading provider reporting…" : "Meta + TikTok delivery"}</small></div>
          <LineChart values={dailyClicks.map((item) => item.value)} labels={dailyClicks.map((item) => item.label)} />
          <div className="analytics-note">Clicks can be shown as a combined delivery trend. Money and ROAS stay provider-specific below so different currencies and attribution models are not blended.</div>
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Channel comparison</span><h2>Provider outcomes</h2></div><Link className="text-action" href="/app/ads">Open advertising →</Link></div>
          <div className="analytics-channel-card"><ChannelSummary name="Meta Ads" ready={metaReady} spend={meta.spend} currency={meta.currency} impressions={meta.impressions} clicks={meta.clicks} roas={meta.roas} /></div>
          <div className="analytics-channel-card"><ChannelSummary name="TikTok Ads" ready={tiktokReady} spend={tiktok.spend} currency={tiktok.currency} impressions={tiktok.impressions} clicks={tiktok.clicks} roas={tiktok.roas} /></div>
        </section>
      </div>
    </>
  );
}

function InventoryAnalyticsView({ summary, inventory }: { summary: ShopifySummary; inventory: InventoryResponse | null }) {
  const levels = inventory?.items ?? [];
  const healthy = levels.filter((row) => !row.inventoryItem.tracked || row.available > 5).length;
  const low = levels.filter((row) => row.inventoryItem.tracked && row.available > 0 && row.available <= 5).length;
  const out = levels.filter((row) => row.inventoryItem.tracked && row.available <= 0).length;
  const stateBars = [
    { label: "Healthy / untracked", value: healthy },
    { label: "Low stock", value: low },
    { label: "Out of stock", value: out },
  ];

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Available" value={formatNumber(summary.inventory.available)} detail={`${formatNumber(summary.inventory.onHand)} on hand`} />
        <AnalyticsKpi label="Committed" value={formatNumber(summary.inventory.committed)} detail={`${formatNumber(summary.inventory.reserved)} reserved`} />
        <AnalyticsKpi label="Incoming" value={formatNumber(summary.inventory.incoming)} detail="Shopify incoming state" />
        <AnalyticsKpi label="Risk levels" value={formatNumber(summary.inventory.lowStockLevels + summary.inventory.outOfStockLevels)} detail={`${summary.inventory.outOfStockLevels} out · ${summary.inventory.lowStockLevels} low`} />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Supply distribution</span><h2>Inventory state mix</h2></div><small>Loaded variant × location rows</small></div>
          <BarList items={stateBars.map((item) => ({ ...item, display: formatNumber(item.value) }))} />
          {inventory && inventory.total > inventory.items.length ? <div className="analytics-note">Distribution bars use the first {inventory.items.length} of {inventory.total} inventory levels. Aggregate stock totals above come from Shopify summary data.</div> : null}
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Inventory composition</span><h2>Current stock states</h2></div></div>
          <div className="analytics-bar-list">
            <InventoryStat label="On hand" value={summary.inventory.onHand} />
            <InventoryStat label="Available" value={summary.inventory.available} />
            <InventoryStat label="Committed" value={summary.inventory.committed} />
            <InventoryStat label="Incoming" value={summary.inventory.incoming} />
            <InventoryStat label="Reserved" value={summary.inventory.reserved} />
          </div>
        </section>
      </div>

      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Supply watchlist</span><h2>Levels most likely to interrupt demand</h2></div><Link className="text-action" href="/app/inventory">Full inventory →</Link></div>
        <div className="table-wrap">
          <table className="analytics-table">
            <thead><tr><th>Product / variant</th><th>Available</th><th>Committed</th><th>Incoming</th><th>Location</th><th>State</th><th /></tr></thead>
            <tbody>{levels.filter((row) => row.inventoryItem.tracked).sort((a, b) => a.available - b.available).slice(0, 20).map((row) => {
              const state = row.available <= 0 ? "OUT" : row.available <= 5 ? "LOW" : "HEALTHY";
              return <tr key={row.id}><td><strong>{row.inventoryItem.variant.product.title}</strong><small>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</small></td><td>{formatNumber(row.available)}</td><td>{formatNumber(row.committed)}</td><td>{formatNumber(row.incoming)}</td><td>{row.location.name}</td><td><StatusBadge status={state} tone={state === "OUT" ? "danger" : state === "LOW" ? "warn" : "good"} /></td><td><Link className="row-action" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Inspect ↗</Link></td></tr>;
            })}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function AnalyticsKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function ChannelSummary({ name, ready, spend, currency, impressions, clicks, roas }: { name: string; ready: boolean; spend: number; currency: string | null; impressions: number; clicks: number; roas: number | null }) {
  return (
    <div>
      <div className="analytics-channel-card-head"><strong>{name}</strong><StatusBadge status={ready ? "LIVE" : "NOT CONNECTED"} tone={ready ? "good" : "neutral"} /></div>
      <div className="analytics-channel-metrics">
        <div><span>Spend</span><strong>{ready ? formatMoney(spend, currency) : "—"}</strong></div>
        <div><span>ROAS</span><strong>{ready && roas != null ? `${roas.toFixed(2)}×` : "—"}</strong></div>
        <div><span>Impressions</span><strong>{ready ? formatNumber(impressions) : "—"}</strong></div>
        <div><span>Clicks</span><strong>{ready ? formatNumber(clicks) : "—"}</strong></div>
      </div>
    </div>
  );
}

function InventoryStat({ label, value }: { label: string; value: number }) {
  return <div className="analytics-bar-row"><div className="analytics-bar-top"><span>{label}</span><strong>{formatNumber(value)}</strong></div></div>;
}

function BarList({ items }: { items: Array<{ label: string; value: number; display: string }> }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return <div className="analytics-bar-list">{items.length ? items.map((item) => <div className="analytics-bar-row" key={item.label}><div className="analytics-bar-top"><span>{item.label}</span><strong>{item.display}</strong></div><div className="analytics-bar-track"><i style={{ width: `${Math.max(2, item.value / max * 100)}%` }} /></div></div>) : <div className="surface-loading">No data in the current window.</div>}</div>;
}

function LineChart({ values, labels }: { values: number[]; labels: string[] }) {
  const safe = values.length ? values : [0];
  const width = 1000;
  const height = 260;
  const pad = 18;
  const max = Math.max(1, ...safe);
  const min = Math.min(0, ...safe);
  const range = Math.max(1, max - min);
  const points = safe.map((value, index) => {
    const x = safe.length === 1 ? width / 2 : pad + index / (safe.length - 1) * (width - pad * 2);
    const y = height - pad - (value - min) / range * (height - pad * 2);
    return { x, y };
  });
  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  const labelStep = Math.max(1, Math.floor(labels.length / 5));
  const visibleLabels = labels.filter((_, index) => index % labelStep === 0 || index === labels.length - 1);

  return <div className="analytics-chart-wrap"><svg className="analytics-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Analytics trend chart"><line className="grid" x1="0" x2={width} y1={height * .25} y2={height * .25} /><line className="grid" x1="0" x2={width} y1={height * .5} y2={height * .5} /><line className="grid" x1="0" x2={width} y1={height * .75} y2={height * .75} /><polygon className="area" points={area} /><polyline className="line" points={line} />{points.length ? <circle className="dot" cx={points[points.length - 1]!.x} cy={points[points.length - 1]!.y} r="4" /> : null}</svg><div className="analytics-chart-labels">{visibleLabels.map((label, index) => <span key={`${label}-${index}`}>{label}</span>)}</div></div>;
}

function orderSeries(items: OrdersResponse["items"], days: number) {
  const now = new Date();
  const rows: Array<{ key: string; label: string; value: number }> = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const key = date.toISOString().slice(0, 10);
    rows.push({ key, label: date.toLocaleDateString(undefined, { month: "short", day: "numeric" }), value: 0 });
  }
  const map = new Map(rows.map((row) => [row.key, row]));
  for (const order of items) {
    const value = Number(order.currentTotalAmount ?? 0);
    const date = new Date(order.processedAt ?? order.shopifyCreatedAt);
    if (!Number.isFinite(value) || Number.isNaN(date.getTime())) continue;
    const row = map.get(date.toISOString().slice(0, 10));
    if (row) row.value += value;
  }
  return rows;
}

function sourceBreakdown(items: OrdersResponse["items"]) {
  const map = new Map<string, number>();
  for (const order of items) {
    const label = order.sourceName?.trim() || "Unknown source";
    map.set(label, (map.get(label) ?? 0) + Number(order.currentTotalAmount ?? 0));
  }
  return Array.from(map.entries()).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8);
}

function paidClickSeries(metaInsights: MetaInsight[], tiktokInsights: TikTokInsight[]) {
  const map = new Map<string, number>();
  for (const row of metaInsights) map.set(row.date, (map.get(row.date) ?? 0) + Number(row.clicks || 0));
  for (const row of tiktokInsights) map.set(row.date, (map.get(row.date) ?? 0) + Number(row.clicks || 0));
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ label: new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }), value }));
}

function useProductSalesSample(enabled: boolean, products: ProductListItem[] | null) {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const sample = useMemo(() => (products ?? []).slice(0, 24), [products]);
  const idsKey = useMemo(() => sample.map((product) => product.id).join(","), [sample]);
  const [rows, setRows] = useState<ProductSalesRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !storeId || !idsKey) {
      setRows([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void Promise.all(sample.map(async (product) => {
      try {
        const sales = await shopifyStoreApi<ProductSales>(storeId, `/products/${product.id}/sales`);
        return { product, sales } satisfies ProductSalesRow;
      } catch {
        return { product, sales: null } satisfies ProductSalesRow;
      }
    })).then((result) => {
      if (!cancelled) {
        setRows(result);
        setLoading(false);
      }
    }).catch((requestError) => {
      if (!cancelled) {
        setRows(sample.map((product) => ({ product, sales: null })));
        setError(requestError instanceof Error ? requestError.message : "Product analytics failed");
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, [enabled, idsKey, sample, storeId]);

  return { rows, loading, error };
}
