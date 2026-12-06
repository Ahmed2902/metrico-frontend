import type { ConfidenceLevel, Forecast, ForecastState, ReorderStatus } from "./forecast.api";

/* Words and formatting for the stock-out and reorder forecast. Pure functions. Unknown is never 0. */

export const STATUS: Record<ReorderStatus, { label: string; tone: "danger" | "warning" | "success" }> = {
  REORDER_NOW: { label: "Reorder now", tone: "danger" },
  REORDER_SOON: { label: "Reorder soon", tone: "warning" },
  OK: { label: "OK", tone: "success" },
};
export const STATE: Record<ForecastState, { label: string; tone: "danger" | "neutral" | "warning" | "success" }> = {
  FORECAST: { label: "Forecast", tone: "success" },
  OUT_OF_STOCK: { label: "Out of stock", tone: "danger" },
  NO_DEMAND: { label: "No sales", tone: "neutral" },
  NOT_ENOUGH_HISTORY: { label: "Not enough history", tone: "neutral" },
  NO_FORECAST: { label: "No forecast", tone: "neutral" },
};
export const CONFIDENCE: Record<ConfidenceLevel, { label: string; tone: "success" | "warning" | "danger" }> = { HIGH: { label: "High confidence", tone: "success" }, MEDIUM: { label: "Medium confidence", tone: "warning" }, LOW: { label: "Low confidence", tone: "danger" } };

/** The badge for a row: the reorder status when there is one, otherwise why there is no forecast. */
export const rowBadge = (f: Pick<Forecast, "state" | "status">) => (f.status ? STATUS[f.status] : STATE[f.state]);

export const days = (n: number | null) => (n === null ? "Unknown" : `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${n === 1 ? "day" : "days"}`);
export const units = (n: number | null) => (n === null ? "Unknown" : n.toLocaleString("en-US", { maximumFractionDigits: 0 }));
export const perDay = (n: number | null) => (n === null ? "Unknown" : `${n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 2 : 1 })}/day`);

/** A date, or a reason. NO_DEMAND has no stock-out date: it is not infinite cover. */
export function noDateText(f: Pick<Forecast, "state">): string {
  return f.state === "NO_DEMAND" ? "No sales, so no stock-out date" : f.state === "OUT_OF_STOCK" ? "Out of stock now" : "Unknown";
}

export const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "ALL", label: "All" }, { value: "REORDER_NOW", label: "Reorder now" }, { value: "REORDER_SOON", label: "Reorder soon" }, { value: "OK", label: "OK" },
  { value: "OUT_OF_STOCK", label: "Out of stock" }, { value: "NOT_ENOUGH_HISTORY", label: "Not enough history" }, { value: "NO_DEMAND", label: "No sales" }, { value: "NO_FORECAST", label: "No forecast" },
];
/** How many items a status chip stands for, from the server's counts. */
export const filterCount = (counts: { byState: Partial<Record<string, number>>; byStatus: Partial<Record<string, number>>; total: number }, value: string): number | null =>
  value === "ALL" ? counts.total : (counts.byStatus[value] ?? counts.byState[value] ?? 0);

export const startingValuesNote = "Using Metrico starting values: set your own lead time.";
export const SOURCE_BADGE = { VARIANT: "Set for this variant", PRODUCT: "From its product", STORE: "Store default", NONE: "Not set" } as const;
