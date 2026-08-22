"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { ProductListResponse } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatMoney, formatNumber, relativeTime } from "@/shared/lib/format";

export function ProductsScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  const path = useMemo(() => {
    if (!connected) return null;
    const params = new URLSearchParams({ limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    if (status) params.set("status", status);
    return `/products?${params.toString()}`;
  }, [connected, query, status]);

  const products = useShopifyResource<ProductListResponse>(path);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Catalog" title="Products" description="Normalized Shopify catalog, variants, pricing, and inventory state." /><StatePanel title="Connect Shopify to load products." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Catalog · Shopify"
        title="Products"
        description="A normalized catalog view that preserves Shopify lifecycle state, variant count, price range, and inventory tracking."
        actions={<button className="secondary-button" type="button" onClick={() => void products.reload()}>Refresh catalog</button>}
      />

      <section className="filter-bar">
        <div className="filter-search"><span aria-hidden="true">⌕</span><input aria-label="Search products" placeholder="Search title, handle, vendor, or SKU" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        <select aria-label="Product status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All lifecycle states</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <span className="filter-result-count">{formatNumber(products.data?.total)} products</span>
      </section>

      <section className="surface-card table-surface">
        {products.loading ? <div className="surface-loading">Loading Shopify catalog…</div> : products.error ? <StatePanel tone="error" title="Products could not be loaded." description={products.error} action={<button className="secondary-button" onClick={() => void products.reload()}>Retry</button>} /> : products.data?.items.length ? (
          <div className="table-wrap">
            <table className="premium-table products-table">
              <thead><tr><th>Product</th><th>Status</th><th>Variants</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Price range</th><th>Tracking</th><th>Updated</th><th /></tr></thead>
              <tbody>{products.data.items.map((product) => (
                <tr key={product.id}>
                  <td><div className="product-cell"><div className="product-avatar">{product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{product.title}</strong><span>{product.vendor ?? "No vendor"}{product.productType ? ` · ${product.productType}` : ""}</span></div></div></td>
                  <td><StatusBadge status={product.status} /></td>
                  <td className="numeric-cell">{product.variantCount}</td>
                  <td className="numeric-cell"><strong>{product.tracksInventory ? formatNumber(product.availableInventory) : "—"}</strong></td>
                  <td className="numeric-cell">{product.tracksInventory ? formatNumber(product.onHandInventory) : "—"}</td>
                  <td className="numeric-cell">{product.tracksInventory ? formatNumber(product.incomingInventory) : "—"}</td>
                  <td>{product.minPrice === product.maxPrice ? formatMoney(product.minPrice, store.currencyCode) : `${formatMoney(product.minPrice, store.currencyCode)} – ${formatMoney(product.maxPrice, store.currencyCode)}`}</td>
                  <td><StatusBadge status={product.tracksInventory ? "TRACKED" : "UNTRACKED"} tone={product.tracksInventory ? "info" : "neutral"} /></td>
                  <td>{relativeTime(product.shopifyUpdatedAt)}</td>
                  <td><Link className="row-action" href={`/app/products/${product.id}`}>Open ↗</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No products match these filters." description="Draft and archived products are preserved rather than silently hidden." />}
      </section>
    </div>
  );
}
