import { guardMoney } from "@/shared/lib/money-access";
import type { Metric } from "@/shared/design-system/kit/metric";
import type { PriceChange, PriceChanges, PriceSide, PriceVerdict } from "./price-changes.api";

/* Words for the price change results. Pure functions: every figure is the server's, nothing is worked out here. */
export const PRICE_PERIODS = [30, 90, 180] as const;

export const VERDICT: Record<PriceVerdict, { text: string; tone: "success" | "danger" | "neutral" }> = {
  BETTER: { text: "More profit after", tone: "success" },
  WORSE: { text: "Less profit after", tone: "danger" },
  NO_CLEAR_CHANGE: { text: "No clear change", tone: "neutral" },
  TOO_EARLY: { text: "Too early to say", tone: "neutral" },
  NOT_ENOUGH_SALES: { text: "Not enough sales to say", tone: "neutral" },
  COST_UNKNOWN: { text: "Product cost missing", tone: "neutral" },
};

const minus = (n: number) => (n < 0 ? "−" : "");
/** An amount to the cent when it has cents: a price of 149.50 is never rounded to 150. */
export const amount = guardMoney((n: number, currency: string) => `${minus(n)}${currency} ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`);
const plus = (n: number) => (n > 0 ? "+" : "");
export const signedAmount = guardMoney((n: number, currency: string) => `${plus(n)}${amount(n, currency)}`);
export const signedPercent = (n: number) => `${plus(n)}${minus(n)}${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export type CompareRow = { key: string; label: string; before: string | null; after: string | null };
/** The two sides, line by line. Null is not known. */
export function compareRows(c: PriceChange, currency: string): CompareRow[] {
  const line = (key: string, label: string, read: (s: PriceSide) => number | null, format: (n: number) => string): CompareRow => {
    // On the day of the change there is no full day to count: nothing is known yet, which is not 0.
    const of = (s: PriceSide | null) => (s && c.windowDays > 0 ? read(s) : null), b = of(c.before), a = of(c.after);
    return { key, label, before: b === null ? null : format(b), after: a === null ? null : format(a) };
  };
  const cash = (n: number) => amount(n, currency);
  return [
    line("units", "Units a day", (s) => s.unitsPerDay, count),
    line("unit-profit", "Profit per unit", (s) => s.profitPerUnit, cash),
    line("profit", "Profit a day", (s) => s.profitPerDay, cash),
    line("sales", "Net sales", (s) => s.netRevenue, cash),
    line("stock", "Days in stock", (s) => s.inStockDays, (n) => `${count(n)} of ${c.windowDays}`),
  ];
}

const metric = (value: number | null, change: Metric["change"] = null): Metric => ({ value, knownValue: null, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change, goodWhen: "up", series: null, share: null, sources: [], coverage: null });
/** Profit a day as two bars. Null when a side is unknown or a loss: a bar cannot show either, and the table says it. */
export function profitBars(c: PriceChange): { key: string; label: string; metric: Metric }[] | null {
  const b = c.before?.profitPerDay ?? null, a = c.after?.profitPerDay ?? null;
  if (c.windowDays === 0 || b === null || a === null || b < 0 || a < 0 || (b === 0 && a === 0)) return null;
  return [{ key: "before", label: "Before", metric: metric(b) }, { key: "after", label: "After", metric: metric(a) }];
}
/** The change in profit a day for the coloured chip, only when the server says better or worse. Any other verdict has no colour. */
export const profitChip = (c: PriceChange): Pick<Metric, "change" | "goodWhen"> | null =>
  (c.verdict === "BETTER" || c.verdict === "WORSE") && c.change.profitPerDay !== null ? { change: { absolute: c.change.profitPerDay, percent: null }, goodWhen: "up" } : null;
/** What the total profit difference covers, so nobody reads it as after minus before. */
export const totalLabel = (inStockDays: number) => `Over ${count(inStockDays)} ${inStockDays === 1 ? "day" : "days"} on sale`;
/** Where to go when a page past the end comes back empty: the last page, always an earlier one. Null when the answer is fine. */
export const pageBack = (d: Pick<PriceChanges, "items" | "pagination">, page: number) => (page > 1 && d.items.length === 0 && d.pagination.total > 0 ? Math.max(1, Math.min(page - 1, Math.ceil(d.pagination.total / d.pagination.limit))) : null);
