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
  const [tracking, setTracking] = useState<"all" | "tracked" | "untracked">("all");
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

  const rows = (mode === "out"
    ? inventory.data?.items.filter((row) => row.inventoryItem.tracked && row.available <= 0) ?? []
    : inventory.data?.items ?? [])
    .filter((row) => tracking === "all" || (tracking === "tracked" ? row.inventoryItem.tracked : !row.inventoryItem.tracked));

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Supply" title="Inventory" description="Current inventory state by variant and Shopify location." /><StatePanel title="Connect Shopify to load inventory." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const totalLevels = inventory.data?.total ?? 0;
  const summaryData = summary.data;

  return (
    <div className="feature-page inventory-page">
      <PageHeader
        eyebrow="Shopify · inventory"
        title="Inventory"
        description="Monitor stock state by variant and location. Shopify quantities stay diagnostic until Inventory Intelligence is explicitly marked trusted."
        actions={<button className="secondary-button" type="button" onClick={() => void Promise.all([inventory.reload(), summary.reload()])}>Refresh</button>}
      />

      {summaryData ? (
        <section className="inventory-kpi-grid" aria-label="Inventory status summary">
          <InventoryKpi label="Sold out" value={summaryData.inventory.outOfStockLevels} detail="tracked levels" tone="danger" />
          <InventoryKpi label="Low stock" value={summaryData.inventory.lowStockLevels} detail={`≤ ${summaryData.inventory.lowStockBelow} available`} tone="warn" />
          <InventoryKpi label="Available" value={summaryData.inventory.available} detail="sellable units" tone="good" />
          <InventoryKpi label="Incoming" value={summaryData.inventory.incoming} detail="units expected" tone="info" />
          <InventoryKpi label="Locations" value={locations.data?.length ?? 0} detail={`${formatNumber(totalLevels)} inventory levels`} tone="neutral" />
        </section>
      ) : null}

      <section className="inventory-toolbar">
        <div className="inventory-search-row">
          <div className="filter-search inventory-search">
            <span aria-hidden="true">⌕</span>
            <input aria-label="Search inventory" placeholder="Search product, variant, or SKU…" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <select aria-label="Location" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
            <option value="">All locations</option>
            {locations.data?.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
          <span className="filter-result-count">{formatNumber(inventory.data?.total)} levels</span>
        </div>

        <div className="inventory-filter-row" aria-label="Inventory filters">
          <span className="filter-label">Stock</span>
          <button className={mode === "all" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setMode("all")}>All</button>
          <button className={mode === "low" ? "filter-chip active warn" : "filter-chip"} type="button" onClick={() => setMode("low")}>Low stock</button>
          <button className={mode === "out" ? "filter-chip active danger" : "filter-chip"} type="button" onClick={() => setMode("out")}>Sold out</button>
          <span className="filter-divider" />
          <span className="filter-label">Tracking</span>
          <button className={tracking === "all" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("all")}>All</button>
          <button className={tracking === "tracked" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("tracked")}>Tracked</button>
          <button className={tracking === "untracked" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("untracked")}>Untracked</button>
          {(mode !== "all" || tracking !== "all" || locationId || query) ? (
            <button className="filter-clear" type="button" onClick={() => { setMode("all"); setTracking("all"); setLocationId(""); setQuery(""); }}>Clear filters</button>
          ) : null}
        </div>
      </section>

      <section className="surface-card table-surface inventory-data-card">
        {inventory.loading ? <div className="surface-loading">Loading Shopify inventory…</div> : inventory.error ? <StatePanel tone="error" title="Inventory could not be loaded." description={inventory.error} action={<button className="secondary-button" onClick={() => void inventory.reload()}>Retry</button>} /> : rows.length ? (
          <div className="table-wrap">
            <table className="premium-table inventory-table">
              <thead><tr><th>Product / variant</th><th>Status</th><th>Available</th><th>On hand</th><th>Incoming</th><th>Committed</th><th>Reserved</th><th>Safety</th><th>Location</th><th /></tr></thead>
              <tbody>{rows.map((row) => {
                const tracked = row.inventoryItem.tracked;
                const state = !tracked ? "UNTRACKED" : row.available <= 0 ? "SOLD OUT" : row.available <= 5 ? "LOW STOCK" : "HEALTHY";
                return (
                  <tr key={row.id}>
                    <td><div className="product-cell inventory-product-cell"><div className="product-avatar inventory-product-avatar">{row.inventoryItem.variant.product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{row.inventoryItem.variant.product.title}</strong><span>{row.inventoryItem.variant.title} · {row.inventoryItem.variant.sku ?? "No SKU"}</span></div></div></td>
                    <td><StatusBadge status={state} tone={!tracked ? "neutral" : row.available <= 0 ? "danger" : row.available <= 5 ? "warn" : "good"} /></td>
                    <td className="numeric-cell"><strong>{tracked ? row.available : "—"}</strong></td>
                    <td className="numeric-cell">{tracked ? row.onHand : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.incoming : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.committed : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.reserved : "—"}</td>
                    <td className="numeric-cell">{tracked ? row.safetyStock : "—"}</td>
                    <td><div className="table-primary"><strong>{row.location.name}</strong><span>{row.location.isActive ? "Active" : "Inactive"}</span></div></td>
                    <td><Link className="row-action" href={`/app/products/${row.inventoryItem.variant.product.id}`}>Open ↗</Link></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No inventory levels match these filters." description="Try another location, SKU, tracking state, or stock state." />}
      </section>

      <div className="data-footnote"><strong>Inventory trust:</strong> this screen shows Shopify quantities exactly as synced. Stock-based recommendations remain disabled until the merchant marks Shopify inventory as trusted in Settings.</div>
    </div>
  );
}

function InventoryKpi({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "danger" | "warn" | "good" | "info" | "neutral" }) {
  return (
    <article className={`inventory-kpi inventory-kpi-${tone}`}>
      <div className="inventory-kpi-label"><span>{label}</span><i aria-hidden="true">i</i></div>
      <div className="inventory-kpi-value"><strong>{formatNumber(value)}</strong><small>{detail}</small></div>
      <div className="inventory-kpi-accent"><i /></div>
    </article>
  );
}
