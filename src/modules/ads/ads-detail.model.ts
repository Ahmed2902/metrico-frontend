import type { UnifiedMetrics, UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import type { AdvertisingDailyPoint, AdvertisingDailyResponse } from "./advertising-daily.api";
import type { BreakEven } from "./ads-read.api";
import { count, money, percent, ratio } from "./ads-read.model";

/* What a campaign, ad group, ad or creative shows when it is opened: every figure the platform reported with how it moved against the previous period,
   and every plain fact the platform sent about it. Pure functions. A figure the platform did not report is Unknown, never 0. */

type Key = "spend" | "impressions" | "clicks" | "ctr" | "cpc" | "cpm" | "providerConversions" | "providerConversionValue" | "providerRoas";
const ROWS: { key: Key; label: string; fmt: (n: number, cur: string) => string; /** Lower is better for the reader, so a fall reads as good. */ lowerIsBetter?: boolean }[] = [
  { key: "spend", label: "Spend", fmt: (n, c) => money(n, c) },
  { key: "impressions", label: "Impressions", fmt: (n) => count(n) },
  { key: "clicks", label: "Clicks", fmt: (n) => count(n) },
  { key: "ctr", label: "CTR", fmt: (n) => percent(n) },
  { key: "cpc", label: "CPC", fmt: (n, c) => money(n, c), lowerIsBetter: true },
  { key: "cpm", label: "CPM", fmt: (n, c) => money(n, c), lowerIsBetter: true },
  { key: "providerConversions", label: "Platform conversions", fmt: (n) => count(n) },
  { key: "providerConversionValue", label: "Platform conversion value", fmt: (n, c) => money(n, c) },
  { key: "providerRoas", label: "Platform ROAS", fmt: (n) => ratio(n) },
];

export type MetricRow = { key: Key; label: string; value: string; known: boolean; change: { text: string; direction: "up" | "down" | "flat"; good: boolean | null } | null };

/** The change against the previous period, as a share of it. Only when both are known and the previous one is not 0. */
export function changeOf(cur: number | null, prev: number | null, lowerIsBetter = false): MetricRow["change"] {
  if (cur === null || prev === null || prev === 0) return null;
  const share = (cur - prev) / Math.abs(prev);
  const direction = Math.abs(share) < 0.005 ? "flat" : share > 0 ? "up" : "down";
  return { text: `${share > 0 ? "+" : ""}${(share * 100).toFixed(Math.abs(share) < 0.1 ? 1 : 0)}% vs previous period`, direction, good: direction === "flat" ? null : lowerIsBetter ? direction === "down" : direction === "up" };
}

export function metricRows(item: Pick<UnifiedPaidEntityItem, "current" | "comparison">, currency: string): MetricRow[] {
  const cur = item.current as Partial<UnifiedMetrics>;
  const prev = item.comparison as Partial<UnifiedMetrics>;
  return ROWS.map((r) => {
    const v = (cur[r.key] ?? null) as number | null;
    return { key: r.key, label: r.label, value: v === null ? "Unknown" : r.fmt(v, currency), known: v !== null, change: changeOf(v, (prev[r.key] ?? null) as number | null, r.lowerIsBetter) };
  });
}

export const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const HIDDEN = /token|secret|password|key$|url$|signature|credential/i;
/** The plain facts the platform sent (objective, budget, schedule and so on), each as a label and a value. Nested data and anything that looks like a secret or a link is left out. */
export function metadataRows(metadata: Record<string, unknown> | undefined | null, currency: string): { key: string; label: string; value: string }[] {
  if (!metadata) return [];
  const out: { key: string; label: string; value: string }[] = [];
  const day = (v: string) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  for (const [k, v] of Object.entries(metadata)) {
    if (HIDDEN.test(k) || v === null || v === undefined || v === "") continue;
    let value: string | null = null;
    if (typeof v === "boolean") value = v ? "Yes" : "No";
    else if (typeof v === "number") value = /budget|amount|bid|cost|spend/i.test(k) ? money(v, currency) : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
    else if (typeof v === "string") value = /^\d{4}-\d{2}-\d{2}(T|$)/.test(v) && !Number.isNaN(Date.parse(v)) ? day(v) : /^[A-Z0-9_]+$/.test(v) ? humanize(v) : v.length > 200 ? `${v.slice(0, 197)}…` : v;
    if (value !== null) out.push({ key: k, label: k === "createdAtProvider" ? "Created" : humanize(k), value });
  }
  return out;
}

export type DailySeries = { dates: string[]; currency: string; spend: number[]; clicks: number[]; impressions: number[]; purchases: number[] | null; purchaseValue: number[] | null; otherCurrencyDays: number };
/** One point per day in the main currency (the one with the most days). Days in another currency are counted and left out, never converted. Purchases and value are null when the platform reported none on any day. */
export function dailySeries(points: AdvertisingDailyPoint[]): DailySeries | null {
  if (points.length === 0) return null;
  const byCur = new Map<string, AdvertisingDailyPoint[]>();
  for (const p of points) byCur.set(p.currency, [...(byCur.get(p.currency) ?? []), p]);
  const [currency, mine] = [...byCur.entries()].sort((a, b) => b[1].length - a[1].length)[0]!;
  const sorted = [...mine].sort((a, b) => a.date.localeCompare(b.date));
  const any = (pick: (p: AdvertisingDailyPoint) => number | null) => sorted.some((p) => pick(p) !== null);
  return {
    dates: sorted.map((p) => p.date), currency, spend: sorted.map((p) => p.spend), clicks: sorted.map((p) => p.clicks), impressions: sorted.map((p) => p.impressions),
    purchases: any((p) => p.purchases) ? sorted.map((p) => p.purchases ?? 0) : null, purchaseValue: any((p) => p.purchaseValue) ? sorted.map((p) => p.purchaseValue ?? 0) : null,
    otherCurrencyDays: points.length - mine.length,
  };
}

/** The days to draw. A chart of a channel, or of all, is in the store currency when the server converted it, like the cards above it. One campaign, ad group or ad stays in its account's own currency, like its panel. */
export function chartDays(r: Pick<AdvertisingDailyResponse, "points" | "converted">, one: boolean): { series: DailySeries | null; note: string | null } {
  if (r.converted && !one) {
    const none = r.converted.leftOut.includes("UNKNOWN"), named = r.converted.leftOut.filter((c) => c !== "UNKNOWN");
    const parts = [named.length ? `Some spend in ${named.join(" and ")} has no exchange rate, so it is not in this chart.` : null, none ? "Some spend has no known currency, so it is not in this chart." : null].filter(Boolean);
    return { series: dailySeries(r.converted.points), note: parts.join(" ") || null };
  }
  const series = dailySeries(r.points), n = series?.otherCurrencyDays ?? 0;
  return { series, note: n > 0 ? `This chart is in ${series!.currency} only. Spend in another currency, on ${n} ${n === 1 ? "day" : "days"}, is not in it.` : null };
}

/* ---- Break-even: is this spending more than it earns, on Metrico's own numbers? ---- */

export type BreakEvenView = {
  /** Metrico's own ROAS on product revenue: the headline. */ metrico: { text: string; known: boolean; orders: number | null };
  /** The platform's ROAS, shown beside it, never instead of it. */ platform: { text: string; known: boolean };
  /** The ROAS at which this stops losing money. */ breakEvenRoas: { text: string; known: boolean };
  /** Above or below break-even; Unknown when either side is not known. */ verdict: "above" | "below" | "never" | "unknown";
  verdictText: string;
  /** The two ROAS figures disagree by more than 30%: confidence is lower. */ gapWarning: string | null;
  /** What the merchant must fill in before this can be worked out. */ missing: string[];
  /** Partly known: the share of spend the break-even covers. */ coverageText: string | null;
  note: string | null;
  /** "3 orders came back": credited orders the courier returned, left out of Metrico's ROAS. Null when there are none. */ returnedText: string | null;
  /** Orders the courier has not finished with, so the ROAS can still move. Null when none or not known. */ movingText: string | null;
};
export const GAP_LIMIT = 0.3;

/** Break-even for one ad entity, worked out from what the server sent. A missing figure is Unknown, never 0. Null when the server sent none. */
export function breakEvenView(b: BreakEven | null | undefined): BreakEvenView | null {
  if (!b) return null;
  const mine = b.attributed.roas;
  const theirs = b.attributed.providerRoas;
  const be = b.breakEven.roas;
  const x = (n: number | null) => (n === null ? { text: "Unknown", known: false } : { text: ratio(n), known: true });
  let verdict: BreakEvenView["verdict"] = "unknown";
  let verdictText = "Metrico cannot say yet whether this earns more than it costs.";
  if (b.breakEven.neverBreaksEven) { verdict = "never"; verdictText = "At your current margin this cannot break even at any ROAS."; }
  else if (mine !== null && be !== null) {
    verdict = mine >= be ? "above" : "below";
    verdictText = mine >= be ? `Above break-even: ${ratio(mine)} against ${ratio(be)} needed.` : `Below break-even: ${ratio(mine)} against ${ratio(be)} needed.`;
  }
  const gap = b.attributed.roasGap;
  const gapWarning = gap !== null && Math.abs(gap) > GAP_LIMIT ? `Metrico's ROAS and the platform's differ by ${Math.round(Math.abs(gap) * 100)}%, so Metrico is less sure about this one.` : null;
  const share = b.breakEven.coveredSpendShare;
  return {
    metrico: { ...x(mine), orders: b.attributed.orders },
    platform: x(theirs),
    breakEvenRoas: x(be),
    verdict, verdictText, gapWarning,
    missing: b.breakEven.missing.map((m) => m.message),
    coverageText: b.breakEven.state === "PARTIAL" && share !== null ? `Worked out on ${Math.round(share * 100)}% of the spend: the rest has no known cost.` : null,
    note: b.attributed.note,
    returnedText: typeof b.attributed.returnedOrders === "number" && b.attributed.returnedOrders > 0 ? `${b.attributed.returnedOrders} ${b.attributed.returnedOrders === 1 ? "order" : "orders"} came back and ${b.attributed.returnedOrders === 1 ? "is" : "are"} left out of Metrico's ROAS.` : null,
    movingText: typeof b.attributed.stillMovingShare === "number" && b.attributed.stillMovingShare > 0 ? `${Math.round(b.attributed.stillMovingShare * 100)}% of the counted orders are still with the courier, so this can still change.` : null,
  };
}
