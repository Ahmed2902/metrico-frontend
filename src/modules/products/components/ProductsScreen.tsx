"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getProductAnalytics } from "@/modules/analytics/analytics.api";
import { formatChange, formatPercent } from "@/modules/analytics/analytics.formatters";
import { useSession } from "@/modules/session/SessionProvider";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { SourceBadge } from "@/shared/components/ui/SourceBadge";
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

  if (!store) return null;

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Commerce · Shopify historical analytics"
        title="Products"
        description="Shopify product outcomes, refunds, unit-cost coverage and contribution before ads compared with the immediately preceding period."
        actions={<><Link className="secondary-button" href="/app/intelligence/product-ads">Product × Ads</Link><button className="secondary-button" type="button" onClick={() => void products.reload()}>Refresh</button></>}
      />

      {products.loading ? <StatePanel title="Building product analytics…" /> : null}
      {products.error ? <StatePanel tone="error" title="Product analytics could not be loaded." description={products.error} action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>} /> : null}

      {products.data ? (
        <>
          <section className="v1-context-bar">
            <div className="v1-context-main"><SourceBadge source="SHOPIFY" /><strong>{products.data.window.current.from} → {products.data.window.current.to}</strong><span>{products.data.methodology.replaceAll("_", " ").toLowerCase()}</span></div>
            <div className="v1-context-caveat"><span>Comparison</span><strong>{products.data.window.comparison.from} → {products.data.window.comparison.to}</strong></div>
          </section>

          <section className="filter-bar">
            <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search products" placeholder="Search title, vendor, product type, or handle" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
            <select aria-label="Product status" value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All lifecycle states</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <span className="filter-result-count">{formatNumber(products.data.pagination.total)} products</span>
          </section>

          <section className="surface-card table-surface">
            {items.length ? (
              <div className="table-wrap">
                <table className="premium-table products-table">
                  <thead><tr><th>Product</th><th>Status</th><th>Net product revenue</th><th>Orders</th><th>Net units</th><th>Contribution before ads</th><th>Cost coverage</th><th>Inventory</th><th>Revenue change</th><th /></tr></thead>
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
                      <td><Link className="row-action" href={`/app/products/${item.product.id}`}>Open ↗</Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <StatePanel title="No products match these filters." description="Filters apply to the currently loaded analytics page; backend pagination remains authoritative." />}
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
