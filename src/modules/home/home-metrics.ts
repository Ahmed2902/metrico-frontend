import type { Metric } from "@/shared/design-system/kit";
import type { HomeMetrics } from "@/modules/demo-data/types";

/* Home reads its numbers from the shared metric shape. Real data merges the Money `metrics` with the Home overview `metrics`; nothing is calculated here.
   A key the server does not send is simply absent (a courier number without a courier, or an older server). */

const KEYS = ["netRevenue", "grossSales", "discounts", "refunds", "taxInPrices", "shippingCharged", "returnLoss", "otherCosts", "fixedCosts", "oneOffExpenses", "cogs", "shippingCost", "paymentFees", "adSpend", "adVat", "contributionAfterAds", "netProfit", "profitPerOrder", "roasOnDelivered", "orders", "aov", "blendedRoas", "codCollected", "deliveredShare", "courierFees"] as const;

/** Money `metrics` first, then the overview's for the keys Money does not have (orders, AOV, blended ROAS). The overview names net revenue `revenue`. */
export function homeMetricsFromApi(money: Record<string, Metric> | undefined, overview: Record<string, Metric> | undefined): HomeMetrics | undefined {
  if (!money && !overview) return undefined;
  const merged: Record<string, Metric | undefined> = { ...overview, ...(overview?.revenue ? { netRevenue: overview.revenue } : {}), ...money };
  const out: HomeMetrics = {};
  for (const key of KEYS) if (merged[key] && !(key === "adVat" && merged[key]!.value === 0)) out[key] = merged[key];
  return Object.keys(out).length ? out : undefined;
}

/** A number the server has no read for yet: Unknown, with no change and no series, so the card says so instead of showing 0. */
export const unavailableMetric = (goodWhen: "up" | "down" = "up"): Metric => ({ value: null, knownValue: null, state: "UNKNOWN", previous: null, change: null, goodWhen, series: null, share: null, sources: [], coverage: null });

/** A figure that has a value and nothing else (no previous period, no series), for rows built from a read that has no metric shape. It adds no change and no sparkline. */
export const plainMetric = (value: number | null, goodWhen: "up" | "down" = "up"): Metric => ({ ...unavailableMetric(goodWhen), value, state: value === null ? "UNKNOWN" : "MEASURED" });

export type BreakdownRow = { key: string; label: string; /** "+" adds to the total, "−" takes away from it, "=" is the total itself, "" is an input to a ratio. */ sign: "+" | "−" | "=" | ""; metric: Metric };

/** The parts of a hero number, in order, each straight from its own metric. Nothing here is worked out: the total row is the API's own number for the same period. */
export function heroBreakdown(hero: "netProfit" | "profit" | "roas" | "profitPerOrder", m: import("@/modules/demo-data/types").HomeMetrics): BreakdownRow[] {
  const row = (key: keyof import("@/modules/demo-data/types").HomeMetrics, label: string, sign: BreakdownRow["sign"]): BreakdownRow[] => (m[key] ? [{ key, label, sign, metric: m[key] as Metric }] : []);
  // Net profit, from the server's own keys. They add up to net profit (backend test): net sales + shipping charged − cost of goods − shipping − payment fees − return losses − other costs − ad spend − VAT on ad bills − fixed costs − one-off expenses.
  if (hero === "netProfit") return [...row("netRevenue", "Net sales", "+"), ...row("shippingCharged", "Shipping charged", "+"), ...row("cogs", "Cost of goods", "−"), ...row("shippingCost", "Shipping", "−"), ...row("paymentFees", "Payment fees", "−"), ...row("returnLoss", "Return losses", "−"), ...row("otherCosts", "Other costs", "−"), ...row("adSpend", "Ad spend", "−"), ...row("adVat", "VAT on ad bills", "−"), ...row("fixedCosts", "Fixed costs", "−"), ...row("oneOffExpenses", "One-off expenses", "−"), ...row("netProfit", "Net profit", "=")];
  if (hero === "profit") return [...row("netRevenue", "Net sales", "+"), ...row("cogs", "Cost of goods", "−"), ...row("adSpend", "Ad spend", "−"), ...row("adVat", "VAT on ad bills", "−"), ...row("shippingCost", "Shipping", "−"), ...row("paymentFees", "Payment fees", "−"), ...row("returnLoss", "Return losses", "−"), ...row("contributionAfterAds", "Profit after ads", "=")];
  // A ratio is not a sum: its inputs are listed without signs.
  if (hero === "roas") return [...row("netRevenue", "Net sales", ""), ...row("adSpend", "Ad spend", "")];
  return [...row("netProfit", "Net profit", ""), ...row("orders", "Orders", "")];
}

/** The Compare filter is off: the same numbers with no previous period, no change and no previous layer on the charts. Nothing is recalculated, only hidden. */
export function withoutPrevious<T extends Partial<Record<string, Metric>>>(m: T): T {
  return Object.fromEntries(Object.entries(m).map(([key, metric]) => [key, metric && { ...metric, previous: null, change: null, series: metric.series ? { current: metric.series.current, previous: metric.series.previous.map((p) => ({ ...p, value: null })) } : null }])) as T;
}
export const withoutComparison = (m: HomeMetrics): HomeMetrics => withoutPrevious(m);

/** Whether the server sent the costs that add up to net profit (older servers send only the first nine Money keys). */
export const hasNetProfitBreakdown = (m: import("@/modules/demo-data/types").HomeMetrics) => !!(m.netProfit && (m.fixedCosts || m.oneOffExpenses || m.returnLoss || m.otherCosts));

/** Gross sales to net sales, in order: gross sales, discounts, refunds, VAT, net sales. Discounts and VAT show only when the server sends them.
    `vatMissing`: the store leaves VAT out and the server sends no VAT figure, so the rows carry no signs: they would not add up. */
export function grossToNetRows(m: import("@/modules/demo-data/types").HomeMetrics, vatMissing = false): BreakdownRow[] {
  const row = (key: keyof import("@/modules/demo-data/types").HomeMetrics, label: string, sign: BreakdownRow["sign"]): BreakdownRow[] => (m[key] ? [{ key, label, sign, metric: m[key] as Metric }] : []);
  const signed = !!m.discounts && !vatMissing;
  return [...row("grossSales", "Gross sales", signed ? "+" : ""), ...row("discounts", "Discounts", signed ? "−" : ""), ...row("refunds", "Refunds and returns", signed ? "−" : ""), ...row("taxInPrices", "VAT collected from customers", signed ? "−" : ""), ...row("netRevenue", "Net sales", signed ? "=" : "")];
}
