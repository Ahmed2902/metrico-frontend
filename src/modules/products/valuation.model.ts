import { guardMoney } from "@/shared/lib/money-access";
import type { Coverage, SlowState, Value, VariantRow } from "./valuation.api";

/* Words and formatting for stock value and cost coverage. Pure functions. A unit with no known cost is never worth 0. */

export const money = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) < 100 && n % 1 !== 0 ? 2 : 0, maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`);
export const units = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const percent = (fraction: number | null) => (fraction === null ? "Unknown" : `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`);

/** The value as text: known amount, "At least X" when partial, or Unknown. */
export function valueText(v: Pick<Value, "amount" | "state">, currency: string): string {
  if (v.amount === null || v.state === "UNKNOWN") return "Unknown";
  return v.state === "PARTIAL" ? `At least ${money(v.amount, currency)}` : money(v.amount, currency);
}
/** The one-line caveat for a partial value, or null when nothing is missing. */
export function coverageText(v: Pick<Value, "state">, c: Pick<Coverage, "unitCoverage" | "unitsUnknownCost">): string | null {
  if (v.state === "KNOWN") return null;
  if (v.state === "UNKNOWN") return `No unit has a cost yet (${units(c.unitsUnknownCost)} units), so the value is Unknown, not 0.`;
  return `Partial: ${percent(c.unitCoverage)} of units have a cost. ${units(c.unitsUnknownCost)} units are not in this number.`;
}

export const SLOW_LABEL: Record<SlowState, { label: string; tone: "warning" | "success" | "neutral" }> = { SLOW: { label: "Slow-moving", tone: "warning" }, NOT_SLOW: { label: "Selling normally", tone: "success" }, UNCLASSIFIED: { label: "Not enough history", tone: "neutral" } };
export const slowRule = (days: number) => `More than ${days} days of cover, or no sales in 28 days.`;

/** The cost breakdown of a variant: base cost plus each custom per-unit cost. */
export function costBreakdown(u: VariantRow["unitCost"], currency: string): { label: string; text: string }[] {
  const rows: { label: string; text: string }[] = [];
  if (u.baseCost !== null) rows.push({ label: u.source === "MANUAL" ? "Cost you set in Metrico" : u.source === "STOCK_ORDER" ? "Cost from your stock order" : "Shopify cost", text: money(u.baseCost, u.currency ?? currency) });
  for (const c of u.customItems) rows.push({ label: c.name, text: money(c.amount, u.currency ?? currency) });
  return rows;
}
export const GROUP_LABEL = { variant: "Variant", product: "Product", collection: "Collection" } as const;

/** Where a merchant sets missing costs (the same place as the Add cost link on Products). */
export const SET_COST_HREF = "/app/settings?tab=costs";
