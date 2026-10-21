"use client";

import { ProductIdentity } from "@/shared/components/ui/ProductIdentity";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AdvertisingProviderScope, advertisingProviderFromQuery } from "@/modules/ads/components/AdvertisingProviderScope";
import { PaidMediaTrend } from "@/modules/ads/components/PaidMediaTrend";
import {
  getUnifiedAdvertisingOverview,
  unifiedRangeKey,
} from "@/modules/analytics/analytics.api";
import type {
  CustomerAnalytics,
  InventoryAnalyticsList,
  ProductAnalyticsList,
} from "@/modules/analytics/analytics.types";
import type {
  UnifiedEvidenceRow,
  UnifiedOverview,
  UnifiedProvider,
} from "@/modules/analytics/unified-analytics.types";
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
import { useApiResource } from "@/shared/hooks/useApiResource";
import { useStoreResource } from "@/shared/hooks/useStoreResource";
import { formatMoney, formatNumber, titleCase } from "@/shared/lib/format";

type AnalyticsView = "overview" | "products" | "acquisition" | "inventory";
type ProductAnalyticsRow = ProductAnalyticsList["items"][number];
type ProviderRow = UnifiedEvidenceRow & { provider: UnifiedProvider; currency: string | null; accountIds: string[] };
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
  const provider = advertisingProviderFromQuery(searchParams.get("provider"));
  const accountId = searchParams.get("accountId") ?? undefined;
  const currency = searchParams.get("currency")?.trim().toUpperCase() || undefined;
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodFromSearchParams(searchParams, timeZone));
  const range = analyticsRangeQuery(period);
  const paidView = view === "overview" || view === "acquisition";
  const needsDashboard = connected && paidView;
  const unifiedRequest = { ...period.range, provider, accountId, currency };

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
  const unified = useApiResource<UnifiedOverview>(
    connected && paidView && store
      ? `analytics-unified:${store.id}:${unifiedRangeKey(unifiedRequest)}`
      : null,
    ({ fresh }) => getUnifiedAdvertisingOverview(store!.id, unifiedRequest, { fresh }),
  );
  const scopeCatalog = useApiResource<UnifiedOverview>(
    connected && paidView && store
      ? `analytics-paid-scope:${store.id}:${provider}:${period.range.from ?? "auto"}:${period.range.to ?? "auto"}:${period.range.days ?? 30}`
      : null,
    () => getUnifiedAdvertisingOverview(store!.id, { ...period.range, provider }),
  );

  if (!store) return null;

  function replaceParams(params: URLSearchParams) {
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function changePeriod(next: AnalyticsPeriodSelection) {
    setPeriod(next);
    replaceParams(applyAnalyticsPeriodToParams(new URLSearchParams(searchParams.toString()), next));
  }

  function setScope(name: "accountId" | "currency", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(name, value);
    else params.delete(name);
    if (name === "accountId") {
      const account = scopeCatalog.data?.accounts.find((item) => item.id === value);
      if (account?.currency) params.set("currency", account.currency);
    }
    replaceParams(params);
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
      ? [dashboard.reload(), unified.reload(), scopeCatalog.reload()]
      : view === "products"
        ? [products.reload()]
        : view === "acquisition"
          ? [dashboard.reload(), customers.reload(), unified.reload(), scopeCatalog.reload()]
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

  const scopeRows = scopeCatalog.data?.providerEvidence ?? unified.data?.providerEvidence ?? [];
  const currencies = uniqueStrings(scopeRows.map((row) => row.currency));
  const accounts = scopeCatalog.data?.accounts ?? unified.data?.accounts ?? [];
  const busy = isLoading(view, dashboard.loading, products.loading, customers.loading, inventory.loading) || (paidView && unified.loading);

  return (
    <div className="feature-page analytics-page">
      <PageHeader
        eyebrow={`Analytics · ${period.label}`}
        title={viewTitle(view)}
        description={viewDescription(view)}
        actions={
          <>
            <AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={busy} onChange={changePeriod} />
            <button className="secondary-button" type="button" disabled={busy} onClick={refresh}>{busy ? "Refreshing…" : "Refresh analytics"}</button>
          </>
        }
      />

      <nav className="analytics-tabs" aria-label="Analytics sections">
        {analyticsTabs.map((tab) => (
          <Link className={tab.view === view ? "active" : ""} href={tabHref(tab.href, period, searchParams)} key={tab.view}>
            {tab.label}
          </Link>
        ))}
      </nav>

      {paidView ? (
        <>
          <AdvertisingProviderScope provider={provider} />
          <section className="advertising-provider-scope" aria-label="Analytics paid-media scope">
            <label>
              <span>Account</span>
              <select aria-label="Analytics advertising account" value={accountId ?? ""} onChange={(event) => setScope("accountId", event.target.value)}>
                <option value="">All selected accounts</option>
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.name} · {providerLabel(account.provider)}</option>)}
              </select>
            </label>
            <label>
              <span>Paid currency</span>
              <select aria-label="Analytics paid-media currency" value={currency ?? ""} onChange={(event) => setScope("currency", event.target.value)}>
                <option value="">All currencies</option>
                {currencyOptions(currencies, currency).map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </label>
            <div className="analytics-scope-truth">
              <span>Shopify commerce</span>
              <strong>{store.currencyCode}</strong>
              <small>Never FX-converted implicitly</small>
            </div>
          </section>
        </>
      ) : null}

      {paidView && unified.error ? (
        <StatePanel tone="error" eyebrow="PAID MEDIA" title="Paid-media analytics could not be loaded." description={unified.error} action={<button className="secondary-button" type="button" onClick={() => void unified.reload()}>Retry paid media</button>} />
      ) : null}

      {view === "overview" ? (
        dashboardState ?? <PerformanceView dashboard={dashboard.data!} unified={unified.data} storeId={store.id} provider={provider} accountId={accountId} currency={currency} currencies={currencies} range={period.range} />
      ) : view === "products" ? (
        <ProductAnalyticsView data={products.data} loading={products.loading} error={products.error} />
      ) : view === "acquisition" ? (
        dashboardState ?? (
          <AcquisitionView
            dashboard={dashboard.data!}
            customers={customers.data}
            customerLoading={customers.loading}
            customerError={customers.error}
            unified={unified.data}
            storeId={store.id}
            provider={provider}
            accountId={accountId}
            currency={currency}
            currencies={currencies}
            range={period.range}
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
  if (view === "products") return "Store-wide Shopify product economics ranked by net product revenue, with current supply context attached.";
  if (view === "acquisition") return "Provider-reported paid demand and Shopify customer mix stay explicit so currencies and attribution models are never silently blended.";
  if (view === "inventory") return "Connect current Shopify supply with historical selling velocity and days of cover instead of treating stock as a static count.";
  return "Shopify commerce truth beside provider-neutral paid-media evidence, with currency boundaries kept explicit.";
}

function PerformanceView({
  dashboard,
  unified,
  storeId,
  provider,
  accountId,
  currency,
  currencies,
  range,
}: {
  dashboard: OverviewDashboardResponse;
  unified: UnifiedOverview | null;
  storeId: string;
  provider: "ALL" | UnifiedProvider;
  accountId?: string;
  currency?: string;
  currencies: string[];
  range: AnalyticsPeriodSelection["range"];
}) {
  const overview = dashboard.overview;
  const current = overview.commerce.current;
  const performance = dashboard.sections.performance.available ? dashboard.sections.performance.data : null;
  const refundRate = current.orderValue > 0 ? current.refunds / current.orderValue * 100 : 0;
  const paidSpend = paidSpendSummary(unified?.providerEvidence ?? []);
  const economics = unified?.blendedEconomics.current;
  const foreignPaidScope = Boolean(currency && unified && currency !== unified.blendedEconomics.currency);
  const orderMix = [
    { label: "New customer orders", value: current.newOrders },
    { label: "Returning customer orders", value: current.returningOrders },
    { label: "Unclassified orders", value: current.unknownCustomerOrders },
  ];

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Shopify net order value" value={formatMoney(current.netOrderValue, overview.currency)} detail={changeDetail(overview.commerce.change.netOrderValue, `Shopify · ${overview.currency}`)} />
        <AnalyticsKpi label="Paid spend" value={paidSpend.value == null || !paidSpend.currency ? "—" : formatMoney(paidSpend.value, paidSpend.currency)} detail={paidSpend.detail} />
        <AnalyticsKpi label="Blended MER" value={economics?.mer == null ? "—" : `${economics.mer.toFixed(2)}×`} detail={foreignPaidScope ? `Unavailable across ${overview.currency} Shopify revenue and ${currency} paid spend without FX conversion` : "Shopify revenue ÷ compatible same-currency paid spend"} />
        <AnalyticsKpi label="Contribution after ads" value={economics?.contributionAfterAdvertising == null ? "—" : formatMoney(economics.contributionAfterAdvertising, unified?.blendedEconomics.currency ?? overview.currency)} detail={foreignPaidScope ? "Cross-currency contribution is intentionally unavailable" : economics?.evidenceAvailable ? "Shopify contribution less compatible paid spend" : "Required paid evidence is incomplete"} />
      </section>

      <div className="analytics-grid">
        <AnalyticsTrendPanel
          eyebrow="Commerce trend"
          title="Daily Shopify order value"
          note={`Server-computed · ${overview.currency} · merchant-local day`}
          values={performance?.points.map((point) => point.commerce.netOrderValue) ?? []}
          labels={performance?.points.map((point) => point.date) ?? []}
          seriesLabel="Net order value"
          tone="commerce"
          yLabel={overview.currency}
          empty="Daily Shopify series is temporarily unavailable."
        />
        <section className="analytics-panel analytics-paid-trend-panel">
          <div className="analytics-panel-head"><div><span>Paid pressure</span><h2>Daily paid-media spend</h2></div><small>{currency ?? "Choose a currency when multiple currencies exist"}</small></div>
          <PaidMediaTrend storeId={storeId} provider={provider} accountId={accountId} currency={currency} currencies={currencies} range={range} />
        </section>
      </div>

      <div className="analytics-grid">
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Customer mix</span><h2>Who generated the Shopify orders</h2></div><small>{formatMoney(current.refunds, overview.currency)} refunds · {refundRate.toFixed(1)}%</small></div>
          <BarList items={orderMix.map((item) => ({ ...item, display: formatNumber(item.value) }))} />
        </section>
        <section className="analytics-panel">
          <div className="analytics-panel-head"><div><span>Paid demand</span><h2>Provider snapshots</h2></div><Link className="text-action" href={scopedHref("/app/analytics/acquisition", provider, accountId, currency, range)}>Deep dive →</Link></div>
          <ProviderEvidenceCards rows={unified?.providerEvidence ?? []} />
        </section>
      </div>

      <TruthNote commerceCurrency={overview.currency} paidCurrency={currency} />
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

function AcquisitionView({
  dashboard,
  customers,
  customerLoading,
  customerError,
  unified,
  storeId,
  provider,
  accountId,
  currency,
  currencies,
  range,
}: {
  dashboard: OverviewDashboardResponse;
  customers: CustomerAnalytics | null;
  customerLoading: boolean;
  customerError: string | null;
  unified: UnifiedOverview | null;
  storeId: string;
  provider: "ALL" | UnifiedProvider;
  accountId?: string;
  currency?: string;
  currencies: string[];
  range: AnalyticsPeriodSelection["range"];
}) {
  const overview = dashboard.overview;
  const rows = unified?.providerEvidence ?? [];
  const paidSpend = paidSpendSummary(rows);
  const clicks = completeMetricSum(rows, "clicks");
  const impressions = completeMetricSum(rows, "impressions");
  const reportingProviders = new Set(rows.filter((row) => row.current.evidenceAvailable).map((row) => row.provider)).size;

  return (
    <>
      <section className="analytics-kpi-grid">
        <AnalyticsKpi label="Paid spend" value={paidSpend.value == null || !paidSpend.currency ? "—" : formatMoney(paidSpend.value, paidSpend.currency)} detail={paidSpend.detail} />
        <AnalyticsKpi label="Paid clicks" value={clicks == null ? "—" : formatNumber(clicks)} detail="Provider delivery counts in the selected scope" />
        <AnalyticsKpi label="Paid impressions" value={impressions == null ? "—" : formatNumber(impressions)} detail="Provider delivery counts; not unique reach" />
        <AnalyticsKpi label="Providers reporting" value={formatNumber(reportingProviders)} detail={`${rows.length} provider/currency evidence row${rows.length === 1 ? "" : "s"}`} />
      </section>

      <div className="analytics-grid">
        <section className="analytics-panel analytics-paid-trend-panel">
          <div className="analytics-panel-head"><div><span>Paid trend</span><h2>Daily paid-media delivery</h2></div><small>{currency ?? "Multi-currency values stay separated"}</small></div>
          <PaidMediaTrend storeId={storeId} provider={provider} accountId={accountId} currency={currency} currencies={currencies} range={range} />
        </section>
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
        <div className="analytics-panel-head"><div><span>Provider outcomes</span><h2>Attribution stays inside each provider</h2></div><Link className="text-action" href={scopedHref("/app/ads", provider, accountId, currency, range)}>Open Marketing →</Link></div>
        <ProviderEvidenceCards rows={rows} />
      </section>

      <TruthNote commerceCurrency={overview.currency} paidCurrency={currency} />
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

function ProviderEvidenceCards({ rows }: { rows: ProviderRow[] }) {
  if (!rows.length) return <div className="analytics-note">No provider reporting exists in the selected scope and period. Missing evidence is not displayed as zero.</div>;
  return (
    <div className="analytics-channel-stack">
      {rows.map((row, index) => (
        <div className="analytics-channel-card" key={`${row.provider}:${row.currency ?? "unknown"}:${index}`}>
          <div className="analytics-channel-card-head">
            <strong>{providerLabel(row.provider)} · {row.currency ?? "currency unavailable"}</strong>
            <StatusBadge status={row.current.evidenceAvailable ? "READY" : "UNAVAILABLE"} tone={row.current.evidenceAvailable ? "good" : "neutral"} />
          </div>
          <div className="analytics-channel-metrics">
            <div><span>Spend</span><strong>{row.current.spend == null || !row.currency ? "—" : formatMoney(row.current.spend, row.currency)}</strong></div>
            <div><span>Provider ROAS</span><strong>{row.current.providerRoas == null ? "—" : `${row.current.providerRoas.toFixed(2)}×`}</strong></div>
            <div><span>Impressions</span><strong>{row.current.impressions == null ? "—" : formatNumber(row.current.impressions)}</strong></div>
            <div><span>Clicks</span><strong>{row.current.clicks == null ? "—" : formatNumber(row.current.clicks)}</strong></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function TruthNote({ commerceCurrency, paidCurrency }: { commerceCurrency: string; paidCurrency?: string }) {
  return (
    <div className="analytics-note">
      Shopify commerce remains {commerceCurrency}. Paid-media values use the selected provider currency{paidCurrency ? ` (${paidCurrency})` : ""}. Metrico does not silently FX-convert currencies or relabel provider-attributed outcomes as Shopify revenue.
    </div>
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

function tabHref(path: string, period: AnalyticsPeriodSelection, source: Pick<URLSearchParams, "toString">) {
  const params = applyAnalyticsPeriodToParams(new URLSearchParams(source.toString()), period).toString();
  return params ? `${path}?${params}` : path;
}

function isLoading(view: AnalyticsView, dashboard: boolean, products: boolean, customers: boolean, inventory: boolean) {
  if (view === "overview") return dashboard;
  if (view === "products") return products;
  if (view === "acquisition") return dashboard || customers;
  return inventory;
}

function paidSpendSummary(rows: ProviderRow[]) {
  if (!rows.length) return { value: null, currency: null, detail: "No paid-media evidence in this scope" };
  const currencies = uniqueStrings(rows.map((row) => row.currency));
  if (rows.some((row) => !row.current.evidenceAvailable || row.current.spend == null || !row.currency)) {
    return { value: null, currency: currencies.length === 1 ? currencies[0] : null, detail: "Required paid-spend evidence is incomplete" };
  }
  if (currencies.length !== 1) return { value: null, currency: null, detail: "Choose one paid currency; currencies are never silently combined" };
  return {
    value: rows.reduce((sum, row) => sum + (row.current.spend ?? 0), 0),
    currency: currencies[0],
    detail: `${rows.length} provider/currency evidence row${rows.length === 1 ? "" : "s"}`,
  };
}

function completeMetricSum(rows: ProviderRow[], field: "clicks" | "impressions") {
  if (!rows.length || rows.some((row) => !row.current.evidenceAvailable || row.current[field] == null)) return null;
  return rows.reduce((sum, row) => sum + (row.current[field] ?? 0), 0);
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort();
}

function currencyOptions(values: string[], selected: string | undefined) {
  return selected && !values.includes(selected) ? [selected, ...values] : values;
}

function providerLabel(provider: string) {
  if (provider === "GOOGLE_ADS") return "Google Ads";
  if (provider === "TIKTOK") return "TikTok";
  if (provider === "META") return "Meta";
  if (provider === "ALL") return "All providers";
  return titleCase(provider);
}

function scopedHref(path: string, provider: "ALL" | UnifiedProvider, accountId: string | undefined, currency: string | undefined, range: AnalyticsPeriodSelection["range"]) {
  const params = new URLSearchParams();
  if (provider !== "ALL") params.set("provider", provider);
  if (accountId) params.set("accountId", accountId);
  if (currency) params.set("currency", currency);
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  if (range.days != null) params.set("days", String(range.days));
  const query = params.toString();
  return query ? `${path}?${query}` : path;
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
