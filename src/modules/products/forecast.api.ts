import { api } from "@/shared/lib/api";
import type { InventoryItem } from "./inventory.api";
import type { PlanningSource } from "./planning.api";
import type { SeasonEntry, VelocityState } from "./demand.api";

/* Stock-out and reorder forecast (backend AHM-199): /v1/stores/:storeId/inventory/forecast. Built on demand velocity (stock-out days left out) and
   the lead time and safety buffer that apply to each variant. A number that cannot be worked out is null with a reason: Unknown, never 0.
   NO_DEMAND has no stock-out date (it is not infinite cover). Confidence is a level with reasons, not a probability. Seasonality is the
   merchant's own calendar as context: there is no seasonal model. */

export type ForecastState = "FORECAST" | "OUT_OF_STOCK" | "NO_DEMAND" | "NOT_ENOUGH_HISTORY" | "NO_FORECAST";
export type ReorderStatus = "REORDER_NOW" | "REORDER_SOON" | "OK";
export type ForecastFilter = "ALL" | ReorderStatus | Exclude<ForecastState, "FORECAST">;
export type ForecastSort = "urgency" | "days_of_cover_asc" | "units28_desc" | "title";
export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export type Forecast = {
  state: ForecastState; reason: string | null; status: ReorderStatus | null;
  stock: { available: number; incoming: number; position: number } | null;
  unitsPerDay: number | null; daysOfCover: number | null; daysOfCoverWithIncoming: number | null;
  stockOutDate: string | null; stockOutDateWithIncoming: string | null;
  reorderPoint: number | null; daysUntilReorder: number | null; reorderDate: string | null;
  /** Stock runs out before a reorder placed today could arrive. */
  stockOutBeforeRestock: boolean | null;
  planning: { leadTimeDays: number; safetyBufferDays: number; coverDays: number; merchantConfirmed: boolean };
  confidence: { level: ConfidenceLevel; reasons: string[] } | null;
  variability: { weeks: number; weeklyCv: number | null };
  velocityState: VelocityState;
};
export type ForecastItem = Pick<InventoryItem, "variantId" | "product" | "variant"> & {
  supplier: string | null;
  planningSources: { leadTimeDays: PlanningSource; safetyBufferDays: PlanningSource; supplierName: PlanningSource };
  unitsLast28: number; forecast: Forecast;
};
export type StoredDay = { date: string; state: ForecastState; status: ReorderStatus | null; available: number | null; incoming: number | null; unitsPerDay: number | null; daysOfCover: number | null; reorderPoint: number | null; stockOutDate: string | null; reorderDate: string | null; leadTimeDays: number | null; safetyBufferDays: number | null; confidence: string | null };
type Envelope = {
  contractVersion: string;
  asOf: { date: string; timezone: string; demandWindow: { from: string; to: string; days: number } };
  thresholds: { minHistoryDays: number; reorderSoonDays: number; velocityWindows: number[] };
  seasonality: { label: string; items: SeasonEntry[] };
  notes: string[];
};
export type ForecastList = Envelope & {
  counts: { total: number; byState: Partial<Record<ForecastState, number>>; byStatus: Partial<Record<ReorderStatus, number>> };
  items: ForecastItem[]; pagination: { page: number; limit: number; total: number };
  truncated?: { shown: number; total: number; hint: string };
  stored: { date: string; capturedAt: string } | null;
};
export type ForecastDetail = Envelope & { item: ForecastItem; history: { note: string; days: StoredDay[] } };

export type ForecastQuery = { page?: number; limit?: number; search?: string; status?: ForecastFilter; sort?: ForecastSort; includeNoDemand?: boolean };
const base = (storeId: string) => `/v1/stores/${storeId}/inventory/forecast`;
function qs(q: Record<string, string | number | boolean | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
export const getForecast = (storeId: string, q: ForecastQuery = {}) => api<ForecastList>(`${base(storeId)}${qs({ page: q.page, limit: q.limit, search: q.search?.trim() || undefined, status: q.status && q.status !== "ALL" ? q.status : undefined, sort: q.sort, includeNoDemand: q.includeNoDemand ? true : undefined })}`);
export const getForecastItem = (storeId: string, variantId: string) => api<ForecastDetail>(`${base(storeId)}/${encodeURIComponent(variantId)}`);
