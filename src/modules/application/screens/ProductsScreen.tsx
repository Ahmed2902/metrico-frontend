"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { money, type ProductListResponse } from "../shopify-api";
import { useShopifySession } from "../ShopifySession";
import { useShopifyResource } from "../useShopifyResource";

export function ProductsScreen() {
  const { store } = useShopifySession();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    if (status) params.set("status", status);
    return `/products?${params}`;
  }, [query, status]);
  const products = useShopifyResource<ProductListResponse>(store ? path : null);

  if (!store) return <div className="page-state"><span className="page-eyebrow">SHOPIFY</span><h1>Products preview</h1><p>Connect or select a store to load the live catalog.</p></div>;

  return <>
    <div className="page-head"><div><span className="page-eyebrow">CATALOG · LIVE SHOPIFY DATA</span><h1>Products</h1><p>Catalog health, inventory tracking, variants and merchandising context from the normalized Shopify model.</p></div><div className="page-actions"><button type="button" onClick={() => void products.reload()}>Refresh</button><Link className="primary" href="/app/integrations">Sync catalog</Link></div></div>
    <div className="toolbar"><input aria-label="Search products" placeholder="Search product, handle, vendor or SKU" value={query} onChange={(event) => setQuery(event.target.value)} /><select aria-label="Status filter" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select></div>
    <section className="panel" style={{ overflowX: "auto" }}>{products.loading ? <div className="panel-state">Loading products…</div> : products.error ? <div className="panel-state error-state">{products.error}</div> : products.data?.items.length ? <table className="data-table"><thead><tr><th>Product</th><th>Status</th><th>Variants</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Price</th><th>Tracking</th><th /></tr></thead><tbody>{products.data.items.map((product) => <tr key={product.id}><td><div className="product-name"><strong>{product.title}</strong><small>{product.vendor ?? "No vendor"}{product.productType ? ` · ${product.productType}` : ""}</small></div></td><td><span className={`catalog-status status-${product.status.toLowerCase()}`}>{product.status}</span></td><td>{product.variantCount}</td><td><strong>{product.availableInventory}</strong></td><td>{product.onHandInventory}</td><td>{product.incomingInventory}</td><td>{product.minPrice === product.maxPrice ? money(product.minPrice, store.currencyCode) : `${money(product.minPrice, store.currencyCode)} – ${money(product.maxPrice, store.currencyCode)}`}</td><td>{product.tracksInventory ? "Tracked" : "Untracked"}</td><td><Link className="table-button" href={`/app/products/${product.id}`}>Open product ↗</Link></td></tr>)}</tbody></table> : <div className="empty-state"><strong>No matching products.</strong><p>Shopify draft and archived products are intentionally preserved so they can be audited rather than silently removed.</p></div>}</section>
  </>;
}
