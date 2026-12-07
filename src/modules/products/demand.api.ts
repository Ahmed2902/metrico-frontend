import { api } from "@/shared/lib/api";
import type { InventoryItem, StockState } from "./inventory.api";

/* Demand and velocity (backend AHM-197): /v1/stores/:storeId/inventory/demand. Units ordered over 7, 28 and 90 days (windows end yesterday),
   and units per day over the days the variant could be bought: out-of-stock days are left out so a stock-out does not look like low demand.
   unitsPerDay null is Unknown. refusedUnits null means no courier is connected: "needs a courier", never 0. Seasonality is the merchant's own
   Business Brain calendar, as context only. */

export type DemandWindow = "7" | "28" | "90";
export const DEMAND_WINDOWS: DemandWindow[] = ["7", "28", "90"];
export type VelocityState = "KNOWN" | "PARTIAL" | "STOCK_UNKNOWN" | "NO_DAYS_IN_STOCK";
export type DayStockStatus = "IN_STOCK" | "OUT_OF_STOCK" | "UNKNOWN" | "UNTRACKED";
export type WindowDemand = { days: number; from: string; to: string; units: number; refundedUnits: number; refusedUnits: number | null };
export type Velocity = { days: number; unitsPerDay: number | null; unitsCounted: number; daysCounted: number; daysOutOfStock: number; daysUnknown: number; state: VelocityState; reason: string | null };
export type DemandDay = { date: string; units: number; refundedUnits: number; refusedUnits: number | null; stock: DayStockStatus; available: number | null };
export type DemandItem = Pick<InventoryItem, "variantId" | "product" | "variant" | "tracked"> & {
  stock: { state: StockState; reason: string | null; counted: InventoryItem["stock"]["counted"]; oversold: boolean };
  demand: Record<DemandWindow, WindowDemand>;
  velocity: Record<DemandWindow, Velocity>;
  daily?: DemandDay[];
};
export type SeasonEntry = { id: string; name: string; startDate: string; endDate: string; expectedEffect: string | null; timing: "PAST" | "ACTIVE" | "UPCOMING" };
type Common = {
  contractVersion: string;
  range: { from: string; to: string; timezone: string; windows: number[] };
  courier: { connected: boolean; mode: "NO_COURIER" | "COURIER_CONNECTED"; note: string };
  seasonality: { label: string; items: SeasonEntry[] };
  pagination: { page: number; limit: number; total: number };
  notes: string[];
};
export type DemandList = Common & { items: DemandItem[] };
export type DemandDetail = Common & { item: DemandItem & { daily: DemandDay[] } };

export type DemandSort = "units28_desc" | "units90_desc" | "title";
export type DemandQuery = { page?: number; limit?: number; search?: string; sort?: DemandSort; includeNoDemand?: boolean };

const base = (storeId: string) => `/v1/stores/${storeId}/inventory/demand`;
function qs(q: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
export const getDemand = (storeId: string, q: DemandQuery = {}) => api<DemandList>(`${base(storeId)}${qs({ page: q.page, limit: q.limit, search: q.search?.trim() || undefined, sort: q.sort, includeNoDemand: q.includeNoDemand ? true : undefined })}`);
export const getDemandItem = (storeId: string, variantId: string) => api<DemandDetail>(`${base(storeId)}/${encodeURIComponent(variantId)}`);
