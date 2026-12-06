import type { DayStockStatus, DemandDay, Velocity, VelocityState, WindowDemand } from "./demand.api";

/* Words and formatting for demand and velocity. Pure functions. Unknown is never 0; a real rate of 0 is 0. */

export const perDay = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 2 : 1 })}/day`;
export const unitsText = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });

/** The rate as text. Null is Unknown. A PARTIAL or STOCK_UNKNOWN rate is a number with a caveat the screen shows beside it. */
export const velocityText = (v: Pick<Velocity, "unitsPerDay">) => (v.unitsPerDay === null ? "Unknown" : perDay(v.unitsPerDay));
export const hasCaveat = (v: Pick<Velocity, "state">) => v.state === "PARTIAL" || v.state === "STOCK_UNKNOWN";

export const VELOCITY_STATE: Record<VelocityState, { label: string; tone: "success" | "warning" | "neutral" }> = {
  KNOWN: { label: "Stock-outs left out", tone: "success" },
  PARTIAL: { label: "Partly estimated", tone: "warning" },
  STOCK_UNKNOWN: { label: "Stock-outs not left out", tone: "warning" },
  NO_DAYS_IN_STOCK: { label: "Out of stock all window", tone: "neutral" },
};

/** Refused units are null with no courier: "Needs a courier", never 0. */
export const refusedText = (w: Pick<WindowDemand, "refusedUnits">) => (w.refusedUnits === null ? "Needs a courier" : unitsText(w.refusedUnits));

export const STOCK_DAY: Record<DayStockStatus, string> = { IN_STOCK: "In stock", OUT_OF_STOCK: "Out of stock", UNKNOWN: "Stock not known", UNTRACKED: "Not tracked" };
export const outOfStockDays = (days: Pick<DemandDay, "stock">[]) => days.filter((d) => d.stock === "OUT_OF_STOCK").length;

export const TIMING_LABEL = { PAST: "Past", ACTIVE: "Happening now", UPCOMING: "Coming up" } as const;
