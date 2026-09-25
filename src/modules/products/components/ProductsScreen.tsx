"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getProductAnalytics } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { getPixelBehaviorProductsBatch } from "@/modules/pixel/pixel.api";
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
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";
import { ProductQuickViewDrawer } from "./ProductQuickViewDrawer";

const PAGE_SIZE = 50;

export function ProductsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);
  const products = useApiResource(
    storeId ? `product-analytics:${storeId}:${periodKey}:${page}` : null,
    () => getProductAnalytics(storeId!, { ...period.range, page, limit: PAGE_SIZE }),
  );
  const productIds = products.data?.items.map((item) => item.product.id) ?? [];
  const productIdsKey = productIds.join(",");
  const behavior = useApiResource(
    storeId && productIds.length && store?.pixelInstallation?.status === "ACTIVE" ? `product-behavior-batch:${storeId}:${periodKey}:${productIdsKey}` : null,
    () => getPixelBehaviorProductsBatch(storeId!, productIds, period.range),
  );
  const behaviorByProduct = useMemo(() => new Map((behavior.data?.items ?? []).map((item) => [item.entityId, item])), [behavior.data?.items]);

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (products.data?.items ?? []).filter((item) => {
      if (status && item.product.status !== status) return false;
      if (!needle) return true;
      return `${item.product.title} ${item.product.vendor ?? ""} ${item.product.productType ?? ""} ${item.product.handle ?? ""}`.toLowerCase().includes(needle);
    });
  }, [products.data?.items, query, status]);

  if (!store) return null;

  const data = products.data;
  const loadedItems = data?.items ?? [];
  const pageRevenue = loadedItems.reduce((sum, item) => sum + item.current.netProductRevenue, 0);
  const previousPageRevenue = loadedItems.reduce((sum, item) => sum + item.comparison.netProductRevenue, 0);
  const pageRevenueChange = previousPageRevenue === 0 ? null : (pageRevenue - previousPageRevenue) / previousPageRevenue;
  const topRevenue = [...loadedItems].sort((a, b) => b.current.netProductRevenue - a.current.netProductRevenue).slice(0, 6);
  const trackedCount = loadedItems.filter((item) => item.product.tracksInventory !== false).length;
  const averageCostCoverage = loadedItems.length ? loadedItems.reduce((sum, item) => sum + item.current.costCoverage, 0) / loadedItems.length : 0;
  const strongestMover = [...loadedItems].filter((item) => item.change.netProductRevenue != null).sort((a, b) => (b.change.netProductRevenue ?? 0) - (a.change.netProductRevenue ?? 0))[0] ?? null;
  const productSessionTouches = [...behaviorByProduct.values()].reduce((sum, item) => sum + item.current.sessions, 0);
  const periodLabel = analyticsPeriodLabel(period);

  return (
    <div className="feature-page">
      <PageHeader eyebrow="Commerce" title="Products" description="See Shopify sales beside exact first-party storefront behavior, inventory and mapped paid-media context." actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={products.loading} onChange={(next) => { setPeriod(next); setPage(1); }} /><Link className="secondary-button" href="/app/mappings">Review ad mappings</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([products.reload(), behavior.reload()])}>Refresh</button></>} />

      <nav className="analytics-subnav" aria-label="Product workspace views"><Link className="active" href="/app/products">Products</Link><Link href="/app/collections">Collections</Link><Link href="/app/inventory">Inventory</Link><Link href="/app/intelligence/product-ads">Product × Ads</Link></nav>

      {products.loading && !data ? <StatePanel title="Loading product analytics…" /> : null}
      {products.error ? <StatePanel tone="error" title="Product analytics could not be loaded." description={products.error} action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>} /> : null}

      {data ? (
        <>
          <section className="v3-home-summary"><div><span>{periodLabel}</span><strong>{data.window.current.from} → {data.window.current.to}</strong><small>Compared with {data.window.comparison.from} → {data.window.comparison.to}</small></div><div className="flex gap-2"><Link className="secondary-button" href="/app/inventory">Inventory</Link><Link className="primary-button" href="/app/intelligence/product-ads">Product × Ads</Link></div></section>

          <section className="v3-metric-grid v3-grid-5" aria-label="Product workspace summary">
            <MetricCard label="Products" value={formatNumber(data.pagination.total)} tone="info" detail={`${formatNumber(loadedItems.length)} loaded on this page`} />
            <MetricCard label="Page net revenue" value={formatMoney(pageRevenue, data.currency)} change={pageRevenueChange} tone="commerce" detail="Products loaded on this page" />
            <MetricCard label="Product-session touches" value={store.pixelInstallation?.status === "ACTIVE" ? behavior.loading ? "…" : formatNumber(productSessionTouches) : "Unavailable"} tone="info" detail="Non-unique sum across loaded products" />
            <MetricCard label="Cost coverage" value={formatPercent(averageCostCoverage)} tone="profit" detail="Average across loaded products" />
            <MetricCard label="Inventory tracked" value={`${trackedCount}/${loadedItems.length || 0}`} tone="warning" detail={strongestMover ? `Fastest mover: ${strongestMover.product.title}` : "Current page"} />
          </section>

          {behavior.error ? <StatePanel tone="error" eyebrow="STOREFRONT" title="Product behavior is temporarily unavailable." description="Shopify commerce remains visible. Stride will not estimate storefront sessions or conversion when the exact Pixel read fails." action={<button className="secondary-button" onClick={() => void behavior.reload()}>Retry storefront data</button>} /> : null}

          <div className="v3-dashboard-grid">
            <ChartCard eyebrow="Ranking" title="Top products by net revenue" description="Current-period Shopify revenue among products loaded on this page." action={<Link className="text-action" href="/app/analytics/products">Deep product analytics →</Link>}>
              <RankedBars items={topRevenue.map((item) => ({ label: item.product.title, value: item.current.netProductRevenue, displayValue: formatMoney(item.current.netProductRevenue, data.currency), meta: item.change.netProductRevenue == null ? "No comparison" : `${formatChange(item.change.netProductRevenue)} vs previous`, tone: item.change.netProductRevenue != null && item.change.netProductRevenue < 0 ? "danger" : "commerce" }))} />
            </ChartCard>
            <ChartCard eyebrow="Context" title="How to read this workspace" description="Commerce uses Shopify truth. Storefront metrics use exact resolved Stride Pixel product rows. Paid exposure stays separate until Product × Ads.">
              <div className="v3-health-grid">
                <Health label="Commerce" value="Shopify" detail="orders and refunds" tone="good" />
                <Health label="Storefront" value={store.pixelInstallation?.status === "ACTIVE" ? "Observed" : "Unavailable"} detail="first-party product sessions" tone={store.pixelInstallation?.status === "ACTIVE" && !behavior.error ? "good" : "warn"} />
                <Health label="Inventory" value={formatNumber(trackedCount)} detail="tracked products" tone={trackedCount ? "good" : "warn"} />
                <Health label="Paid mapping" value="Separate" detail="open Product × Ads" tone="warn" />
              </div>
            </ChartCard>
          </div>

          <section className="filter-bar"><div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search products on this page" placeholder="Search this page" value={query} onChange={(event) => setQuery(event.target.value)} /></div><select aria-label="Product status on this page" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses on this page</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select><span className="filter-result-count">{formatNumber(items.length)} shown · {formatNumber(data.pagination.total)} total</span></section>

          <section className="v1-data-surface"><div className="v1-data-toolbar"><div><span>Shopify + Stride Pixel</span><h2>Product performance</h2></div><Link className="text-action" href="/app/intelligence/product-ads">Paid exposure →</Link></div>
            {items.length ? <div className="table-wrap"><table className="v1-analytics-table"><thead><tr><th>Product</th><th>Status</th><th>Storefront</th><th>Conversion</th><th>Net revenue</th><th>Net units</th><th>Contribution</th><th>Inventory</th><th>Revenue change</th><th /></tr></thead><tbody>{items.map((item) => {
              const productBehavior = behaviorByProduct.get(item.product.id)?.current;
              return <tr key={item.product.id}><td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(item.product.id)}><div className="product-cell"><div className="product-avatar">{item.product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{item.product.title}</strong><span>{item.product.vendor ?? "No vendor"}{item.product.productType ? ` · ${item.product.productType}` : ""}</span></div></div></button></td><td><StatusBadge status={item.product.status} /></td><td>{productBehavior ? <div className="table-primary"><strong>{formatNumber(productBehavior.sessions)} sessions</strong><span>{formatNumber(productBehavior.productViewSessions)} product viewers</span></div> : store.pixelInstallation?.status === "ACTIVE" && behavior.loading ? "…" : "—"}</td><td>{productBehavior ? <div className="table-primary"><strong>{formatPercent(productBehavior.linkedPurchaseRate)}</strong><span>{formatPercent(productBehavior.addToCartRate)} add to cart</span></div> : "—"}</td><td><div className="table-primary"><strong>{formatMoney(item.current.netProductRevenue, data.currency)}</strong><span>{formatMoney(item.current.refunds, data.currency)} refunds</span></div></td><td>{formatNumber(item.current.netUnits)}</td><td>{item.current.contributionBeforeAds == null ? "Unavailable" : formatMoney(item.current.contributionBeforeAds, data.currency)}</td><td><InventoryStatus tracked={item.product.tracksInventory !== false} total={Number(item.product.totalInventory ?? 0)} /></td><td>{formatChange(item.change.netProductRevenue)}</td><td><button className="row-action" type="button" onClick={() => setSelectedProductId(item.product.id)}>Quick view →</button></td></tr>;
            })}</tbody></table></div> : <StatePanel title="No products match this page." description="Search and status filters apply to the currently loaded analytics page." />}
            <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} onPage={setPage} />
          </section>
        </>
      ) : null}

      <ProductQuickViewDrawer productId={selectedProductId} range={period.range} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function InventoryStatus({ tracked, total }: { tracked: boolean; total: number }) {
  if (!tracked) return <StatusBadge status="UNTRACKED" tone="neutral" />;
  if (total <= 0) return <StatusBadge status="SOLD OUT" tone="danger" />;
  return <div className="table-primary"><strong>{formatNumber(total)}</strong><span>available across product</span></div>;
}

function Health({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "good" | "warn" }) {
  return <div className={`v3-health-item ${tone}`}><i /><div><strong>{label}</strong><small>{detail}</small></div><span>{value}</span></div>;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} products · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}