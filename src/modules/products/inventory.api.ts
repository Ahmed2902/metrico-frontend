import { api } from "@/shared/lib/api";

/* Inventory (backend AHM-196): /v1/stores/:storeId/inventory. One stock truth per variant over the locations that count.
   Stock Shopify does not track, or that is only at locations that do not count, is Unknown with a reason: never 0. A real 0 is 0.
   Available can be negative (oversold): it is shown, not hidden. */

export type StockState = "KNOWN" | "UNTRACKED" | "NO_COUNTED_LOCATION";
export type Quantities = { onHand: number; available: number; committed: number; incoming: number };
export type VariantStock = { state: StockState; reason: string | null; counted: Quantities | null; excluded: Quantities | null; oversold: boolean; locationsCounted: number; lastUpdatedAt: string | null };
export type LocationSource = "MERCHANT" | "SHOPIFY" | "ONLY_LOCATION" | "UNDECIDED" | "INACTIVE";
export type StockLocation = { id: string; name: string; counts: boolean; source: LocationSource; needsReview: boolean; reason: string };
export type VariantLocationStock = { locationId: string; name: string; counted: boolean } & Quantities;
export type InventoryItem = {
  variantId: string; inventoryItemId?: string;
  product: { id: string; title: string; status: string; /** Main picture from Shopify; null when it has none. Absent on an older backend. */ imageUrl?: string | null };
  variant: { title: string | null; displayName: string | null; sku: string | null };
  tracked: boolean; stock: VariantStock; byLocation: VariantLocationStock[];
};
export type InventorySummary = {
  variants: number; byState: Record<StockState, number>;
  known: { variants: number; available: number; onHand: number; committed: number; incoming: number; oversoldVariants: number };
  locationsNeedingReview: number;
};
export type InventoryList = { contractVersion: string; summary: InventorySummary; locations: StockLocation[]; items: InventoryItem[]; pagination: { page: number; limit: number; total: number }; notes: string[] };
export type StockDay = { date: string; onHand: number | null; available: number | null; committed: number | null; incoming: number | null; locationsObserved: number };
export type InventoryDetail = InventoryItem & {
  contractVersion: string; range: { from: string; to: string; timezone: string; days: number };
  history: { state: "AVAILABLE" | "UNTRACKED"; note: string; days: StockDay[] };
  locations: StockLocation[]; notes: string[];
};
export type LocationsResponse = { contractVersion: string; locations: StockLocation[]; notes: string[] };

export type InventorySort = "title" | "available_asc" | "available_desc" | "onHand_desc";
export type InventoryQuery = { page?: number; limit?: number; search?: string; state?: StockState | ""; sort?: InventorySort };

const base = (storeId: string) => `/v1/stores/${storeId}/inventory`;
function qs(q: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const getInventory = (storeId: string, q: InventoryQuery = {}) => api<InventoryList>(`${base(storeId)}${qs({ page: q.page, limit: q.limit, search: q.search?.trim() || undefined, state: q.state || undefined, sort: q.sort })}`);
export const getInventoryItem = (storeId: string, variantId: string, days = 30) => api<InventoryDetail>(`${base(storeId)}/${encodeURIComponent(variantId)}${qs({ days })}`);
export const getInventoryLocations = (storeId: string) => api<LocationsResponse>(`${base(storeId)}/locations`);
/** The merchant's choice for one location. null goes back to following Shopify. Owners and admins only. */
export const setLocationCounts = (storeId: string, locationId: string, countsTowardStock: boolean | null) =>
  api<LocationsResponse>(`${base(storeId)}/locations/${encodeURIComponent(locationId)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ countsTowardStock }) });
