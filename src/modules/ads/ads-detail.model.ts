import type { UnifiedMetrics, UnifiedPaidEntityItem } from "@/modules/analytics/unified-analytics.types";
import type { AdvertisingDailyPoint } from "./advertising-daily.api";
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

const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const HIDDEN = /token|secret|password|key$|url$|signature|credential/i;
/** The plain facts the platform sent (objective, budget, schedule and so on), each as a label and a value. Nested data and anything that looks like a secret or a link is left out. */
export function metadataRows(metadata: Record<string, unknown> | undefined | null, currency: string): { key: string; label: string; value: string }[] {
  if (!metadata) return [];
  const out: { key: string; label: string; value: string }[] = [];
  for (const [k, v] of Object.entries(metadata)) {
    if (HIDDEN.test(k) || v === null || v === undefined || v === "") continue;
    let value: string | null = null;
    if (typeof v === "boolean") value = v ? "Yes" : "No";
    else if (typeof v === "number") value = /budget|amount|bid|cost|spend/i.test(k) ? money(v, currency) : v.toLocaleString("en-US", { maximumFractionDigits: 2 });
    else if (typeof v === "string") value = /^[A-Z0-9_]+$/.test(v) ? humanize(v) : v.length > 200 ? `${v.slice(0, 197)}…` : v;
    if (value !== null) out.push({ key: k, label: humanize(k), value });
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
