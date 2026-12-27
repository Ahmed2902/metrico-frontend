import { amountText, contributionReason, money, type Amount, type PerformanceRow } from "./product-performance.model";
import type { LeaderboardItem } from "./demo-products.api";
import { fixedByCost, reasonText } from "./unknown-reason";

/* Profit and margin per product. Pure functions. A margin needs a known contribution and a known, positive net revenue: otherwise it is Unknown, never 0, and the
   product is grouped with the other Unknown ones instead of being mixed into the sorted list. */

/** Contribution before ads as a share of net revenue, or null when either is not fully known (or there was no revenue). */
export function marginOf(r: Pick<PerformanceRow, "revenue" | "contribution" | "mixedCurrencies"> & { marginPct?: number | null }): number | null {
  // A margin the server already worked out (one definition, on the server) is used as it is: it is never worked out a second time here.
  if (r.marginPct !== undefined) return r.marginPct === null ? null : r.marginPct / 100;
  if (r.mixedCurrencies || r.revenue.kind !== "known" || r.contribution.kind !== "known" || r.revenue.value <= 0) return null;
  return r.contribution.value / r.revenue.value;
}
/** What a product margin is. One sentence, shown wherever a product margin appears. */
export const MARGIN_DEFINITION = "Margin is product revenue minus product cost, before ads, fees and return loss.";

export const marginText = (m: number | null) => (m === null ? "Unknown" : `${(m * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`);

export type MarginSort = "contribution" | "margin_high" | "margin_low" | "revenue" | "units";
export const SORT_LABEL: Record<MarginSort, string> = { contribution: "Most contribution", margin_high: "Highest margin", margin_low: "Lowest margin", revenue: "Most revenue", units: "Most units sold" };
export const MARGIN_SORTS = Object.keys(SORT_LABEL) as MarginSort[];

export type MarginFilter = { kind: "all" | "known" | "unknown" | "below"; /** For "below": products whose margin is under this many percent. */ belowPct?: number };

const revenueValue = (r: PerformanceRow) => (r.revenue.kind === "unknown" ? -Infinity : r.revenue.value);
const contributionValue = (r: PerformanceRow) => (r.contribution.kind === "known" ? r.contribution.value : -Infinity);

/** Products with a known margin in the order asked, and the ones whose margin is Unknown kept apart (most revenue first). The filter applies to both groups. */
export function arrange(rows: PerformanceRow[], sort: MarginSort, filter: MarginFilter = { kind: "all" }): { known: PerformanceRow[]; unknown: PerformanceRow[] } {
  const withMargin = rows.map((r) => ({ r, m: marginOf(r) }));
  const keep = ({ m }: { m: number | null }) => {
    if (filter.kind === "known") return m !== null;
    if (filter.kind === "unknown") return m === null;
    if (filter.kind === "below") return m !== null && typeof filter.belowPct === "number" && m * 100 < filter.belowPct;
    return true;
  };
  const kept = withMargin.filter(keep);
  const known = kept.filter((x) => x.m !== null);
  const unknown = kept.filter((x) => x.m === null).map((x) => x.r).sort((a, b) => revenueValue(b) - revenueValue(a) || a.title.localeCompare(b.title));
  const by: Record<MarginSort, (a: { r: PerformanceRow; m: number | null }, b: { r: PerformanceRow; m: number | null }) => number> = {
    contribution: (a, b) => contributionValue(b.r) - contributionValue(a.r),
    margin_high: (a, b) => b.m! - a.m!,
    margin_low: (a, b) => a.m! - b.m!,
    revenue: (a, b) => revenueValue(b.r) - revenueValue(a.r),
    units: (a, b) => b.r.unitsSold - a.r.unitsSold,
  };
  known.sort((a, b) => by[sort](a, b) || a.r.title.localeCompare(b.r.title));
  return { known: known.map((x) => x.r), unknown };
}

export type LineState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type BreakdownLine = {
  key: "revenue" | "cogs" | "contribution" | "adSpend" | "afterAds";
  label: string;
  /** "+" adds to the result, "−" takes away, "=" is a result. */
  sign: "+" | "−" | "=";
  state: LineState;
  /** The amount when it is fully known; the known part for PARTIAL; null for UNKNOWN. */
  value: number | null;
  text: string;
  /** What to do or what is missing, in words. Null when nothing is. */
  note: string | null;
  /** Where to fill in what is missing. */
  fixHref: string | null;
};
const stateOf = (a: Amount): LineState => (a.kind === "known" ? "KNOWN" : a.kind === "partial" ? "PARTIAL" : "UNKNOWN");
const SET_COST_HREF = "/app/settings?tab=costs";

/** From sales to contribution: net revenue, minus product cost, equals contribution before ads; then minus the ad spend mapped to the product, equals contribution after ads.
   Every line has its own state. A result is known only when everything feeding it is known, so a known line list always adds up. `adSpend` is null when it is not known or not available. */
