"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getInventoryAnalytics } from "@/modules/analytics/analytics.api";
import { getInventoryPlanningSettings } from "@/modules/intelligence/intelligence.api";
import { ProductQuickViewDrawer } from "@/modules/products/components/ProductQuickViewDrawer";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { LocationRow, ShopifySummary } from "@/modules/shopify/shopify.types";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, titleCase } from "@/shared/lib/format";

const PAGE_SIZE = 100;
const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const DEFAULT_RESTOCK_LEAD_TIME_DAYS = 14;

export function InventoryScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"all" | "low" | "out">("all");
  const [tracking, setTracking] = useState<"all" | "tracked" | "untracked">("all");
  const [locationId, setLocationId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const inventory = useApiResource(
    storeId ? `inventory-analytics:${storeId}:${page}` : null,
    () => getInventoryAnalytics(storeId!, { days: 30, page, limit: PAGE_SIZE }),
  );
  const planning = useApiResource(
    storeId ? `inventory-planning:${storeId}` : null,
    () => getInventoryPlanningSettings(storeId!),
  );
  const planningReady = Boolean(planning.data);
  const lowStockThreshold = planning.data?.inventoryLowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
  const restockLeadTimeDays = planning.data?.inventoryRestockLeadTimeDays ?? DEFAULT_RESTOCK_LEAD_TIME_DAYS;
  const summary = useShopifyResource<ShopifySummary>(connected && planningReady ? `/summary?lowStockBelow=${lowStockThreshold}` : null);
  const locations = useShopifyResource<LocationRow[]>(connected ? "/locations" : null);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (inventory.data?.items ?? []).filter((row) => {
      const locationLevel = locationId ? row.locations.find((level) => level.location.id === locationId) : null;
      const available = locationLevel?.available ?? row.available;
      if (mode === "out" && (!row.tracked || available > 0)) return false;
      if (mode === "low" && (!planningReady || !row.tracked || available > lowStockThreshold)) return false;
      if (tracking === "tracked" && !row.tracked) return false;
      if (tracking === "untracked" && row.tracked) return false;
      if (locationId && !locationLevel) return false;
      if (!needle) return true;
      return `${row.product.title} ${row.variant.title} ${row.variant.displayName ?? ""} ${row.variant.sku ?? ""}`.toLowerCase().includes(needle);
    });
  }, [inventory.data?.items, locationId, lowStockThreshold, mode, planningReady, query, tracking]);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Inventory" title="Inventory" description="Know what is sold out, what is running low, and when current sales velocity suggests reordering." /><StatePanel title="Connect Shopify to load inventory." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const summaryData = summary.data;
  const analytics = inventory.data;
  const selectedLocation = locationId ? locations.data?.find((location) => location.id === locationId) ?? null : null;

  return (
    <div className="feature-page inventory-page">
      <PageHeader
        eyebrow="Inventory"
        title="Inventory"
        description="Current Shopify stock, incoming units and observed sales velocity with clear reorder context."
        actions={<><Link className="secondary-button" href="/app/settings/inventory">Inventory settings</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([inventory.reload(), planning.reload(), summary.reload()])}>Refresh</button></>}
      />

      {planning.error ? <StatePanel tone="error" eyebrow="PLANNING SETTINGS" title="Inventory planning settings could not be loaded." description="Restock guidance and low-stock interpretation are paused until your configured settings are available." action={<button className="secondary-button" type="button" onClick={() => void planning.reload()}>Retry planning settings</button>} /> : null}

      {summaryData && planningReady ? (
        <section className="inventory-kpi-grid" aria-label="Store-wide inventory status summary">
          <InventoryKpi label="Sold out" value={summaryData.inventory.outOfStockLevels} detail="tracked levels · store-wide" tone="danger" />
          <InventoryKpi label="Low stock" value={summaryData.inventory.lowStockLevels} detail={`≤ ${lowStockThreshold} · your threshold`} tone="warn" />
          <InventoryKpi label="Available" value={summaryData.inventory.available} detail="sellable units · store-wide" tone="good" />
          <InventoryKpi label="Incoming" value={summaryData.inventory.incoming} detail="units expected · store-wide" tone="info" />
          <InventoryKpi label="Locations" value={locations.data?.length ?? 0} detail={`${formatNumber(analytics?.pagination.total)} inventory items`} tone="neutral" />
        </section>
      ) : null}

      {analytics ? (
        <div className="v1-inventory-trust-banner">
          <strong>Inventory intelligence: {titleCase(analytics.inventoryMode)}</strong>
          <span>{analytics.inventoryMode === "TRUSTED" ? planningReady ? `Observed velocity and days cover are enabled. Restock lead time is ${restockLeadTimeDays} days and low stock is ≤ ${lowStockThreshold} units.` : "Observed velocity is available, but restock guidance is paused until planning settings load." : analytics.inventoryMode === "UNRELIABLE" ? "Stock is visible but excluded from inventory-aware recommendations." : "Stock is diagnostic only until inventory is marked trusted."}</span>
          <Link href="/app/settings/inventory">Change setting →</Link>
        </div>
      ) : null}

      <section className="inventory-toolbar">
        <div className="inventory-search-row">
          <div className="filter-search inventory-search"><span aria-hidden="true">⌕</span><input aria-label="Search inventory" placeholder="Search product, variant, or SKU…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <select aria-label="Location" value={locationId} onChange={(event) => setLocationId(event.target.value)}><option value="">All locations</option>{locations.data?.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select>
          <span className="filter-result-count">{formatNumber(analytics?.pagination.total)} items</span>
        </div>

        <div className="inventory-filter-row" aria-label="Inventory filters">
          <span className="filter-label">Stock</span>
          <button className={mode === "all" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setMode("all")}>All</button>
          <button className={mode === "low" ? "filter-chip active warn" : "filter-chip"} type="button" disabled={!planningReady} onClick={() => setMode("low")}>{planningReady ? `Low stock ≤ ${lowStockThreshold}` : "Low stock unavailable"}</button>
          <button className={mode === "out" ? "filter-chip active danger" : "filter-chip"} type="button" onClick={() => setMode("out")}>Sold out</button>
          <span className="filter-divider" />
          <span className="filter-label">Tracking</span>
          <button className={tracking === "all" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("all")}>All</button>
          <button className={tracking === "tracked" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("tracked")}>Tracked</button>
          <button className={tracking === "untracked" ? "filter-chip active" : "filter-chip"} type="button" onClick={() => setTracking("untracked")}>Untracked</button>
          {(mode !== "all" || tracking !== "all" || locationId || query) ? <button className="filter-clear" type="button" onClick={() => { setMode("all"); setTracking("all"); setLocationId(""); setQuery(""); }}>Clear filters</button> : null}
        </div>
      </section>

      {selectedLocation ? <StatePanel eyebrow="LOCATION VIEW" title={`Showing quantities for ${selectedLocation.name}.`} description="Stock columns and filters use this location. Replenishment planning remains store-wide because the current sales model does not attribute order velocity to an inventory location." /> : null}

      <section className="surface-card table-surface inventory-data-card">
        {inventory.loading ? <div className="surface-loading">Loading Shopify inventory…</div> : inventory.error ? <StatePanel tone="error" title="Inventory could not be loaded." description={inventory.error} action={<button className="secondary-button" onClick={() => void inventory.reload()}>Retry</button>} /> : rows.length ? (
          <div className="table-wrap">
            <table className="premium-table inventory-table">
              <thead><tr><th>Product / variant</th><th>Status</th><th>{selectedLocation ? "Location available" : "Available"}</th><th>{selectedLocation ? "Location on hand" : "On hand"}</th><th>{selectedLocation ? "Location incoming" : "Incoming"}</th><th>{selectedLocation ? "Location committed" : "Committed"}</th><th>{selectedLocation ? "Store 30d units" : "30d units"}</th><th>{selectedLocation ? "Store velocity" : "Sales velocity"}</th><th>{selectedLocation ? "Store days cover" : "Days cover"}</th><th>Restock plan</th><th>Locations</th><th /></tr></thead>
              <tbody>{rows.map((row) => {
                const locationLevel = selectedLocation ? row.locations.find((level) => level.location.id === selectedLocation.id) ?? null : null;
                const available = locationLevel?.available ?? row.available;
                const onHand = locationLevel?.onHand ?? row.onHand;
                const incoming = locationLevel?.incoming ?? row.incoming;
                const committed = locationLevel?.committed ?? row.committed;
                const state = !row.tracked ? "UNTRACKED" : available <= 0 ? "SOLD OUT" : planningReady && available <= lowStockThreshold ? "LOW STOCK" : "HEALTHY";
                const plan = restockPlan(row.available, row.unitsPerDay, row.tracked, analytics?.inventoryMode === "TRUSTED", planningReady, restockLeadTimeDays, lowStockThreshold);
                return (
                  <tr key={row.inventoryItemId}>
                    <td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(row.product.id)}><div className="product-cell inventory-product-cell"><div className="product-avatar inventory-product-avatar">{row.product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{row.product.title}</strong><span>{row.variant.displayName ?? row.variant.title} · {row.variant.sku ?? "No SKU"}</span></div></div></button></td>
                    <td><StatusBadge status={state} tone={!row.tracked ? "neutral" : available <= 0 ? "danger" : planningReady && available <= lowStockThreshold ? "warn" : "good"} /></td>
                    <td className="numeric-cell"><strong>{row.tracked ? formatNumber(available) : "—"}</strong></td>
                    <td className="numeric-cell">{row.tracked ? formatNumber(onHand) : "—"}</td>
                    <td className="numeric-cell">{row.tracked ? formatNumber(incoming) : "—"}</td>
                    <td className="numeric-cell">{row.tracked ? formatNumber(committed) : "—"}</td>
                    <td>{formatNumber(row.unitsSoldInWindow)}</td>
                    <td>{row.unitsPerDay > 0 ? `${row.unitsPerDay.toFixed(2)}/day` : "No observed sales"}</td>
                    <td>{row.daysCover == null ? "Not used" : `${row.daysCover.toFixed(1)} days`}</td>
                    <td><div className="table-primary"><strong>{plan.label}</strong><span>{plan.detail}</span></div></td>
                    <td>{selectedLocation ? locationLevel?.location.name ?? "—" : row.locations.length ? row.locations.map((level) => level.location.name).join(", ") : "—"}</td>
                    <td><button className="row-action" type="button" onClick={() => setSelectedProductId(row.product.id)}>Quick view →</button></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No inventory items match these filters." description="Clear a filter or move through the catalog to see more inventory." />}
        {analytics ? <Pagination page={analytics.pagination.page} totalPages={analytics.pagination.totalPages} total={analytics.pagination.total} onPage={setPage} /> : null}
      </section>

      <div className="data-footnote"><strong>Method:</strong> {planningReady ? `reorder point = observed units/day × ${restockLeadTimeDays} restock days + ${lowStockThreshold} safety units.` : "Restock planning is paused until your planning settings are available."} Days cover and reorder timing use current observed velocity only; they are planning context, not a demand forecast.</div>

      <ProductQuickViewDrawer productId={selectedProductId} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function restockPlan(available: number, unitsPerDay: number, tracked: boolean, trusted: boolean, settingsReady: boolean, leadTimeDays: number, lowStockThreshold: number) {
  if (!tracked) return { label: "Planning unavailable", detail: "Shopify does not track inventory for this variant." };
  if (!settingsReady) return { label: "Planning unavailable", detail: "Load planning settings before calculating a reorder point." };
  if (!trusted) return { label: "Planning off", detail: "Mark inventory trusted to use lead-time planning." };
  if (unitsPerDay <= 0) return { label: available <= lowStockThreshold ? "Low stock" : "No velocity", detail: `Threshold ${lowStockThreshold} units · no observed depletion.` };
  const reorderPoint = Math.ceil(unitsPerDay * leadTimeDays + lowStockThreshold);
  if (available <= reorderPoint) return { label: "Restock now", detail: `Current stock is at or below the ${formatNumber(reorderPoint)}-unit reorder point.` };
  const daysUntilOrder = Math.max(0, Math.floor((available - reorderPoint) / unitsPerDay));
  return { label: `Order in ~${daysUntilOrder}d`, detail: `Reorder point ${formatNumber(reorderPoint)} units.` };
}

function InventoryKpi({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "danger" | "warn" | "good" | "info" | "neutral" }) {
  return <article className={`inventory-kpi inventory-kpi-${tone}`}><div className="inventory-kpi-label"><span>{label}</span><i aria-hidden="true">i</i></div><div className="inventory-kpi-value"><strong>{formatNumber(value)}</strong><small>{detail}</small></div><div className="inventory-kpi-accent"><i /></div></article>;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} inventory items · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}
