/* The one shape every screen metric comes back in (backend AHM-315, metric-shape.ts). The screens render what the API sends:
   this file only reads the shape. It never works out a change, a share or a previous period, and it never turns an unknown number into 0. */

export type MetricState = "MEASURED" | "ESTIMATED" | "ASSUMED" | "COURIER_CONFIRMED" | "UNKNOWN";
export type MetricGoodWhen = "up" | "down";
export type MetricChange = { absolute: number; /** Null when the previous value is 0, so there is nothing to divide by. */ percent: number | null };
export type MetricSeriesPoint = { /** YYYY-MM-DD, store-local. */ date: string; value: number | null };
export type MetricSeries = { current: MetricSeriesPoint[]; /** Same length as `current`; point i is the same offset into the previous period. */ previous: MetricSeriesPoint[] };

export type Metric = {
  /** The number for the range. Null when it is not fully known. */
  value: number | null;
  /** What is known when `value` is null because only part of it is. */
  knownValue: number | null;
  state: MetricState;
  /** Same metric for the previous period. Null when there was no data, never 0 for "no data". */
  previous: number | null;
  change: MetricChange | null;
  goodWhen: MetricGoodWhen;
  series: MetricSeries | null;
  /** Percent (0 to 100) of a parent total. */
  share: number | null;
  /** Connections that fed it, for example SHOPIFY, META, BOSTA, MANUAL. */
  sources: string[];
  coverage: { known: number; total: number } | null;
};

export type ChangeTone = "good" | "bad" | "flat";

/** How a change reads: green when it moved in the good direction, red when it moved the other way, flat when there is no change to colour (no previous value, an unknown value, or no movement). */
export function changeTone(metric: Pick<Metric, "change" | "goodWhen">): ChangeTone {
  const change = metric.change;
  if (!change || change.absolute === 0) return "flat";
  return (change.absolute > 0) === (metric.goodWhen === "up") ? "good" : "bad";
}

export const isUnknown = (metric: Pick<Metric, "value" | "state">) => metric.value === null || metric.state === "UNKNOWN";

export const STATE_LABEL: Record<Exclude<MetricState, "MEASURED" | "UNKNOWN">, string> = { ESTIMATED: "Estimated", ASSUMED: "Assumed", COURIER_CONFIRMED: "Courier-confirmed" };
export const STATE_TONE: Record<Exclude<MetricState, "MEASURED" | "UNKNOWN">, "estimated" | "assumed" | "confirmed"> = { ESTIMATED: "estimated", ASSUMED: "assumed", COURIER_CONFIRMED: "confirmed" };

export const SOURCE_NAME: Record<string, string> = { SHOPIFY: "Shopify", META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads", GOOGLE: "Google Ads", BOSTA: "Bosta", MANUAL: "Manual" };
export const sourceName = (source: string) => SOURCE_NAME[source] ?? source.charAt(0) + source.slice(1).toLowerCase();

export type Formatter = (value: number) => string;
const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const signed = (n: number, text: string) => (n > 0 ? `+${text}` : n < 0 ? `−${text.replace(/^-/, "")}` : text);

/** The words for a change: the percent the API sent, or the absolute change when there is no percent (previous was 0). Never a made-up 0%. */
export function changeText(change: MetricChange, format: Formatter): string {
  return change.percent !== null ? signed(change.percent, `${nf.format(Math.abs(change.percent))}%`) : signed(change.absolute, format(Math.abs(change.absolute)));
}

/** Spoken form of the change chip: the direction, the amount and whether it is good, since colour alone is not enough. */
export function changeLabel(metric: Pick<Metric, "change" | "goodWhen">, format: Formatter): string {
  if (!metric.change) return "No previous period to compare with";
  const tone = changeTone(metric);
  if (tone === "flat") return "No change compared with the previous period";
  const direction = metric.change.absolute > 0 ? "Up" : "Down";
  return `${direction} ${changeText(metric.change, format).replace(/^[+−]/, "")} compared with the previous period, ${tone === "good" ? "better" : "worse"}`;
}

/** Points of a series without gaps, for a sparkline. A day with no value is skipped, never drawn as 0. */
export const knownPoints = (points: MetricSeriesPoint[]) => points.filter((p) => p.value !== null).map((p) => p.value as number);