export function breakdownOf(r: PerformanceRow, adSpend: number | null, currency: string): BreakdownLine[] {
  const cur = r.currency ?? currency;
  const revenue = r.revenue, cogs = r.cogs, contribution = r.contribution;
  const why = contributionReason(r), cogsWhy = r.why?.cogs ?? "MISSING_COST";
  const lines: BreakdownLine[] = [
    { key: "revenue", label: "Net revenue", sign: "+", state: stateOf(revenue), value: revenue.kind === "unknown" ? null : revenue.value, text: amountText(revenue, cur), note: r.mixedCurrencies ? "Orders in more than one currency are not added." : revenue.kind === "known" ? "After discounts and refunds, before tax and customer-paid shipping." : reasonText(r.why?.revenue ?? "UNREADABLE_LINES", r.unknownRevenueLines), fixHref: null },
    { key: "cogs", label: "Product cost", sign: "−", state: stateOf(cogs), value: cogs.kind === "unknown" ? null : cogs.value, text: amountText(cogs, cur), note: cogs.kind === "known" ? null : cogsWhy === "MISSING_COST" ? "Some units sold have no cost. Add the product cost." : reasonText(cogsWhy, r.unknownRevenueLines), fixHref: cogs.kind !== "known" && fixedByCost(cogsWhy) ? SET_COST_HREF : null },
    { key: "contribution", label: "Contribution before ads", sign: "=", state: stateOf(contribution), value: contribution.kind === "unknown" ? null : contribution.value, text: amountText(contribution, cur), note: contribution.kind === "known" ? null : why === "RECALCULATING" ? reasonText(why) : "Unknown until revenue and every unit's cost are known.", fixHref: fixedByCost(why) ? SET_COST_HREF : null },
  ];
  const known = contribution.kind === "known" && adSpend !== null;
  lines.push({ key: "adSpend", label: "Ad spend mapped to it", sign: "−", state: adSpend === null ? "UNKNOWN" : "KNOWN", value: adSpend, text: adSpend === null ? "Unknown" : money(adSpend, cur), note: adSpend === null ? "Not known for this product: ads with no single-product mapping are never spread across products." : null, fixHref: null });
  lines.push({ key: "afterAds", label: "Contribution after ads", sign: "=", state: known ? "KNOWN" : "UNKNOWN", value: known ? Math.round((contribution.value - adSpend!) * 100) / 100 : null, text: known ? money(Math.round((contribution.value - adSpend!) * 100) / 100, cur) : "Unknown", note: known ? null : "Needs a known contribution and a known mapped ad spend.", fixHref: null });
  return lines;
}

/** True when the known lines add up: revenue − cost = contribution before ads, and contribution − ad spend = contribution after ads. Anything unknown is not checked, because it is not shown as a number. */
export function addsUp(lines: BreakdownLine[]): boolean {
  const v = (k: BreakdownLine["key"]) => lines.find((l) => l.key === k);
  const rev = v("revenue"), cogs = v("cogs"), con = v("contribution"), ad = v("adSpend"), after = v("afterAds");
  const near = (a: number, b: number) => Math.abs(a - b) < 0.011;
  if (con?.state === "KNOWN" && rev?.state === "KNOWN" && cogs?.state === "KNOWN" && !near(rev.value! - cogs.value!, con.value!)) return false;
  if (after?.state === "KNOWN" && con?.state === "KNOWN" && ad?.state === "KNOWN" && !near(con.value! - ad.value!, after.value!)) return false;
  // A result must never be known while something feeding it is not.
  if (con?.state === "KNOWN" && (rev?.state !== "KNOWN" || cogs?.state !== "KNOWN")) return false;
  if (after?.state === "KNOWN" && (con?.state !== "KNOWN" || ad?.state !== "KNOWN")) return false;
  return true;
}

/** A leaderboard item as a list row. Amounts the server could not work out are Unknown, never 0, and the margin is the server's own. */
export function rowFromLeaderboard(item: LeaderboardItem, currency: string): PerformanceRow {
  const c = item.current;
  const amount = (n: number | null): Amount => (n === null ? { kind: "unknown" } : { kind: "known", value: n });
  return {
    key: item.product.id, productId: item.product.id, title: item.product.title, linked: true,
    unitsSold: c.soldUnits, unitsRefunded: c.refundedUnits, netUnits: c.netUnits, delivery: c.delivery,
    revenue: amount(c.netProductRevenue), cogs: amount(c.cogs), contribution: amount(c.contributionBeforeAds),
    mixedCurrencies: false, currency, returnRate: c.soldUnits > 0 ? c.refundedUnits / c.soldUnits : null, marginPct: c.marginPct,
    why: { revenue: c.unknownReasons?.netProductRevenue, cogs: c.unknownReasons?.cogs, contribution: c.unknownReasons?.contributionBeforeAds, margin: c.unknownReasons?.marginPct }, unknownRevenueLines: c.unknownRevenueLines,
  };
}
