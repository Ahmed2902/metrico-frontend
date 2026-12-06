import type { CreativeAnalysis, PeerBenchmark, RetentionStage } from "./creative-analysis.api";

/* Words and formatting for creative analysis. Pure functions. Unknown is never 0. */

export const rate = (r: number | null) => (r === null ? "Unknown" : `${(r * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`);
export const count = (n: number | null) => (n === null ? "Unknown" : n.toLocaleString("en-US", { maximumFractionDigits: 0 }));
export const amount = (n: number | null, currency: string) => (n === null ? "Unknown" : `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) < 100 ? 2 : 0, maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`);
export const seconds = (s: number | null) => (s === null ? "Unknown" : `${s.toLocaleString("en-US", { maximumFractionDigits: 1 })} s`);

/** A change in rate, in percentage points: "+1.2 points". Null when either period had no rate. */
export function pointsChange(p: number | null): string | null {
  if (p === null) return null;
  const v = Math.round(p * 1000) / 10;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 1 })} points`;
}

/** "vs your median 24%" for a rate, or null when there is no peer median to compare with. */
export function versusMedian(value: number | null, median: number | null): string | null {
  if (value === null || median === null) return null;
  const diff = value - median;
  const side = Math.abs(diff) < 0.0005 ? "in line with" : diff > 0 ? "above" : "below";
  return `${rate(median)} is your median, so this is ${side} it`;
}

export function benchmarkFor(list: PeerBenchmark[], item: Pick<CreativeAnalysis, "provider" | "mediaType">): PeerBenchmark | null {
  return list.find((b) => b.provider === item.provider && b.mediaType === item.mediaType) ?? null;
}

export const STAGE_LABEL: Record<RetentionStage, string> = { START_TO_25: "before 25% of the video", P25_TO_50: "between 25% and 50%", P50_TO_75: "between 50% and 75%", P75_TO_95: "between 75% and 95%", P95_TO_100: "in the last 5%" };

export const DIAGNOSIS_STATE_TEXT = {
  READY: null,
  NEEDS_PEERS: "Not judged yet: Metrico compares an ad with your own other ads of the same kind, and needs at least 3.",
  INSUFFICIENT_SAMPLE: "Not judged: too few impressions, plays or clicks in this period for the rates to mean anything.",
} as const;

export const VIDEO_STATE_TEXT = { KNOWN: null, INSUFFICIENT_SAMPLE: "Too few plays to judge the video.", NO_VIDEO_DATA: "No video data for this ad." } as const;

/** The retention points that exist, in order, for a small bar list. Null points are kept so each reads Unknown. */
export function retentionPoints(v: { retention: { p25: number | null; p50: number | null; p75: number | null; p95: number | null; p100: number | null } }) {
  return [["p25", "Watched 25%", v.retention.p25], ["p50", "Watched 50%", v.retention.p50], ["p75", "Watched 75%", v.retention.p75], ["p95", "Watched 95%", v.retention.p95], ["p100", "Watched to the end", v.retention.p100]] as const;
}

/** Evidence numbers as text: rates as percent, currency as money. */
export const evidenceText = (e: { value: number; benchmark: number; unit: "RATE" | "CURRENCY" }, currency: string) =>
  e.unit === "RATE" ? `${rate(e.value)} (your median ${rate(e.benchmark)})` : `${amount(e.value, currency)} (your median ${amount(e.benchmark, currency)})`;

/** Google Ads reports no 3-second hook: it gives views, a view rate and watch quartiles per impression. */
export const isImpressionBased = (v: { retentionBase?: "PLAYS" | "IMPRESSIONS" | null }) => v.retentionBase === "IMPRESSIONS";
export const retentionTitle = (v: { retentionBase?: "PLAYS" | "IMPRESSIONS" | null }) => (isImpressionBased(v) ? "Share of impressions that watched each part" : "Share of plays that reached each point");
