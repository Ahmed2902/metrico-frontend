"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { type InventoryResponse, type ShopifySummary } from "../shopify-api";
import { useShopifySession } from "../ShopifySession";
import { useShopifyResource } from "../useShopifyResource";

export function InventoryScreen() {
  const { store } = useShopifySession();
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all");
  const path = useMemo(() => {
    const params = new URLSearchParams({ limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    if (mode === "low") params.set("lowStockBelow", "5");
    if (mode === "out") params.set("lowStockBelow", "0");
    return `/inventory?${params}`;
  }, [query, mode]);
  const inventory = useShopifyResource<InventoryResponse>(store ? path : null);
  const summary = useShopifyResource<ShopifySummary>(store ? "/summary?lowStockBelow=5" : null);
  const rows = mode === "out" ? inventory.data?.items.filter((row) => row.available <= 0) ?? [] : inventory.data?.items ?? [];

  if (!store) return <div className="page-state"><span className="page-eyebrow">SHOPIFY</span><h1>Inventory preview</h1><p>Connect or select a store to load live inventory.</p></div>;

  return <>
    <div className="page-head"><div><span className="page-eyebrow">SUPPLY · LIVE SHOPIFY DATA</span><h1>Inventory</h1><p>Current operational quantities by variant and Shopify location. Zero only means out-of-stock when the inventory item is tracked.</p></div><div className="page-actions"><button type="button" onClick={() => void inventory.reload()}>Refresh</button><Link className="primary" href="/app/integrations">Sync health</Link></div></div>
    <div className="toolbar"><input aria-label="Search inventory" placeholder="Search product, SKU or variant" value={query} onChange={(event) => setQuery(event.target.value)} /><select aria-label="Stock filter" value={mode} onChange={(event) => setMode(event.target.value)}><option value="all">All tracked levels</option><option value="low">5 units or less</option><option value="out">Out of stock</option></select></div>
    {summary.data ? <div className="inventory-summary"><span>{inventory.data?.total ?? 0} levels shown</span><span>{summary.data.inventory.available.toLocaleString()} available</span><span>{summary.data.inventory.incoming.toLocaleString()} incoming</span><span>{summary.data.inventory.committed.toLocaleString()} committed</span><span>{summary.data.catalog.untrackedInventoryItems} untracked items</span></div> : null}
    <section className="panel" style={{ overflowX: "auto" }}>{inventory.loading ? <div className="panel-state">Loading inventory…</div> : inventory.error ? <div className="panel-state error-state">{inventory.error}</div> : rows.length ? <table className="data-table"><thead><tr><th>Product / variant</th><th>State</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Reserved</th><th>Location</th><th /></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><div className="product-name"><strong>{row.inventoryItem.variant.product.title}</strong><small>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</small></div></td><td><span className={`status-pill ${row.available <= 0 ? "status-pause" : row.available <= 5 ? "status-reduce" : "status-hold"}`}>{row.available <= 0 ? "OUT" : row.available <= 5 ? "LOW" : "OK"}</span></td><td><strong>{row.available}</strong></td><td>{row.onHand}</td><td>{row.incoming}</td><td>{row.committed}</td><td>{row.reserved}</td><td>{row.location.name}</td><td><Link className="table-button" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Inspect ↗</Link></td></tr>)}</tbody></table> : <div className="empty-state"><strong>No matching inventory levels.</strong><p>Try another SKU/product search or stock filter.</p></div>}</section>
  </>;
}
