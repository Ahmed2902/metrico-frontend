import type { CreativeRead, CreativeWeek, CurvePoint, EvidenceLevel, RetentionStage, VideoRead } from "./creative-reads.api";

/* Words and numbers for the creative reads. Pure functions. A figure the platform did not report is Unknown, never 0. */

/** Said on every video read: the quartiles are checkpoints, not a second-by-second view. */
export const CHECKPOINT_NOTE = "Based on checkpoints the platform reports, not a second-by-second view.";
export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = { HIGH: "Strong evidence", MEDIUM: "Some evidence", LOW: "Not enough data" };
export const EVIDENCE_TONE: Record<EvidenceLevel, "success" | "warning" | "neutral"> = { HIGH: "success", MEDIUM: "warning", LOW: "neutral" };
export const STAGE_LABEL: Record<RetentionStage, string> = { START_TO_25: "start to 25%", P25_TO_50: "25% to 50%", P50_TO_75: "50% to 75%", P75_TO_95: "75% to 95%", P95_TO_100: "95% to the end" };

const num = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d });
export const rateText = (n: number | null) => (n === null ? null : `${num(n * 100, 1)}%`);
export const secondsText = (n: number) => `${num(n, n < 10 ? 1 : 0)}s`;

/** A creative's name for a row: its own name, then its title, then a plain fallback. */
export const creativeName = (c: Pick<CreativeRead, "name" | "title" | "media">) => c.name || c.title || (c.media === "VIDEO" ? "Untitled video" : "Untitled image");

/** How old it is, or Unknown when the platform did not say. */
export const ageText = (days: number | null) => (days === null ? null : days === 0 ? "Started today" : `${days} ${days === 1 ? "day" : "days"} old`);

/** Orders the Metrico pixel credited to this creative's ads in the week: Unknown when the pixel credited no paid order at all, never 0. */
export const creditedText = (n: number | null) => (n === null ? null : `${num(n)} ${n === 1 ? "order" : "orders"}`);

/** One point on the retention curve: where in the video, and how many of the plays got there. With the length unknown it stays a share of the video, never seconds. */
export function curveRows(curve: CurvePoint[]): { key: string; where: string; reached: string | null; share: number | null }[] {
  return curve.map((p) => ({
    key: String(p.at),
    where: p.atSeconds !== null ? `${secondsText(p.atSeconds)} (${num(p.at * 100)}%)` : p.at >= 1 ? "The end" : `${num(p.at * 100)}% of the video`,
    reached: rateText(p.reachedRate),
    share: p.reachedRate,
  }));
}

/** Where most viewers leave: between which seconds when the length is known, otherwise between which shares of the video. */
export function largestDropText(v: Pick<VideoRead, "largestDrop">): string | null {
  const d = v.largestDrop;
  if (!d) return null;
  const where = d.fromSeconds !== null && d.toSeconds !== null ? `between ${secondsText(d.fromSeconds)} and ${secondsText(d.toSeconds)}` : `between ${STAGE_LABEL[d.stage]} of the video`;
  return `The biggest drop is ${where}: down ${num(d.rate * 100, 1)}%.`;
}

/** What to say about the video: the numbers, or why there are none. Too few plays shows no rates. */
export function videoSummary(v: VideoRead | null): { kind: "none" | "not-enough" | "no-data" | "known"; text: string | null } {
  if (!v) return { kind: "none", text: null };
  if (v.state === "INSUFFICIENT_SAMPLE") return { kind: "not-enough", text: v.reason ?? "Not enough views to read this video yet." };
  if (v.state === "NO_VIDEO_DATA") return { kind: "no-data", text: v.reason ?? "The platform did not report video numbers for this creative." };
  return { kind: "known", text: null };
}

export type FatigueRow = { weekStart: string; spend: number; ctr: string | null; cpm: string | null; frequency: string | null; hook: string | null; hold: string | null };
/** The four weeks, oldest first, for the fatigue read: frequency up while click or hook rate falls. */
export function weekRows(series: CreativeWeek[]): FatigueRow[] {
  return series.map((w) => ({ weekStart: w.weekStart, spend: w.spend, ctr: rateText(w.ctr), cpm: w.cpm === null ? null : num(w.cpm, 2), frequency: w.frequency === null ? null : num(w.frequency, 2), hook: rateText(w.hookRate), hold: rateText(w.holdRate) }));
}

/** Frequency and click rate moved the fatigue way over the weeks shown: frequency up and click rate (or hook rate) down. A hint to look, not a verdict. */
export function fatigueHint(series: CreativeWeek[]): string | null {
  const w = series.filter((x) => x.impressions >= 1000);
  if (w.length < 3) return null;
  const first = w[0]!, last = w[w.length - 1]!;
  const rate = (x: CreativeWeek) => x.ctr ?? x.hookRate;
  if (first.frequency === null || last.frequency === null || rate(first) === null || rate(last) === null || first.frequency <= 0 || rate(first)! <= 0) return null;
  const freqUp = (last.frequency - first.frequency) / first.frequency, rateDown = (rate(first)! - rate(last)!) / rate(first)!;
  return freqUp >= 0.2 && rateDown >= 0.2 ? `People are seeing it more often (frequency up ${num(freqUp * 100)}%) while ${last.ctr !== null && first.ctr !== null ? "the click rate" : "the hook rate"} fell ${num(rateDown * 100)}%. That can mean the creative is wearing out.` : null;
}
