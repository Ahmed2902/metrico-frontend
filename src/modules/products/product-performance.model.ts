import { guardMoney } from "@/shared/lib/money-access";
import type { ProductPerformance, ProductPerformanceRow } from "./product-performance.api";

/* Words and numbers for the Products > Performance tab. Pure functions. Unknown is never 0, a partial sum is "At least", and amounts in more than one
   currency are not added together. */

export const money = guardMoney((n: number, currency: string) => `${n < 0 ? "−" : ""}${currency} ${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`);

export type Amount = { kind: "known"; value: number } | { kind: "partial"; value: number } | { kind: "unknown" };
/** A figure the server could not complete is null; its known part is shown as "At least" (when there is one), never as the total. */
export function amountOf(total: number | null, knownSubtotal: number, status: "KNOWN" | "INCOMPLETE"): Amount {
  if (status === "KNOWN" && total !== null) return { kind: "known", value: total };
  return knownSubtotal > 0 ? { kind: "partial", value: knownSubtotal } : { kind: "unknown" };
}
export function amountText(a: Amount, currency: string): string {
  return a.kind === "known" ? money(a.value, currency) : a.kind === "partial" ? `At least ${money(a.value, currency)}` : "Unknown";
}

export type PerformanceRow = {
  key: string; productId: string | null; title: string; linked: boolean;
  unitsSold: number; unitsRefunded: number; netUnits: number;
  revenue: Amount; cogs: Amount; contribution: Amount; mixedCurrencies: boolean;
  /** The row's own currency when the server says it; the caller falls back to the store's. */
  currency: string | null;
  /** Share of units sold that were refunded (Shopify refunds). Unknown when nothing was sold. */
  returnRate: number | null;
  /** The margin the server worked out, as a percent (null = Unknown). Set for rows that come from the products leaderboard; absent for rows worked out from revenue and cost. */
  marginPct?: number | null;
};

/** Contribution before ads = net revenue − cost of goods, only when both are fully known. Otherwise it is Unknown, never the difference of two partial numbers. */
export function rowOf(p: ProductPerformanceRow, index: number): PerformanceRow {
  const revenue = amountOf(p.netRevenue, p.netRevenueKnownSubtotal, p.revenueStatus);
  const cogs = amountOf(p.netCogs, p.netCogsKnownSubtotal, p.cogsStatus);
  const contribution: Amount = revenue.kind === "known" && cogs.kind === "known" && !p.mixedCurrencies ? { kind: "known", value: Math.round((revenue.value - cogs.value) * 100) / 100 } : { kind: "unknown" };
  return {
    key: p.productId ?? `line-${index}-${p.title}`, productId: p.productId, title: p.productId ? p.title : p.title || "A product no longer in the catalogue", linked: p.productId !== null,
    unitsSold: p.unitsSold, unitsRefunded: p.unitsRefunded, netUnits: Math.max(0, p.unitsSold - p.unitsRefunded),
    currency: p.currency ?? null,
    revenue: p.mixedCurrencies ? { kind: "unknown" } : revenue, cogs: p.mixedCurrencies ? { kind: "unknown" } : cogs, contribution, mixedCurrencies: p.mixedCurrencies,
    returnRate: p.unitsSold > 0 ? p.unitsRefunded / p.unitsSold : null,
  };
}

export const returnRateText = (r: number | null) => (r === null ? "Unknown" : `${(r * 100).toFixed(1)}%`);

/** The currency shared by every usable row, or null when rows are in different ones (then no total is shown). Rows with no stated currency are the store's. */
export function sharedCurrency(rows: PerformanceRow[], storeCurrency: string): string | null {
  const set = new Set(rows.filter((r) => !r.mixedCurrencies).map((r) => r.currency ?? storeCurrency));
  return set.size === 0 ? storeCurrency : set.size === 1 ? [...set][0]! : null;
}

export type Totals = { revenue: Amount; cogs: Amount; contribution: Amount; unitsSold: number; unitsRefunded: number; unknownRevenue: number; unknownCogs: number; mixed: number; otherCurrencies?: boolean };
/** Totals across products. One product with an unknown part makes the total "At least": the known parts are real, the rest is not 0. Mixed currencies are left out and counted. */
export function totalsOf(rows: PerformanceRow[], storeCurrency?: string): Totals {
  const usable = rows.filter((r) => !r.mixedCurrencies);
  // Rows in different currencies are never added: the products keep their own, and there is no total.
  const split = storeCurrency !== undefined && sharedCurrency(rows, storeCurrency) === null;
  const sum = (pick: (r: PerformanceRow) => Amount): Amount => {
    let total = 0; let partial = false; let any = false;
    for (const r of usable) { const a = pick(r); if (a.kind === "unknown") { partial = true; continue; } any = true; total += a.value; if (a.kind === "partial") partial = true; }
    return !any ? { kind: "unknown" } : partial ? { kind: "partial", value: total } : { kind: "known", value: total };
  };
  const revenue = split ? { kind: "unknown" } as Amount : sum((r) => r.revenue);
  const cogs = split ? { kind: "unknown" } as Amount : sum((r) => r.cogs);
  const contribution: Amount = revenue.kind === "known" && cogs.kind === "known" ? { kind: "known", value: Math.round((revenue.value - cogs.value) * 100) / 100 } : { kind: "unknown" };
  return {
    revenue, cogs, contribution, unitsSold: usable.reduce((n, r) => n + r.unitsSold, 0), unitsRefunded: usable.reduce((n, r) => n + r.unitsRefunded, 0),
    unknownRevenue: usable.filter((r) => r.revenue.kind !== "known").length, unknownCogs: usable.filter((r) => r.cogs.kind !== "known").length, mixed: rows.length - usable.length, otherCurrencies: split,
  };
}

/** Plain sentences about what the numbers do not cover. */
export function qualityNotes(p: ProductPerformance, totals: Totals): string[] {
  const notes: string[] = [];
  if (totals.unknownCogs > 0) notes.push(`${totals.unknownCogs} ${totals.unknownCogs === 1 ? "product has" : "products have"} units with no cost, so ${totals.unknownCogs === 1 ? "its" : "their"} contribution is Unknown. Add the cost and it fills in.`);
  if (totals.unknownRevenue > 0) notes.push(`${totals.unknownRevenue} ${totals.unknownRevenue === 1 ? "product has" : "products have"} order lines without an amount, so revenue reads "At least".`);
  if (totals.mixed > 0) notes.push(`${totals.mixed} ${totals.mixed === 1 ? "product has" : "products have"} orders in more than one currency. ${totals.mixed === 1 ? "It is" : "They are"} not added in or converted.`);
  if (totals.otherCurrencies) notes.push("Products are priced in more than one currency, so totals are not shown. Each product keeps its own currency.");
  if (p.unallocatedRefunds > 0) notes.push(`${p.unallocatedRefunds} ${p.unallocatedRefunds === 1 ? "refund carries" : "refunds carry"} money but no product lines. ${p.unallocatedRefunds === 1 ? "It is" : "They are"} not spread across products.`);
  if (p.truncated) notes.push("There are more orders than this view reads, so the newest are counted and the rest are not. Choose a shorter date range for every order.");
  return notes;
}
