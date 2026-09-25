"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getInventoryAnalytics } from "@/modules/analytics/analytics.api";
import type { InventoryAnalyticsList } from "@/modules/analytics/analytics.types";
import { getInventoryPlanningSettings } from "@/modules/intelligence/intelligence.api";
import { ProductQuickViewDrawer } from "@/modules/products/components/ProductQuickViewDrawer";
import { useSession } from "@/modules/session/SessionProvider";
import { useShopifyResource } from "@/modules/shopify/hooks/useShopifyResource";
import type { LocationRow, ShopifySummary } from "@/modules/shopify/shopify.types";
import {
  AnalyticsPeriodSelect,
  analyticsPeriodLabel,
  analyticsPeriodPreset,
  analyticsPeriodRangeKey,
  type AnalyticsPeriodSelection,
} from "@/shared/components/analytics/AnalyticsPeriodSelect";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { StatePanel } from "@/shared/components/ui/StatePanel";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { useApiResource } from "@/shared/hooks/useApiResource";
import { formatNumber, titleCase } from "@/shared/lib/format";

const PAGE_SIZE = 100;
const DEFAULT_LOW_STOCK_THRESHOLD = 5;
const DEFAULT_RESTOCK_LEAD_TIME_DAYS = 14;
const OVERSTOCK_DAYS_COVER = 90;

type InventoryRow = InventoryAnalyticsList["items"][number];
type InventoryState = "SOLD_OUT" | "STOCKOUT_RISK" | "HEALTHY" | "OVERSTOCKED" | "DEAD_STOCK" | "UNTRACKED";
type StateFilter = "ALL" | InventoryState;
type ColumnKey = "stock" | "available" | "incoming" | "stockout" | "reorder" | "velocity" | "locations";

const DEFAULT_COLUMNS: Record<ColumnKey, boolean> = {
  stock: true,
  available: true,
  incoming: true,
  stockout: true,
  reorder: true,
  velocity: true,
  locations: true,
};

