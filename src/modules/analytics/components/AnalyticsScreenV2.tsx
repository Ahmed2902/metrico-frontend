"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type {
  CustomerAnalytics,
  InventoryAnalyticsList,
  OverviewAnalytics,
  ProductAnalyticsList,
} from "@/modules/analytics/analytics.types";
import type { TikTokMonitorResponse } from "@/modules/ads/tiktok-monitor.api";
import type { OverviewDashboardResponse } from "@/modules/overview/overview.api";
import { useSession } from "@/modules/session/SessionProvider";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodFromSearchParams,
  applyAnalyticsPeriodToParams,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { SimpleLineChart } from "@/shared/components/analytics/SimpleLineChart";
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
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const range = analyticsRangeQuery(period);
  const needsDashboard = connected && (view === "overview" || view === "acquisition");
  const needsTikTok = connected && (view === "overview" || view === "acquisition");

  const dashboard = useStoreResource<OverviewDashboardResponse>(
    needsDashboard ? `/analytics/dashboard?${range}` : null,
  );
  const products = useStoreResource<ProductLeaderboardAnalytics>(
    connected && view === "products" ? `/analytics/products/leaderboard?${range}&limit=100` : null,
  );
  const customers = useStoreResource<CustomerAnalytics>(
    connected && view === "acquisition" ? `/analytics/customers?${range}` : null,
  );
  const inventory = useStoreResource<InventoryAnalyticsList>(
    connected && view === "inventory" ? `/analytics/inventory?${range}&page=1&limit=100` : null,
  );
  const tiktok = useStoreResource<TikTokMonitorResponse>(
    needsTikTok ? `/analytics/tiktok-monitor?${range}&level=campaigns&page=1&limit=50` : null,
  );

  if (!store) return null;

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    const params = applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  if (!connected) {
    return (
      <div className="feature-page analytics-page">
        <PageHeader
          eyebrow="Analytics"
          title="Connect Shopify to open analytics."
          description="Metrico analytics starts with Shopify commerce truth, then layers paid-demand data and first-party behavior on top."
        />
        <StatePanel
          title="Shopify is required for commerce analytics."
          action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>}
        />
      </div>
    );
  }

  const refresh = () => {
    const requests = view === "overview"
      ? [dashboard.reload(), tiktok.reload()]
      : view === "products"
        ? [products.reload()]
        : view === "acquisition"
          ? [dashboard.reload(), customers.reload(), tiktok.reload()]
          : [inventory.reload()];
    void Promise.all(requests);
  };

  const dashboardState = dashboard.loading && !dashboard.data ? (
    <StatePanel eyebrow="ANALYTICS" title={`Building the ${period.label.toLowerCase()} operating view…`} />
  ) : dashboard.error || !dashboard.data ? (
    <StatePanel
      tone="error"
      title="Analytics could not be loaded."
      description={dashboard.error ?? "The analytical overview is unavailable."}
      action={<button className="secondary-button" onClick={() => void dashboard.reload()}>Retry</button>}
    />
  ) : null;

  return (
    <div className="feature-page analytics-page">
      <PageHeader
        eyebrow={`Analytics · ${period.label}`}
        title={viewTitle(view)}
        description={viewDescription(view)}
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={isLoading(view, dashboard.loading, products.loading, customers.loading, inventory.loading)} onChange={changePeriod} />
            <button className="secondary-button" type="button" onClick={refresh}>Refresh analytics</button>
          </>
        }
      />

      <nav className="analytics-tabs" aria-label="Analytics sections">
        {analyticsTabs.map((tab) => (
          <Link className={tab.view === view ? "active" : ""} href={tabHref(tab.href, period)} key={tab.view}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {view === "overview" ? (
        dashboardState ?? <PerformanceView dashboard={dashboard.data!} tiktok={tiktok.data} />
      ) : view === "products" ? (
        <ProductAnalyticsView data={products.data} loading={products.loading} error={products.error} />
      ) : view === "acquisition" ? (
        dashboardState ?? (
          <AcquisitionView
            dashboard={dashboard.data!}
            customers={customers.data}
            customerLoading={customers.loading}
            customerError={customers.error}
            tiktok={tiktok.data}
          />
        )
      ) : (
        <InventoryAnalyticsView data={inventory.data} loading={inventory.loading} error={inventory.error} />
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
  if (view === "inventory") return "Connect current supply with historical selling velocity and days of cover instead of treating stock as a static count.";
  return "Shopify commerce truth, contribution after ads, paid-media pressure, and period-over-period movement in one analytical view.";
}

function PerformanceView({ dashboard, tiktok }: {
  dashboard: OverviewDashboardResponse;
  tiktok: TikTokMonitorResponse | null;
}) {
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
        <AnalyticsKpi label="Shopify order value" value={formatMoney(current.netOrderValue, overview.currency)} detail={changeDetail(overview.commerce.change.netOrderValue, "vs previous period")} />
        <AnalyticsKpi label="Contribution after ads" value={profitability.contributionAfterAds == null ? "—" : formatMoney(profitability.contributionAfterAds, overview.currency)} detail={profitability.contributionAfterAds == null ? `COGS coverage ${(profitability.costCoverage * 100).toFixed(0)}%` : changeDetail(overview.profitability.change.contributionAfterAds, "vs previous period")} />
        <AnalyticsKpi label="Blended MER" value={overview.blended.current.mer == null ? "—" : `${overview.blended.current.mer.toFixed(2)}×`} detail={changeDetail(overview.blended.change.mer, "Shopify value ÷ same-currency Meta spend")} />
        <AnalyticsKpi label="Refund pressure" value={`${refundRate.toFixed(1)}%`} detail={`${formatMoney(current.refunds, overview.currency)} across ${formatNumber(current.orders)} orders`} />
      </section>

      <div className="analytics-grid">
        <AnalyticsTrendPanel
          eyebrow="Commerce trend"
          title="Daily Shopify order value"
          note="Server-computed · merchant-local day"
          values={performance?.points.map((point) => point.commerce.netOrderValue) ?? []}
          labels={performance?.points.map((point) => point.date) ?? []}
          seriesLabel="Net order value"
          tone="commerce"
          yLabel={overview.currency}
          empty="Daily performance series is temporarily unavailable."
        />
        <AnalyticsTrendPanel
          eyebrow="Paid pressure"
          title="Daily Meta spend"
          note="Store currency only"
          values={performance?.points.map((point) => point.advertising.spend) ?? []}
          labels={performance?.points.map((point) => point.date) ?? []}
          seriesLabel="Meta spend"
          tone="paid"
          yLabel={overview.currency}
          empty="Daily advertising series is temporarily unavailable."
        />
      </div>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Customer mix</span><h2>Who generated the orders</h2></div><small>All qualifying Shopify orders</small></div>
          <BarList items={orderMix.map((item) => ({ ...item, display: formatNumber(item.value) }))} />
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Paid demand</span><h2>Provider snapshots</h2></div><Link className="text-action" href="/app/analytics/acquisition">Deep dive →</Link></div>
          <MetaChannelSummary overview={overview} meta={meta} />
          <TikTokChannelSummary monitor={tiktok} />
        </section>
      </div>

      <div className="analytics-note">Revenue and customer outcomes come from Shopify. Meta and TikTok outcomes remain provider-reported. Metrico does not silently treat provider attribution as Shopify purchase truth.</div>
    </>
  );
}

function ProductAnalyticsView({ data, loading, error }: {
  data: ProductLeaderboardAnalytics | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading && !data) return <StatePanel eyebrow="PRODUCT ANALYTICS" title="Calculating store-wide product economics…" description="The backend is aggregating product order cohorts across the selected analytical window before ranking the top products." />;
  if (error || !data) return <StatePanel tone="error" title="Product analytics could not be loaded." description={error ?? "Product analytics is unavailable."} />;

  const ranked = data.items;
  const totals = data.totals.current;
  const supplyWarnings = ranked.filter((row) => row.product.tracksInventory && Number(row.product.totalInventory ?? 0) <= 5).length;

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Store-wide product revenue" value={formatMoney(totals.netProductRevenue, data.currency)} detail={changeDetail(data.totals.change.netProductRevenue, "vs previous period")} />
        <AnalyticsKpi label="Store-wide net units" value={formatNumber(totals.netUnits)} detail={changeDetail(data.totals.change.netUnits, "after linked refunds")} />
        <AnalyticsKpi label="Product order touches" value={formatNumber(totals.orderCount)} detail="Summed across store-wide product aggregates" />
        <AnalyticsKpi label="Top-ranked supply warnings" value={formatNumber(supplyWarnings)} detail={`Within ${ranked.length} displayed products`} />
      </section>

      <section className="analytics-panel">
        <div className="analytics-panel-head">
          <div><span>Product economics</span><h2>Store-wide products ranked by net product revenue</h2></div>
          <small>{ranked.length} shown · {data.ranking.windowActiveProducts} with window activity · {data.ranking.catalogProducts} catalog products</small>
        </div>
        <div className="table-wrap">
          <table className="analytics-table">
            <thead><tr><th>Rank</th><th>Product</th><th>Net revenue</th><th>Change</th><th>Net units</th><th>Orders</th><th>Contribution</th><th>Inventory</th><th>Signal</th><th /></tr></thead>
            <tbody>{ranked.map((row) => {
              const available = row.product.tracksInventory ? Number(row.product.totalInventory ?? 0) : null;
              const signal = available != null && available <= 0 ? "STOCKOUT" : available != null && available <= 5 ? "SUPPLY RISK" : row.current.netProductRevenue > 0 ? "SELLING" : "WATCH";
              return (
                <tr key={row.product.id}>
                  <td><strong>#{row.rank}</strong></td>
                  <td><strong><ProductIdentity productId={row.product.id} title={row.product.title} /></strong><small>{row.product.vendor ?? "No vendor"} · {row.product.productType ?? "No type"}</small></td>
                  <td><strong>{formatMoney(row.current.netProductRevenue, data.currency)}</strong></td>
                  <td>{formatChange(row.change.netProductRevenue)}</td>
                  <td>{formatNumber(row.current.netUnits)}</td>
                  <td>{formatNumber(row.current.orderCount)}</td>
                  <td>{row.current.contributionBeforeAds == null ? "—" : formatMoney(row.current.contributionBeforeAds, data.currency)}</td>
                  <td>{available == null ? "Untracked" : formatNumber(available)}</td>
                  <td><StatusBadge status={signal} tone={signal === "STOCKOUT" ? "danger" : signal === "SUPPLY RISK" ? "warn" : signal === "SELLING" ? "good" : "neutral"} /></td>
                  <td><Link className="row-action" href={`/app/products/${row.product.id}`}>Inspect ↗</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        {data.ranking.windowActiveProducts > ranked.length ? <div className="analytics-note">Showing the top {ranked.length} products by current net product revenue. KPI totals remain store-wide across products active in either analytical window.</div> : null}
      </section>
    </>
  );
}

function AcquisitionView({ dashboard, customers, customerLoading, customerError, tiktok }: {
  dashboard: OverviewDashboardResponse;
  customers: CustomerAnalytics | null;
  customerLoading: boolean;
  customerError: string | null;
  tiktok: TikTokMonitorResponse | null;
}) {
  const overview = dashboard.overview;
  const meta = metaForStoreCurrency(overview);
  const performance = dashboard.sections.performance.available ? dashboard.sections.performance.data : null;
  const metaReady = overview.availability.meta.connected && overview.availability.meta.selectedAdAccounts > 0;

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Meta spend" value={metaReady && meta ? formatMoney(meta.current.spend, meta.currency) : "—"} detail={meta ? changeDetail(meta.change.spend, "vs previous period") : "No store-currency Meta reporting"} />
        <AnalyticsKpi label="Meta ROAS" value={metaReady && meta?.current.providerRoas != null ? `${meta.current.providerRoas.toFixed(2)}×` : "—"} detail="Provider-reported attribution" />
        <AnalyticsKpi label="Meta CPA" value={metaReady && meta?.current.cpa != null ? formatMoney(meta.current.cpa, meta.currency) : "—"} detail="Provider purchases only" />
        <AnalyticsKpi label="Meta CTR" value={metaReady && meta?.current.ctr != null ? `${(meta.current.ctr * 100).toFixed(2)}%` : "—"} detail="Clicks ÷ impressions" />
      </section>

      <div className="analytics-grid">
        <AnalyticsTrendPanel
          eyebrow="Paid trend"
          title="Daily Meta clicks"
          note="Provider reporting · store currency scope"
          values={performance?.points.map((point) => point.advertising.clicks) ?? []}
          labels={performance?.points.map((point) => point.date) ?? []}
          seriesLabel="Meta clicks"
          tone="paid"
          empty="Daily advertising series is temporarily unavailable."
        />
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Customer acquisition</span><h2>New vs returning Shopify orders</h2></div><small>{customers ? `${(customers.coverage.current * 100).toFixed(0)}% classified` : "Classification coverage"}</small></div>
          {customerLoading && !customers ? <div className="surface-loading">Loading customer classification…</div>
            : customerError || !customers ? <div className="analytics-note">Customer mix is unavailable: {customerError ?? "unknown error"}</div>
            : <BarList items={[
                { label: "New", value: customers.segments.new.current.orders, display: formatNumber(customers.segments.new.current.orders) },
                { label: "Returning", value: customers.segments.returning.current.orders, display: formatNumber(customers.segments.returning.current.orders) },
                { label: "Unknown", value: customers.segments.unknown.current.orders, display: formatNumber(customers.segments.unknown.current.orders) },
              ]} />}
        </section>
      </div>

      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Channel comparison</span><h2>Provider outcomes stay separate</h2></div><Link className="text-action" href="/app/ads">Open advertising →</Link></div>
        <MetaChannelSummary overview={overview} meta={meta} />
        <TikTokChannelSummary monitor={tiktok} />
        <div className="analytics-note">Metrico does not add Meta and TikTok spend, ROAS, or conversions together when currencies or attribution models may differ.</div>
      </section>
    </>
  );
}

function InventoryAnalyticsView({ data, loading, error }: {
  data: InventoryAnalyticsList | null;
  loading: boolean;
  error: string | null;
}) {
  if (loading && !data) return <StatePanel eyebrow="INVENTORY ANALYTICS" title="Calculating inventory velocity…" description="Joining current Shopify stock with sales velocity from the selected analytical window." />;
  if (error || !data) return <StatePanel tone="error" title="Inventory analytics could not be loaded." description={error ?? "Inventory analytics is unavailable."} />;

  const tracked = data.items.filter((row) => row.tracked);
  const stockouts = tracked.filter((row) => row.available <= 0).length;
  const criticalCover = tracked.filter((row) => row.available > 0 && row.daysCover != null && row.daysCover <= 7).length;
  const lowCover = tracked.filter((row) => row.available > 0 && row.daysCover != null && row.daysCover > 7 && row.daysCover <= 14).length;
  const velocity = tracked.reduce((sum, row) => sum + row.unitsPerDay, 0);
  const watchlist = [...tracked].sort((a, b) => inventoryRiskScore(a) - inventoryRiskScore(b)).slice(0, 30);

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Tracked levels" value={formatNumber(tracked.length)} detail={`${data.items.length} analytical rows loaded`} />
        <AnalyticsKpi label="Stockouts" value={formatNumber(stockouts)} detail="Available inventory ≤ 0" />
        <AnalyticsKpi label="≤ 7 days cover" value={formatNumber(criticalCover)} detail="Historical velocity implies immediate pressure" />
        <AnalyticsKpi label="Loaded velocity" value={`${formatNumber(velocity)} / day`} detail="Net units sold per day across loaded tracked rows" />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Supply pressure</span><h2>Days-of-cover distribution</h2></div><small>Historical velocity, not a forecast</small></div>
          <BarList items={[
            { label: "Stockout", value: stockouts, display: formatNumber(stockouts) },
            { label: "≤ 7 days", value: criticalCover, display: formatNumber(criticalCover) },
            { label: "8–14 days", value: lowCover, display: formatNumber(lowCover) },
            { label: "> 14 days / no depletion rate", value: Math.max(0, tracked.length - stockouts - criticalCover - lowCover), display: formatNumber(Math.max(0, tracked.length - stockouts - criticalCover - lowCover)) },
          ]} />
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Method</span><h2>What Metrico understands</h2></div></div>
          <div className="analytics-bar-list">
            <InventoryStat label="Current available stock" value="Shopify current state" />
            <InventoryStat label="Committed + incoming" value="Shopify supply state" />
            <InventoryStat label="Selling velocity" value="Historical net units / day" />
            <InventoryStat label="Days cover" value="Available ÷ historical velocity" />
          </div>
        </section>
      </div>

      <section className="analytics-panel">
        <div className="analytics-panel-head"><div><span>Supply watchlist</span><h2>Levels most likely to interrupt demand</h2></div><small>{data.items.length} loaded · {data.pagination.total} total levels</small></div>
        <div className="table-wrap">
          <table className="analytics-table">
            <thead><tr><th>Product / variant</th><th>Available</th><th>Committed</th><th>Incoming</th><th>Units / day</th><th>Days cover</th><th>State</th><th /></tr></thead>
            <tbody>{watchlist.map((row) => {
              const state = inventoryState(row);
              return (
                <tr key={row.inventoryItemId}>
                  <td><strong><ProductIdentity productId={row.product.id} title={row.product.title} /></strong><small>{row.variant.displayName ?? row.variant.title} · {row.variant.sku ?? "No SKU"}</small></td>
                  <td>{formatNumber(row.available)}</td>
                  <td>{formatNumber(row.committed)}</td>
                  <td>{formatNumber(row.incoming)}</td>
                  <td>{row.unitsPerDay.toFixed(2)}</td>
                  <td>{row.daysCover == null ? "—" : row.daysCover.toFixed(1)}</td>
                  <td><StatusBadge status={state.label} tone={state.tone} /></td>
                  <td><Link className="row-action" href={`/app/products/${row.product.id}`}>Inspect ↗</Link></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        {data.pagination.total > data.items.length ? <div className="analytics-note">The watchlist is ranked within the loaded analytical page. Inventory intelligence uses historical velocity and current supply; it is not a demand forecast.</div> : null}
      </section>
    </>
  );
}

function AnalyticsTrendPanel({
  eyebrow,
  title,
  note,
  values,
  labels,
  seriesLabel,
  tone,
  yLabel,
  empty,
}: {
  eyebrow: string;
  title: string;
  note: string;
  values: number[];
  labels: string[];
  seriesLabel: string;
  tone: "commerce" | "paid" | "info";
  yLabel?: string;
  empty: string;
}) {
  return (
    <section className="analytics-panel">
      <div className="analytics-panel-head"><div><span>{eyebrow}</span><h2>{title}</h2></div><small>{note}</small></div>
      {values.length && labels.length ? (
        <div className="analytics-chart-wrap">
          <SimpleLineChart
            height={270}
            labels={labels}
            series={[{ key: "primary", label: seriesLabel, values, tone }]}
            yLabel={yLabel}
          />
        </div>
      ) : <div className="surface-loading">{empty}</div>}
    </section>
  );
}

function MetaChannelSummary({ overview, meta }: {
  overview: OverviewAnalytics;
  meta: OverviewAnalytics["advertising"][number] | null;
}) {
  const ready = overview.availability.meta.connected && overview.availability.meta.selectedAdAccounts > 0;
  return (
    <div className="analytics-channel-card">
      <div className="analytics-channel-card-head"><strong>Meta Ads</strong><StatusBadge status={ready ? "LIVE" : "NOT CONNECTED"} tone={ready ? "good" : "neutral"} /></div>
      <div className="analytics-channel-metrics">
        <div><span>Spend</span><strong>{ready && meta ? formatMoney(meta.current.spend, meta.currency) : "—"}</strong></div>
        <div><span>ROAS</span><strong>{ready && meta?.current.providerRoas != null ? `${meta.current.providerRoas.toFixed(2)}×` : "—"}</strong></div>
        <div><span>Impressions</span><strong>{ready && meta ? formatNumber(meta.current.impressions) : "—"}</strong></div>
        <div><span>Clicks</span><strong>{ready && meta ? formatNumber(meta.current.clicks) : "—"}</strong></div>
      </div>
    </div>
  );
}

function TikTokChannelSummary({ monitor }: { monitor: TikTokMonitorResponse | null }) {
  const ready = Boolean(monitor?.connection.configured && monitor.connection.status === "ACTIVE" && monitor.connection.selectedAdvertisers > 0);
  const currencies = monitor?.summary.currencies ?? [];
  return (
    <div className="analytics-channel-card">
      <div className="analytics-channel-card-head"><strong>TikTok Ads</strong><StatusBadge status={ready ? "LIVE" : "NOT CONNECTED"} tone={ready ? "good" : "neutral"} /></div>
      {!ready ? (
        <div className="analytics-note">Connect and select a TikTok advertiser to add provider reporting here.</div>
      ) : currencies.length === 0 ? (
        <div className="analytics-note">TikTok is connected, but no reporting rows are available in the selected window.</div>
      ) : currencies.map((metric) => (
        <div className="analytics-channel-metrics" key={metric.currency ?? "unknown"}>
          <div><span>Spend · {metric.currency ?? "currency n/a"}</span><strong>{formatMoney(metric.spend, metric.currency)}</strong></div>
          <div><span>ROAS</span><strong>{metric.roas == null ? "—" : `${metric.roas.toFixed(2)}×`}</strong></div>
          <div><span>Impressions</span><strong>{formatNumber(metric.impressions)}</strong></div>
          <div><span>Clicks</span><strong>{formatNumber(metric.clicks)}</strong></div>
        </div>
      ))}
    </div>
  );
}

function AnalyticsKpi({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="analytics-kpi"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function InventoryStat({ label, value }: { label: string; value: string }) {
  return <div className="analytics-bar-row"><div className="analytics-bar-top"><span>{label}</span><strong>{value}</strong></div></div>;
}

function BarList({ items }: { items: Array<{ label: string; value: number; display: string }> }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="analytics-bar-list">
      {items.length ? items.map((item) => (
        <div className="analytics-bar-row" key={item.label}>
          <div className="analytics-bar-top"><span>{item.label}</span><strong>{item.display}</strong></div>
          <div className="analytics-bar-track"><i style={{ width: `${Math.max(2, item.value / max * 100)}%` }} /></div>
        </div>
      )) : <div className="surface-loading">No data in the current window.</div>}
    </div>
  );
}

function analyticsRangeQuery(period: AnalyticsPeriodSelection) {
  const params = new URLSearchParams();
  if (period.range.from && period.range.to) {
    params.set("from", period.range.from);
    params.set("to", period.range.to);
    if (period.range.days != null) params.set("days", String(period.range.days));
  } else {
    params.set("days", String(period.range.days ?? 30));
  }
  return params.toString();
}

function tabHref(path: string, period: AnalyticsPeriodSelection) {
  const params = applyAnalyticsPeriodToParams(new URLSearchParams(), period).toString();
  return params ? `${path}?${params}` : path;
}

function isLoading(view: AnalyticsView, dashboard: boolean, products: boolean, customers: boolean, inventory: boolean) {
  if (view === "overview") return dashboard;
  if (view === "products") return products;
  if (view === "acquisition") return dashboard || customers;
  return inventory;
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

function inventoryRiskScore(row: InventoryAnalyticsList["items"][number]) {
  if (row.available <= 0) return -100000;
  if (row.daysCover != null) return row.daysCover;
  return 100000 + row.available;
}

function inventoryState(row: InventoryAnalyticsList["items"][number]): { label: string; tone: "danger" | "warn" | "good" | "neutral" } {
  if (!row.tracked) return { label: "UNTRACKED", tone: "neutral" };
  if (row.available <= 0) return { label: "STOCKOUT", tone: "danger" };
  if (row.daysCover != null && row.daysCover <= 7) return { label: "≤ 7 DAYS", tone: "danger" };
  if (row.daysCover != null && row.daysCover <= 14) return { label: "LOW COVER", tone: "warn" };
  return { label: "HEALTHY", tone: "good" };
}
