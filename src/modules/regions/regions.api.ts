import { api } from "@/shared/lib/api";

/* Delivery regions (backend AHM-192): one hierarchy so Ads, Money, Delivery and Customers group by the same regions.
   Region capture from Shopify is opt-in and off by default, so many orders have no region. They are never guessed. */

export const UNKNOWN_REGION = "Unknown region";

export type RegionSummaryRow = { key: string | null; name: string; nameAr: string | null; orders: number };
export type RegionSummary = {
  range: { from: string; to: string; timezone: string };
  orders: number;
  regions: RegionSummaryRow[];
  /** Orders with no matched region. notSynced is how many of them were never given a region at all. */
  unknownRegion: { name: string; orders: number; notSynced: number };
};
export type RegionHierarchy = unknown;

export const getRegionHierarchy = (storeId: string) => api<RegionHierarchy>(`/v1/stores/${storeId}/regions/hierarchy`);
export const getRegionSummary = (storeId: string, range: { from?: string; to?: string; days?: number } = {}) => {
  const q = new URLSearchParams();
  if (range.from && range.to) { q.set("from", range.from); q.set("to", range.to); } else if (range.days) q.set("days", String(range.days));
  const s = q.toString();
  return api<RegionSummary>(`/v1/stores/${storeId}/regions/summary${s ? `?${s}` : ""}`);
};

/** Rows for a region table or bars: matched regions by orders, then Unknown region last with the not-synced gap spelled out. */
export function regionRows(summary: RegionSummary) {
  const rows = summary.regions.map((r) => ({ key: r.key, name: r.name, orders: r.orders, unknown: false, note: null as string | null }));
  const u = summary.unknownRegion;
  if (u.orders > 0) {
    rows.push({ key: null, name: u.name || UNKNOWN_REGION, orders: u.orders, unknown: true, note: u.notSynced > 0 ? `${u.notSynced} of these orders were never given a region. Turn on region capture and re-sync to fill them in.` : null });
  }
  return rows;
}