export function InventoryScreen() {
  const { store } = useSession();
  const storeId = store?.id ?? null;
  const connected = store?.shopifyConnection?.status === "ACTIVE";
  const timeZone = store?.ianaTimezone ?? "UTC";
  const [period, setPeriod] = useState<AnalyticsPeriodSelection>(() => analyticsPeriodPreset("LAST_30", timeZone));
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [tracking, setTracking] = useState<"all" | "tracked" | "untracked">("all");
  const [locationId, setLocationId] = useState("");
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const periodKey = analyticsPeriodRangeKey(period);

  const inventory = useApiResource(
    storeId ? `inventory-analytics:${storeId}:${periodKey}:${page}` : null,
    () => getInventoryAnalytics(storeId!, { ...period.range, page, limit: PAGE_SIZE }),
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
  const analytics = inventory.data;
  const trusted = analytics?.inventoryMode === "TRUSTED";

  const stateById = useMemo(() => new Map((analytics?.items ?? []).map((row) => [
    row.inventoryItemId,
    inventoryState(row, Boolean(trusted), planningReady, restockLeadTimeDays, lowStockThreshold),
  ])), [analytics?.items, lowStockThreshold, planningReady, restockLeadTimeDays, trusted]);

  const stateCounts = useMemo(() => {
    const result: Record<Exclude<InventoryState, "UNTRACKED">, number> = {
      SOLD_OUT: 0,
      STOCKOUT_RISK: 0,
      HEALTHY: 0,
      OVERSTOCKED: 0,
      DEAD_STOCK: 0,
    };
    for (const state of stateById.values()) {
      if (state !== "UNTRACKED") result[state] += 1;
    }
    return result;
  }, [stateById]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (analytics?.items ?? []).filter((row) => {
      const locationLevel = locationId ? row.locations.find((level) => level.location.id === locationId) : null;
      if (tracking === "tracked" && !row.tracked) return false;
      if (tracking === "untracked" && row.tracked) return false;
      if (locationId && !locationLevel) return false;
      if (stateFilter !== "ALL" && stateById.get(row.inventoryItemId) !== stateFilter) return false;
      if (!needle) return true;
      return `${row.product.title} ${row.variant.title} ${row.variant.displayName ?? ""} ${row.variant.sku ?? ""}`.toLowerCase().includes(needle);
    });
  }, [analytics?.items, locationId, query, stateById, stateFilter, tracking]);

  if (!connected) {
    return <div className="feature-page"><PageHeader eyebrow="Inventory" title="Inventory" description="Know what is sold out, what is running low, and when current observed sales velocity suggests reordering." /><StatePanel title="Connect Shopify to load inventory." action={<Link className="primary-button" href="/app/integrations">Connect Shopify</Link>} /></div>;
  }

  const summaryData = summary.data;
  const selectedLocation = locationId ? locations.data?.find((location) => location.id === locationId) ?? null : null;
  const periodLabel = analyticsPeriodLabel(period);
  const untrackedCount = [...stateById.values()].filter((state) => state === "UNTRACKED").length;

  function clearFilters() {
    setStateFilter("ALL");
    setTracking("all");
    setLocationId("");
    setQuery("");
  }

  function exportCurrentPage() {
    if (!analytics) return;
    const header = ["Product", "Variant", "SKU", "State", "Location scope", "On hand", "Available", "Incoming", "Estimated stockout", "Units sold", "Units/day", "Days cover", "Reorder suggestion"];
    const values = rows.map((row) => {
      const locationLevel = selectedLocation ? row.locations.find((level) => level.location.id === selectedLocation.id) ?? null : null;
      const onHand = locationLevel?.onHand ?? row.onHand;
      const available = locationLevel?.available ?? row.available;
      const incoming = locationLevel?.incoming ?? row.incoming;
      const plan = restockPlan(row.available, row.unitsPerDay, row.tracked, Boolean(trusted), planningReady, restockLeadTimeDays, lowStockThreshold);
      return [row.product.title, row.variant.displayName ?? row.variant.title, row.variant.sku ?? "", stateLabel(stateById.get(row.inventoryItemId) ?? "UNTRACKED"), selectedLocation?.name ?? "All locations", onHand, available, incoming, estimatedStockout(row, Boolean(trusted)), row.unitsSoldInWindow, row.unitsPerDay, row.daysCover ?? "", `${plan.label}: ${plan.detail}`];
    });
    const csv = [header, ...values].map((line) => line.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stride-inventory-${analytics.window.current.from}-${analytics.window.current.to}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="feature-page inventory-page">
      <PageHeader
        eyebrow="Inventory"
        title="Inventory"
        description="Current Shopify stock, observed sales velocity, depletion risk and transparent reorder context."
        actions={<><AnalyticsPeriodSelect value={period} timeZone={timeZone} disabled={inventory.loading} onChange={(next) => { setPeriod(next); setPage(1); }} /><Link className="secondary-button" href="/app/settings/inventory">Inventory settings</Link><button className="secondary-button" type="button" onClick={() => void Promise.all([inventory.reload(), planning.reload(), summary.reload()])}>Refresh</button></>}
      />

      {planning.error ? <StatePanel tone="error" eyebrow="PLANNING SETTINGS" title="Inventory planning settings could not be loaded." description="Restock guidance and threshold-based risk are paused until your configured settings are available." action={<button className="secondary-button" type="button" onClick={() => void planning.reload()}>Retry planning settings</button>} /> : null}

      {analytics ? (
        <>
          <section className="inventory-kpi-grid" aria-label="Inventory state summary for loaded page">
            <InventoryKpi label="Sold out" value={stateCounts.SOLD_OUT} detail="loaded page" tone="danger" />
            <InventoryKpi label="Stockout risk" value={stateCounts.STOCKOUT_RISK} detail={`≤ ${lowStockThreshold} units or ≤ ${restockLeadTimeDays}d cover`} tone="warn" />
            <InventoryKpi label="Healthy" value={stateCounts.HEALTHY} detail="loaded page" tone="good" />
            <InventoryKpi label="Overstocked" value={stateCounts.OVERSTOCKED} detail={`> ${OVERSTOCK_DAYS_COVER}d cover · loaded page`} tone="info" />
            <InventoryKpi label="Dead stock" value={stateCounts.DEAD_STOCK} detail={`no sales in ${periodLabel.toLowerCase()} · loaded page`} tone="neutral" />
          </section>

          <section className="v1-context-bar">
            <div className="v1-context-main"><strong>{periodLabel}</strong><span>{analytics.window.current.from} → {analytics.window.current.to} · {formatNumber(analytics.pagination.total)} inventory items</span></div>
            <div className="v1-context-caveat"><span>Store-wide snapshot</span><strong>{summaryData ? `${formatNumber(summaryData.inventory.available)} available · ${formatNumber(summaryData.inventory.incoming)} incoming` : "Loading current Shopify totals…"}</strong></div>
          </section>

          <div className="v1-inventory-trust-banner">
            <strong>Inventory intelligence: {titleCase(analytics.inventoryMode)}</strong>
            <span>{analytics.inventoryMode === "TRUSTED" ? planningReady ? `Stockout estimates use current observed velocity. Restock lead time is ${restockLeadTimeDays} days; low stock is ≤ ${lowStockThreshold} units.` : "Observed velocity is available, but restock guidance is paused until planning settings load." : analytics.inventoryMode === "UNRELIABLE" ? "Current stock is visible, but velocity-based risk and reorder estimates are disabled because inventory is marked unreliable." : "Stock is diagnostic until inventory is marked trusted. Threshold-based low-stock risk remains visible when planning settings are available."}</span>
            <Link href="/app/settings/inventory">Change setting →</Link>
          </div>
        </>
      ) : null}

      <section className="operating-toolbar" aria-label="Inventory controls">
        <div className="operating-toolbar-group">
          <div className="filter-search inventory-search"><span aria-hidden="true">⌕</span><input aria-label="Search inventory" placeholder="Search product, variant, or SKU…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <select aria-label="Location" value={locationId} onChange={(event) => setLocationId(event.target.value)}><option value="">All locations</option>{locations.data?.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select>
          <select aria-label="Inventory state" value={stateFilter} onChange={(event) => setStateFilter(event.target.value as StateFilter)}><option value="ALL">All states</option><option value="SOLD_OUT">Sold out</option><option value="STOCKOUT_RISK">Stockout risk</option><option value="HEALTHY">Healthy</option><option value="OVERSTOCKED">Overstocked</option><option value="DEAD_STOCK">Dead stock</option><option value="UNTRACKED">Untracked</option></select>
          <select aria-label="Inventory tracking" value={tracking} onChange={(event) => setTracking(event.target.value as "all" | "tracked" | "untracked")}><option value="all">All tracking</option><option value="tracked">Tracked</option><option value="untracked">Untracked</option></select>
          {(stateFilter !== "ALL" || tracking !== "all" || locationId || query) ? <button className="filter-clear" type="button" onClick={clearFilters}>Clear filters</button> : null}
        </div>
        <div className="operating-toolbar-group">
          <span className="filter-result-count">{formatNumber(rows.length)} shown · {untrackedCount ? `${formatNumber(untrackedCount)} untracked on page` : "all loaded items tracked"}</span>
          <details className="table-options"><summary>Columns</summary><div className="table-options-menu">{(Object.keys(columns) as ColumnKey[]).map((key) => <label key={key}><input type="checkbox" checked={columns[key]} onChange={() => setColumns((current) => ({ ...current, [key]: !current[key] }))} />{columnLabel(key)}</label>)}</div></details>
          <button className="secondary-button" type="button" disabled={!analytics} onClick={exportCurrentPage}>Export CSV</button>
        </div>
      </section>

      {selectedLocation ? <StatePanel eyebrow="LOCATION VIEW" title={`Showing current stock for ${selectedLocation.name}.`} description="Stock quantity columns use this location. Status, velocity, depletion timing and reorder guidance remain store-wide because the current sales model does not attribute order velocity to one inventory location." /> : null}

      <section className="surface-card table-surface inventory-data-card">
        {inventory.loading && !analytics ? <div className="surface-loading">Loading Shopify inventory…</div> : inventory.error ? <StatePanel tone="error" title="Inventory could not be loaded." description={inventory.error} action={<button className="secondary-button" onClick={() => void inventory.reload()}>Retry</button>} /> : rows.length ? (
          <div className="table-wrap">
            <table className="premium-table inventory-table">
              <thead><tr><th>Product / variant</th><th>Inventory status</th>{columns.stock ? <th>{selectedLocation ? "Location stock" : "Stock"}</th> : null}{columns.available ? <th>{selectedLocation ? "Location available" : "Available"}</th> : null}{columns.incoming ? <th>{selectedLocation ? "Location incoming" : "Incoming"}</th> : null}{columns.stockout ? <th>Estimated stockout</th> : null}{columns.reorder ? <th>Reorder suggestion</th> : null}{columns.velocity ? <th>Days cover / velocity</th> : null}{columns.locations ? <th>Locations</th> : null}<th /></tr></thead>
              <tbody>{rows.map((row) => {
                const locationLevel = selectedLocation ? row.locations.find((level) => level.location.id === selectedLocation.id) ?? null : null;
                const available = locationLevel?.available ?? row.available;
                const onHand = locationLevel?.onHand ?? row.onHand;
                const incoming = locationLevel?.incoming ?? row.incoming;
                const state = stateById.get(row.inventoryItemId) ?? "UNTRACKED";
                const plan = restockPlan(row.available, row.unitsPerDay, row.tracked, Boolean(trusted), planningReady, restockLeadTimeDays, lowStockThreshold);
                return (
                  <tr key={row.inventoryItemId}>
                    <td><button className="product-row-button" type="button" onClick={() => setSelectedProductId(row.product.id)}><div className="product-cell inventory-product-cell"><div className="product-avatar inventory-product-avatar">{row.product.title.slice(0, 1).toUpperCase()}</div><div className="table-primary"><strong>{row.product.title}</strong><span>{row.variant.displayName ?? row.variant.title} · {row.variant.sku ?? "No SKU"}</span></div></div></button></td>
                    <td><div className="table-primary"><StatusBadge status={stateLabel(state).toUpperCase()} tone={stateTone(state)} /><span>{stateDetail(row, state, lowStockThreshold, restockLeadTimeDays)}</span></div></td>
                    {columns.stock ? <td className="numeric-cell"><strong>{row.tracked ? formatNumber(onHand) : "—"}</strong><small>{row.tracked ? `${formatNumber(locationLevel?.committed ?? row.committed)} committed` : "untracked"}</small></td> : null}
                    {columns.available ? <td className="numeric-cell"><strong>{row.tracked ? formatNumber(available) : "—"}</strong></td> : null}
                    {columns.incoming ? <td className="numeric-cell">{row.tracked ? formatNumber(incoming) : "—"}</td> : null}
                    {columns.stockout ? <td><div className="table-primary"><strong>{estimatedStockout(row, Boolean(trusted))}</strong><span>{trusted ? "at observed velocity" : "trust inventory to estimate"}</span></div></td> : null}
                    {columns.reorder ? <td><div className="table-primary"><strong>{plan.label}</strong><span>{plan.detail}</span></div></td> : null}
                    {columns.velocity ? <td><div className="table-primary"><strong>{row.daysCover == null ? "—" : `${row.daysCover.toFixed(1)} days cover`}</strong><span>{row.unitsPerDay > 0 ? `${row.unitsPerDay.toFixed(2)} units/day · ${formatNumber(row.unitsSoldInWindow)} sold` : `No observed sales · ${periodLabel}`}</span></div></td> : null}
                    {columns.locations ? <td>{selectedLocation ? locationLevel?.location.name ?? "—" : row.locations.length ? row.locations.map((level) => level.location.name).join(", ") : "—"}</td> : null}
                    <td><button className="row-action" type="button" onClick={() => setSelectedProductId(row.product.id)}>Quick view →</button></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        ) : <StatePanel title="No inventory items match these filters." description="Clear a filter or move through the catalog to see more inventory." />}
        {analytics ? <Pagination page={analytics.pagination.page} totalPages={analytics.pagination.totalPages} total={analytics.pagination.total} onPage={setPage} /> : null}
      </section>

      <div className="data-footnote"><strong>Method:</strong> {planningReady ? `reorder point = observed units/day × ${restockLeadTimeDays} restock days + ${lowStockThreshold} safety units.` : "Restock planning is paused until your planning settings are available."} Stockout timing is a straight-line depletion estimate from observed velocity, not a demand forecast. “Dead stock” means tracked stock with zero observed sales in the selected window. “Overstocked” means more than {OVERSTOCK_DAYS_COVER} days cover at current observed velocity.</div>

      <ProductQuickViewDrawer productId={selectedProductId} range={period.range} onClose={() => setSelectedProductId(null)} />
    </div>
  );
}

function inventoryState(row: InventoryRow, trusted: boolean, settingsReady: boolean, leadTimeDays: number, lowStockThreshold: number): InventoryState {
  if (!row.tracked) return "UNTRACKED";
  if (row.available <= 0) return "SOLD_OUT";
  if (row.unitsSoldInWindow === 0) return "DEAD_STOCK";
  if ((settingsReady && row.available <= lowStockThreshold) || (trusted && row.daysCover != null && row.daysCover <= leadTimeDays)) return "STOCKOUT_RISK";
  if (trusted && row.daysCover != null && row.daysCover > OVERSTOCK_DAYS_COVER) return "OVERSTOCKED";
  return "HEALTHY";
}

function stateLabel(state: InventoryState) {
  return ({ SOLD_OUT: "Sold out", STOCKOUT_RISK: "Stockout risk", HEALTHY: "Healthy", OVERSTOCKED: "Overstocked", DEAD_STOCK: "Dead stock", UNTRACKED: "Untracked" } as Record<InventoryState, string>)[state];
}

function stateTone(state: InventoryState): "danger" | "warn" | "good" | "info" | "neutral" {
  if (state === "SOLD_OUT") return "danger";
  if (state === "STOCKOUT_RISK") return "warn";
  if (state === "HEALTHY") return "good";
  if (state === "OVERSTOCKED") return "info";
  return "neutral";
}

function stateDetail(row: InventoryRow, state: InventoryState, lowStockThreshold: number, leadTimeDays: number) {
  if (state === "SOLD_OUT") return "no available stock";
  if (state === "DEAD_STOCK") return "tracked stock with no observed sales";
  if (state === "OVERSTOCKED") return `more than ${OVERSTOCK_DAYS_COVER} days cover`;
  if (state === "STOCKOUT_RISK") return row.available <= lowStockThreshold ? `at/below ${lowStockThreshold}-unit threshold` : `within ${leadTimeDays}-day lead time`;
  if (state === "UNTRACKED") return "Shopify inventory tracking is off";
  return "no current stock warning";
}

function estimatedStockout(row: InventoryRow, trusted: boolean) {
  if (!row.tracked) return "Not tracked";
  if (row.available <= 0) return "Now";
  if (!trusted) return "Not estimated";
  if (row.unitsPerDay <= 0 || row.daysCover == null) return "No observed depletion";
  return `~${row.daysCover.toFixed(row.daysCover < 10 ? 1 : 0)} days`;
}

function restockPlan(available: number, unitsPerDay: number, tracked: boolean, trusted: boolean, settingsReady: boolean, leadTimeDays: number, lowStockThreshold: number) {
  if (!tracked) return { label: "Planning unavailable", detail: "Shopify does not track inventory for this variant." };
  if (!settingsReady) return { label: "Planning unavailable", detail: "Load planning settings before calculating a reorder point." };
  if (available <= 0) return { label: "Restock now", detail: "Variant is currently sold out." };
  if (!trusted) return available <= lowStockThreshold ? { label: "Review now", detail: `Current stock is at/below your ${lowStockThreshold}-unit threshold.` } : { label: "Planning off", detail: "Mark inventory trusted to use velocity-based lead-time planning." };
  if (unitsPerDay <= 0) return { label: available <= lowStockThreshold ? "Review now" : "No observed demand", detail: `No depletion observed; threshold is ${lowStockThreshold} units.` };
  const reorderPoint = Math.ceil(unitsPerDay * leadTimeDays + lowStockThreshold);
  if (available <= reorderPoint) return { label: "Restock now", detail: `At/below the ${formatNumber(reorderPoint)}-unit reorder point.` };
  const daysUntilOrder = Math.max(0, Math.floor((available - reorderPoint) / unitsPerDay));
  return { label: `Order in ~${daysUntilOrder}d`, detail: `Reorder point ${formatNumber(reorderPoint)} units.` };
}

function columnLabel(key: ColumnKey) {
  return ({ stock: "Stock / committed", available: "Available", incoming: "Incoming", stockout: "Estimated stockout", reorder: "Reorder suggestion", velocity: "Days cover / velocity", locations: "Locations" } as Record<ColumnKey, string>)[key];
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function InventoryKpi({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "danger" | "warn" | "good" | "info" | "neutral" }) {
  return <article className={`inventory-kpi inventory-kpi-${tone}`}><div className="inventory-kpi-label"><span>{label}</span><i aria-hidden="true">i</i></div><div className="inventory-kpi-value"><strong>{formatNumber(value)}</strong><small>{detail}</small></div><div className="inventory-kpi-accent"><i /></div></article>;
}

function Pagination({ page, totalPages, total, onPage }: { page: number; totalPages: number; total: number; onPage(page: number): void }) {
  return <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-sm opacity-70">{formatNumber(total)} inventory items · page {page}{totalPages ? ` of ${totalPages}` : ""}</span><div className="flex gap-2"><button className="secondary-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button><button className="secondary-button" type="button" disabled={!totalPages || page >= totalPages} onClick={() => onPage(page + 1)}>Next</button></div></div>;
}