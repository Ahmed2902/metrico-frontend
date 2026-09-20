"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getProductAnalytics } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { ChartCard } from "@/shared/components/analytics/ChartCard";
import { RankedBars } from "@/shared/components/analytics/RankedBars";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatMoney, formatNumber } from "@/shared/lib/format";

const PAGE_SIZE = 50;

export function ProductsScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const products = useApiResource(
    storeId ? `product-analytics:${storeId}:${page}` : null,
    () => getProductAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
  );

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (products.data?.items ?? []).filter((item) => {
      if (status && item.product.status !== status) return false;
      if (!needle) return true;
      return `${item.product.title} ${item.product.vendor ?? ""} ${item.product.productType ?? ""} ${item.product.handle ?? ""}`.toLowerCase().includes(needle);
    });
  }, [products.data?.items, query, status]);

  const topRevenue = useMemo(() => (products.data?.items ?? []).slice().sort((a, b) => b.current.netProductRevenue - a.current.netProductRevenue).slice(0, 7), [products.data?.items]);
  const biggestMovers = useMemo(() => (products.data?.items ?? []).filter((item) => item.change.netProductRevenue != null).slice().sort((a, b) => Math.abs(b.change.netProductRevenue ?? 0) - Math.abs(a.change.netProductRevenue ?? 0)).slice(0, 7), [products.data?.items]);

  if (!store) return null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce intelligence"
        title="Products"
        description="See which products drive commerce, which are accelerating or weakening, and where inventory context deserves attention."
        actions={<>
          <Link className="secondary-button" href="/app/mappings">Ad mappings</Link>
          <button className="secondary-button" type="button" onClick={() => void products.reload()}>Refresh</button>
        </>}
      />

      <nav className="analytics-subnav" aria-label="Product workspace views">
        <Link className="active" href="/app/products">Products</Link>
        <Link href="/app/collections">Collections</Link>
        <Link href="/app/inventory">Inventory</Link>
        <Link href="/app/intelligence/product-ads">Product × Ads</Link>
      </nav>

      {products.loading ? <StatePanel title="Loading product analytics…" /> : null}
      {products.error ? <StatePanel tone="error" title="Product analytics could not be loaded." description={products.error} action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>} /> : null}

      {products.data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><strong>{products.data.window.current.from} → {products.data.window.current.to}</strong><span>Shopify commerce truth · {formatNumber(products.data.pagination.total)} synced products</span></div>
            <div className="v1-context-caveat"><span>Compare</span><strong>{products.data.window.comparison.from} → {products.data.window.comparison.to}</strong></div>
          </section>

          <div className="stride-chart-grid-even stride-chart-grid">
            <ChartCard eyebrow="Current page ranking" title="Top products by net revenue" description="Revenue contribution among the currently loaded backend page; open a product for full daily detail.">
              <RankedBars items={topRevenue.map((item, index) => ({
                label: item.product.title,
                value: item.current.netProductRevenue,
                displayValue: formatMoney(item.current.netProductRevenue, products.data!.currency),
                detail: `${formatNumber(item.current.netUnits)} net units · ${formatNumber(item.current.orderCount)} orders`,
                tone: (["teal", "blue", "purple", "amber"] as const)[index % 4],
              }))} />
            </ChartCard>

            <ChartCard eyebrow="Period movement" title="Products moving the most" description="Largest absolute revenue changes on this backend page, with direction made explicit.">
              <div className="stride-ranked-bars">
                {biggestMovers.map((item) => {
                  const change = item.change.netProductRevenue ?? 0;
                  return (
                    <Link key={item.product.id} href={`/app/products/${item.product.id}`} className="stride-ranked-row rounded-xl border border-[var(--v3-border)] p-3 hover:bg-[var(--v3-surface-subtle)]">
                      <div className="stride-ranked-meta"><span>{item.product.title}</span><strong className={change >= 0 ? "text-emerald-700" : "text-rose-600"}>{change >= 0 ? "↑" : "↓"} {Math.abs(change * 100).toFixed(Math.abs(change) >= 1 ? 0 : 1)}%</strong></div>
                      <small>{formatMoney(item.current.netProductRevenue, products.data!.currency)} now · was {formatMoney(item.comparison.netProductRevenue, products.data!.currency)}</small>
                    </Link>
                  );
                })}
                {!biggestMovers.length ? <p className="stride-chart-empty">No comparable product movement is available on this page.</p> : null}
              </div>
            </ChartCard>
          </div>

          <section className="filter-bar">
            <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search products on this page" placeholder="Search this page" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></div>
            <select aria-label="Product status on this page" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              <option value="">All statuses on this page</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <span className="filter-result-count">{formatNumber(items.length)} shown · {formatNumber(products.data.pagination.total)} total</span>
          </section>

          <section className="v1-data-surface">
            <div className="v1-data-toolbar"><div><span>Shopify products</span><h2>Economics and inventory</h2></div><Link className="text-action" href="/app/intelligence/product-ads">Paid exposure →</Link></div>
            {items.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Product</th><th>Status</th><th>Net revenue</th><th>Orders</th><th>Net units</th><th>Contribution</th><th>Cost coverage</th><th>Inventory</th><th>Revenue change</th><th /></tr></thead>
                  <tbody>{items.map((item) => (
                    <tr key={item.product.id}>
                      <td><div className="product-cell"><div className="product-avatar">{item.product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{item.product.title}</strong><span>{item.product.vendor ?? "No vendor"}{item.product.productType ? ` · ${item.product.productType}` : ""}</span></div></div></td>
                      <td><StatusBadge status={item.product.status} /></td>
                      <td><div className="table-primary"><strong>{formatMoney(item.current.netProductRevenue, products.data!.currency)}</strong><span>{formatMoney(item.current.refunds, products.data!.currency)} refunds</span></div></td>
                      <td>{formatNumber(item.current.orderCount)}</td>
                      <td>{formatNumber(item.current.netUnits)}</td>
                      <td>{item.current.contributionBeforeAds == null ? "Unavailable" : formatMoney(item.current.contributionBeforeAds, products.data!.currency)}</td>
                      <td>{formatPercent(item.current.costCoverage)}</td>
                      <td>{item.product.tracksInventory === false ? <StatusBadge status="UNTRACKED" tone="neutral" /> : formatNumber(item.product.totalInventory)}</td>
                      <td>{formatChange(item.change.netProductRevenue)}</td>
                      <td><Link className="row-action" href={`/app/products/${item.product.id}`}>Open →</Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <StatePanel title="No products match this page." description="Search and status filters apply to the currently loaded analytics page." />}
            <Pagination page={products.data.pagination.page} totalPages={products.data.pagination.totalPages} total={products.data.pagination.total} onPage={setPage} />
          </section>
        </>
      ) : null}
    </div>
  );
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} products · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
