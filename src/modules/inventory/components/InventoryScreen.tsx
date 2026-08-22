"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { InventoryResponse, LocationRow, ShopifySummary } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { formatNumber } from "@/shared/lib/format";

export function InventoryScreen() {
  const { store } = useSession();
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"all" | "low" | "out">("all");
  const [locationId, setLocationId] = useState("");

  const inventoryPath = useMemo(() => {
    if (!connected) return null;
    const params = new URLSearchParams({ limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    if (mode === "low") params.set("lowStockBelow", "5");
    if (mode === "out") params.set("lowStockBelow", "0");
    if (locationId) params.set("locationId", locationId);
    return `/inventory?${params.toString()}`;
  }, [connected, locationId, mode, query]);

  const inventory = useShopifyResource<InventoryResponse>(inventoryPath);
  const summary = useShopifyResource<ShopifySummary>(connected ? "/summary?lowStockBelow=5" : null);
  const locations = useShopifyResource<LocationRow[]>(connected ? "/locations" : null);
  const rows = mode === "out"
    ? inventory.data?.items.filter((row) => row.inventoryItem.tracked && row.available <= 0) ?? []
    : inventory.data?.items ?? [];

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Supply" title="Inventory" description="Current inventory state by variant and Shopify location." /><StatePanel title="Connect Shopify to load inventory." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  return (
    <div className="feature-page">
      <PageHeader
        eyebrow="Supply · Shopify current state"
        title="Inventory"
        description="Inspect all eight Shopify inventory states at the exact variant × location level. Tracked and untracked inventory remain distinct."
        actions={<button className="secondary-button" type="button" onClick={() => void inventory.reload()}>Refresh view</button>}
      />

      {summary.data ? (
        <section className="inventory-state-strip">
          <div><span>Available</span><strong>{formatNumber(summary.data.inventory.available)}</strong></div>
          <div><span>On hand</span><strong>{formatNumber(summary.data.inventory.onHand)}</strong></div>
          <div><span>Incoming</span><strong>{formatNumber(summary.data.inventory.incoming)}</strong></div>
          <div><span>Committed</span><strong>{formatNumber(summary.data.inventory.committed)}</strong></div>
          <div><span>Reserved</span><strong>{formatNumber(summary.data.inventory.reserved)}</strong></div>
          <div><span>Damaged</span><strong>{formatNumber(summary.data.inventory.damaged)}</strong></div>
          <div><span>Safety stock</span><strong>{formatNumber(summary.data.inventory.safetyStock)}</strong></div>
          <div><span>Quality control</span><strong>{formatNumber(summary.data.inventory.qualityControl)}</strong></div>
        </section>
      ) : null}

      <section className="filter-bar">
        <div className="filter-search">
          <span aria-hidden="true">⌕</span>
          <input aria-label="Search inventory" placeholder="Search product, variant, or SKU" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <select aria-label="Stock state" value={mode} onChange={(event) => setMode(event.target.value as "all" | "low" | "out")}>
          <option value="all">All inventory levels</option>
          <option value="low">5 units or less</option>
          <option value="out">Out of stock</option>
        </select>
        <select aria-label="Location" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
          <option value="">All locations</option>
          {locations.data?.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
        </select>
        <span className="filter-result-count">{formatNumber(inventory.data?.total)} levels</span>
      </section>

      <section className="surface-card table-surface">
        {inventory.loading ? <div className="surface-loading">Loading normalized Shopify inventory…</div> : inventory.error ? <StatePanel tone="error" title="Inventory could not be loaded." description={inventory.error} action={<button className="secondary-button" onClick={() => void inventory.reload()}>Retry</button>} /> : rows.length ? (
          <div className="table-wrap">
            <table className="premium-table inventory-table">
              <thead><tr><th>Product / variant</th><th>State</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Reserved</th><th>Damaged</th><th>Safety</th><th>QC</th><th>Location</th><th /></tr></thead>
              <tbody>{rows.map((row) => {
                const tracked = row.inventoryItem.tracked;
                const state = !tracked ? "UNTRACKED" : row.available <= 0 ? "OUT" : row.available <= 5 ? "LOW" : "HEALTHY";
                return (
                  <tr key={row.id}>
                    <td><div className="table-primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</span></div></td>
                    <td><StatusBadge status={state} tone={!tracked ? "neutral" : row.available <= 0 ? "danger" : row.available <= 5 ? "warn" : "good"} /></td>
                    <td className="numeric-cell"><strong>{tracked ? row.available : "—"}</strong></td>
                    <td className="numeric-cell">{tracked ? row.onHand : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.incoming : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.committed : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.reserved : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.damaged : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.safetyStock : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.qualityControl : "—"}</td>
                    <td><div className="table-primary"><strong>{row.location.name}</strong><span>{row.location.isActive ? "Active" : "Inactive"}</span></div></td>
                    <td><Link className="row-action" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Product ↗</Link></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No inventory levels match these filters." description="Try another location, SKU, or stock state." />}
      </section>

      <div className="data-footnote"><strong>Inventory semantics:</strong> Available, incoming, committed, on-hand, reserved, damaged, safety-stock, and quality-control are preserved independently. A zero value is only treated as stockout when Shopify says the inventory item is tracked.</div>
    </div>
  );
}
