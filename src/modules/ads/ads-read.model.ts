import { guardMoney } from "@/shared/lib/money-access";
import type { AdsChannel, AdsRegion, ChannelSpend, SpendState } from "./ads-read.api";

/* Words and formatting for the Ads page. Pure functions. Unknown is never 0. */

export const money = guardMoney((n: number, currency: string) => `${currency} ${Math.abs(n) < 100 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
export const percent = (fraction: number) => `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
export const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const ratio = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}x`;
/** A value that may be missing: null is Unknown, never 0. */
export const orUnknown = (n: number | null, fmt: (n: number) => string) => (n === null ? "Unknown" : fmt(n));

/** Spend as text: known amount, or Unknown with the known part as "at least". */
export function describeSpend(s: Pick<ChannelSpend, "amount" | "knownAmount" | "state">, currency: string): { text: string; known: boolean; atLeast: string | null } {
  if (s.state === "KNOWN" && s.amount !== null) return { text: money(s.amount, currency), known: true, atLeast: null };
  return { text: "Unknown", known: false, atLeast: s.knownAmount > 0 ? `At least ${money(s.knownAmount, currency)}` : null };
}

export const STATE_NOTE: Record<SpendState, string> = { KNOWN: "", PARTIAL: "Only part of the orders carry attribution evidence", UNKNOWN: "No order has attribution evidence yet" };
export const FRESHNESS_LABEL = { FRESH: "Up to date", STALE: "Stale: no sync for 48 hours", NO_DATA: "No data yet" } as const;
export const FX_LABEL = {
  SAME_CURRENCY: "Same currency as the store",
  CONVERTED: "Another currency: converted at each day's rate",
  NOT_CONVERTED: "Another currency, with no exchange rate: left out of spend",
  UNKNOWN_CURRENCY: "Unknown currency: left out of spend",
  NO_ACCOUNT: "No ad account",
} as const;

/** Channels that have anything to show in the spend split: a known amount above zero. */
export const spendSegments = (channels: AdsChannel[]) => channels.filter((c) => c.spend.state === "KNOWN" && c.spend.amount !== null && c.spend.amount > 0);

/** What a region's delivery cell says. Rates only with enough finished shipments; below that, counts only. */
export function describeDelivery(region: Pick<AdsRegion, "delivery">): { kind: "needs-courier" | "counts"; text: string } | { kind: "rates"; text: string; failed: string; finished: number } {
  const d = region.delivery;
  if (d.state === "NEEDS_COURIER") return { kind: "needs-courier", text: d.message };
  const counts = `${d.delivered} delivered · ${d.returned} returned · ${d.failed} failed (${d.finished} finished of ${d.shipments} shipments)`;
  if (d.lowSample || d.deliveryRate === null) return { kind: "counts", text: `${counts}. Too few finished shipments for a rate.` };
  return { kind: "rates", text: `${percent(d.deliveryRate)} delivered · ${d.returnRate === null ? "Unknown" : percent(d.returnRate)} returned · ${d.failedRate === null ? "Unknown" : percent(d.failedRate)} failed (${d.finished} finished)`, failed: d.failedRate === null ? "Unknown" : percent(d.failedRate), finished: d.finished };
}

/** What kind of group an entity is, in a merchant's words. Asset groups (Performance Max) have no ads of their own. */
export const GROUP_KIND: Record<string, { label: string; perAd: boolean }> = {
  AD_SET: { label: "Ad set", perAd: true },
  AD_GROUP: { label: "Ad group", perAd: true },
  ASSET_GROUP: { label: "Asset group", perAd: false },
};
export const groupKindOf = (metadata: Record<string, unknown> | undefined) => {
  const k = typeof metadata?.groupKind === "string" ? metadata.groupKind : null;
  return k ? (GROUP_KIND[k] ?? { label: k.toLowerCase().replace(/_/g, " "), perAd: true }) : null;
};

/** Google campaign types in words: PERFORMANCE_MAX -> Performance Max. */
export const campaignTypeLabel = (t: string) => (t === "UNKNOWN" ? "Type not reported" : t.toLowerCase().split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "));

/** A trend day as a value for a metric, or null when the day has no data or the platform reported none. */
export const dayValue = (d: { hasData: boolean } & Record<string, unknown>, key: string): number | null => (d.hasData && typeof d[key] === "number" ? (d[key] as number) : null);
