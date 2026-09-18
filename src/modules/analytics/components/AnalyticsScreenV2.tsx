"use client";

import Link from "next/link";
import type {
  CustomerAnalytics,
  InventoryAnalyticsList,
  OverviewAnalytics,
  ProductAnalyticsList,
} from "@/modules/analytics/analytics.types";
import type { TikTokMonitorResponse } from "@/modules/ads/tiktok-monitor.api";
import type { OverviewDashboardResponse } from "@/modules/overview/overview.api";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { useStoreResource } from "@/shared/hooks/useStoreResource";

type AnalyticsView = "overview" | "products" | "acquisition" | "inventory";

const analyticsTabs: Array<{ view: AnalyticsView; href: string; label: string }> = [
  { view: "overview", href: "/app/analytics", label: "Performance" },
  { view: "products", href: "/app/analytics/products", label: "Products" },
  { view: "acquisition", href: "/app/analytics/acquisition", label: "Acquisition" },
  { view: "inventory", href: "/app/analytics/inventory", label: "Inventory" },
];

export function AnalyticsScreen({ view }: { view: AnalyticsView }) {
  const { store } = useSession();
  const storeId = store?.id ?? null;

  const dashboard = useStoreResource<OverviewDashboardResponse>({
    storeId,
    key: "analytics-dashboard",
    path: (id) => `/v1/stores/${id}/analytics/dashboard?days=30`,
  });
  const overview = useStoreResource<OverviewAnalytics>({
    storeId,
    key: "analytics-overview",
    path: (id) => `/v1/stores/${id}/analytics/overview?days=30`,
    enabled: view === "overview",
  });
  const products = useStoreResource<ProductAnalyticsList>({
    storeId,
    key: "analytics-products",
    path: (id) => `/v1/stores/${id}/analytics/products?days=30&page=1&limit=100`,
    enabled: view === "products",
  });
  const customers = useStoreResource<CustomerAnalytics>({
    storeId,
    key: "analytics-customers",
    path: (id) => `/v1/stores/${id}/analytics/customers?days=30`,
    enabled: view === "acquisition",
  });
  const inventory = useStoreResource<InventoryAnalyticsList>({
    storeId,
    key: "analytics-inventory",
    path: (id) => `/v1/stores/${id}/analytics/inventory?days=30&page=1&limit=100`,
    enabled: view === "inventory",
  });
  const tiktok = useStoreResource<TikTokMonitorResponse>({
    storeId,
    key: "analytics-tiktok",
    path: (id) => `/v1/stores/${id}/analytics/tiktok-monitor?days=30&level=campaigns&page=1&limit=50`,
    enabled: view === "acquisition",
  });

  if (!store) return null;

  const current = dashboard.data?.current;
  const comparison = dashboard.data?.comparison;
  const currency = dashboard.data?.currency ?? store.currencyCode;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Analytics"
        title="Performance analytics"
        description="Read Shopify truth, provider delivery, customer mix and inventory velocity without collapsing unlike evidence into one metric."
        actions={
          <button
            className="secondary-button"
            type="button"
            disabled={dashboard.loading}
            onClick={() => void dashboard.reload()}
          >
            Refresh
          </button>
        }
      />

      <nav className="feature-subnav" aria-label="Analytics views">
        {analyticsTabs.map((tab) => (
          <Link key={tab.view} href={tab.href} className={tab.view === view ? "is-active" : undefined}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {dashboard.loading && !dashboard.data ? (
        <StatePanel title="Loading analytics…" />
      ) : dashboard.error ? (
        <StatePanel
          tone="error"
          title="Analytics could not be loaded."
          description={dashboard.error}
          action={<button className="secondary-button" type="button" onClick={() => void dashboard.reload()}>Retry</button>}
        />
      ) : dashboard.data ? (
        <>
          <section className="metric-grid analytics-summary-grid">
            <article className="metric-card"><span>Net order value</span><strong>{formatMoney(current?.netOrderValue ?? 0, currency)}</strong><small>Previous {formatMoney(comparison?.netOrderValue ?? 0, currency)}</small></article>
            <article className="metric-card"><span>Contribution after ads</span><strong>{current?.contributionAfterAds === null || current?.contributionAfterAds === undefined ? "—" : formatMoney(current.contributionAfterAds, currency)}</strong><small>Uses available product-cost evidence</small></article>
            <article className="metric-card"><span>Blended MER</span><strong>{current?.blendedMer === null || current?.blendedMer === undefined ? "—" : `${current.blendedMer.toFixed(2)}×`}</strong><small>Shopify net order value ÷ same-currency Meta spend</small></article>
            <article className="metric-card"><span>Refund pressure</span><strong>{current?.refundRate === null || current?.refundRate === undefined ? "—" : `${(current.refundRate * 100).toFixed(1)}%`}</strong><small>{formatMoney(current?.refundAmount ?? 0, currency)} refunded</small></article>
          </section>

          {view === "overview" ? <PerformanceView dashboard={dashboard.data} overview={overview.data} loading={overview.loading} error={overview.error} reload={overview.reload} /> : null}
          {view === "products" ? <ProductsView data={products.data} loading={products.loading} error={products.error} reload={products.reload} /> : null}
          {view === "acquisition" ? <AcquisitionView customers={customers.data} tiktok={tiktok.data} loading={customers.loading || tiktok.loading} error={customers.error ?? tiktok.error} reload={() => { void customers.reload(); void tiktok.reload(); }} /> : null}
          {view === "inventory" ? <InventoryView data={inventory.data} loading={inventory.loading} error={inventory.error} reload={inventory.reload} /> : null}
        </>
      ) : null}
    </div>
  );
}

function PerformanceView({ dashboard, overview, loading, error, reload }: { dashboard: OverviewDashboardResponse; overview: OverviewAnalytics | null; loading: boolean; error: string | null; reload: () => Promise<void> }) {
  if (loading && !overview) return <StatePanel title="Loading performance detail…" />;
  if (error) return <StatePanel tone="error" title="Performance detail could not be loaded." description={error} action={<button className="secondary-button" type="button" onClick={() => void reload()}>Retry</button>} />;
  if (!overview) return null;

  return (
    <>
      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Shopify truth</span><h2>Daily Shopify order value</h2></div><StatusBadge tone="success">Server read model</StatusBadge></div>
        <div className="analytics-bars" aria-label="Daily Shopify order value">
          {overview.dailyShopify.map((point) => <div key={point.date} className="analytics-bar-item"><span style={{ height: `${Math.max(4, point.share * 100)}%` }} /><small>{point.date.slice(5)}</small></div>)}
        </div>
      </section>
      <section className="v1-data-surface">
        <div className="v1-data-toolbar"><div><span>Meta provider evidence</span><h2>Daily Meta spend</h2></div><StatusBadge tone="neutral">Kept separate</StatusBadge></div>
        <div className="analytics-bars" aria-label="Daily Meta spend">
          {overview.dailyMeta.map((point) => <div key={`${point.currency}-${point.date}`} className="analytics-bar-item"><span style={{ height: `${Math.max(4, point.share * 100)}%` }} /><small>{point.date.slice(5)}</small></div>)}
        </div>
      </section>
      <section className="analytics-context-grid">
        <article className="v1-data-surface"><span className="section-kicker">Customer mix</span><h2>New vs returning</h2><strong>{formatNumber(overview.customerMix.current.newCustomers)} new · {formatNumber(overview.customerMix.current.returningCustomers)} returning</strong><small>{overview.customerMix.current.returningShare === null ? "No classified customers" : `${(overview.customerMix.current.returningShare * 100).toFixed(1)}% returning-order share`}</small></article>
        <article className="v1-data-surface"><span className="section-kicker">Provider context</span><h2>Meta delivery</h2><strong>{formatMoney(dashboard.current.metaSpend ?? 0, dashboard.currency)}</strong><small>{formatNumber(dashboard.current.metaClicks ?? 0)} clicks · {formatNumber(dashboard.current.metaImpressions ?? 0)} impressions</small></article>
      </section>
    </>
  );
}

function ProductsView({ data, loading, error, reload }: { data: ProductAnalyticsList | null; loading: boolean; error: string | null; reload: () => Promise<void> }) {
  if (loading && !data) return <StatePanel title="Loading product analytics…" />;
  if (error) return <StatePanel tone="error" title="Product analytics could not be loaded." description={error} action={<button className="secondary-button" type="button" onClick={() => void reload()}>Retry</button>} />;
  if (!data) return null;
  return <section className="v1-data-surface"><div className="v1-data-toolbar"><div><span>Page-scoped ranking</span><h2>Product economics</h2></div><small>Ranking covers the current API page only.</small></div><div className="table-wrap"><table><thead><tr><th>Product</th><th>Net revenue</th><th>Units</th><th>Orders</th><th>Contribution</th></tr></thead><tbody>{data.items.map((row) => <tr key={row.productId}><td><strong>{row.title}</strong></td><td>{formatMoney(row.netRevenue, data.currency)}</td><td>{formatNumber(row.netUnits)}</td><td>{formatNumber(row.orders)}</td><td>{row.contributionAfterAds === null ? "—" : formatMoney(row.contributionAfterAds, data.currency)}</td></tr>)}</tbody></table></div></section>;
}

function AcquisitionView({ customers, tiktok, loading, error, reload }: { customers: CustomerAnalytics | null; tiktok: TikTokMonitorResponse | null; loading: boolean; error: string | null; reload: () => void }) {
  if (loading && !customers && !tiktok) return <StatePanel title="Loading acquisition analytics…" />;
  if (error) return <StatePanel tone="error" title="Acquisition analytics could not be loaded." description={error} action={<button className="secondary-button" type="button" onClick={reload}>Retry</button>} />;
  return <section className="analytics-context-grid"><article className="v1-data-surface"><span className="section-kicker">Shopify customers</span><h2>Customer classification</h2><strong>{formatNumber(customers?.current.newCustomers ?? 0)} new · {formatNumber(customers?.current.returningCustomers ?? 0)} returning</strong><small>{customers?.current.returningShare === null || customers?.current.returningShare === undefined ? "No returning-share signal" : `${(customers.current.returningShare * 100).toFixed(1)}% returning-order share`}</small></article><article className="v1-data-surface"><span className="section-kicker">TikTok provider snapshot</span><h2>{tiktok?.connected ? "Connected" : "Not connected"}</h2><strong>{tiktok?.summary ? formatMoney(tiktok.summary.spend, tiktok.summary.currency) : "—"}</strong><small>TikTok currency/provider attribution remains separate from Shopify and Meta truth.</small></article></section>;
}

function InventoryView({ data, loading, error, reload }: { data: InventoryAnalyticsList | null; loading: boolean; error: string | null; reload: () => Promise<void> }) {
  if (loading && !data) return <StatePanel title="Loading inventory analytics…" />;
  if (error) return <StatePanel tone="error" title="Inventory analytics could not be loaded." description={error} action={<button className="secondary-button" type="button" onClick={() => void reload()}>Retry</button>} />;
  if (!data) return null;
  return <section className="v1-data-surface"><div className="v1-data-toolbar"><div><span>Historical velocity</span><h2>Inventory runway</h2></div><small>Days cover is current stock ÷ observed recent depletion. It is not a forecast.</small></div><div className="table-wrap"><table><thead><tr><th>Product</th><th>Available</th><th>Units/day</th><th>Days cover</th><th>Tracked</th></tr></thead><tbody>{data.items.map((row) => <tr key={row.productId}><td><strong>{row.title}</strong></td><td>{formatNumber(row.available)}</td><td>{row.unitsPerDay === null ? "—" : row.unitsPerDay.toFixed(2)}</td><td>{row.daysCover === null ? "—" : row.daysCover.toFixed(1)}</td><td>{row.tracked ? "Yes" : "No"}</td></tr>)}</tbody></table></div></section>;
}
