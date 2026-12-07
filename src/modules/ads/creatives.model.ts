import { guardMoney } from "@/shared/lib/money-access";
import type { CreativeProvider, FatigueReason, TopCreative } from "./creatives.api";

/* Words and formatting for top creatives. Pure functions. */

export const PROVIDER_LABEL: Record<CreativeProvider, string> = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads (Beta)" };
/** The design system's channel keys. */
export const PROVIDER_CHANNEL: Record<CreativeProvider, "meta" | "tiktok" | "google"> = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" };
export const WEEK_OPTIONS = [0, 1, 2, 3, 4].map((n) => ({ value: n, label: n === 0 ? "Last full week" : n === 1 ? "The week before" : `${n + 1} weeks ago` }));
export const FATIGUE_REASON: Record<FatigueReason, string> = {
  NOT_ENOUGH_IMPRESSIONS: "Not enough impressions in one of the two weeks to judge.",
  LOW_SPEND: "Too little spend to judge.",
  NO_FREQUENCY: "This platform does not report frequency.",
};

const n0 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const money = guardMoney((n: number, currency: string | null, fallback: string) => `${currency ?? fallback} ${Math.abs(n) < 100 ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : n0(n)}`);
export const ctrText = (ctr: number | null) => (ctr === null ? "Unknown" : `${(ctr * 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`);
export const frequencyText = (f: number | null) => (f === null ? "Unknown" : f.toLocaleString("en-US", { maximumFractionDigits: 2 }));
export const costPerPurchaseText = (c: number | null, currency: string | null, fallback: string) => (c === null ? "Unknown" : money(c, currency, fallback));

/** A fatigue tag is shown only when the symptoms are present. NONE and UNKNOWN show no tag. */
export const showFatigueTag = (item: Pick<TopCreative, "fatigue">) => item.fatigue.state === "SIGNALS";
export const fatigueReason = (item: Pick<TopCreative, "fatigue">) => (item.fatigue.state === "UNKNOWN" && item.fatigue.reason ? FATIGUE_REASON[item.fatigue.reason] : null);

/** "frequency up 25%" style lines for a fatigued ad. Only changes that are present are listed. */
export function fatigueChanges(item: Pick<TopCreative, "fatigue">): string[] {
  const c = item.fatigue.changes;
  const pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`;
  const out: string[] = [];
  if (c.frequency !== null) out.push(`Frequency ${c.frequency >= 0 ? "up" : "down"} ${pct(c.frequency)}`);
  if (c.ctr !== null) out.push(`Click-through ${c.ctr >= 0 ? "up" : "down"} ${pct(c.ctr)}`);
  if (c.cpa !== null) out.push(`Cost per purchase ${c.cpa >= 0 ? "up" : "down"} ${pct(c.cpa)}`);
  if (c.roas !== null) out.push(`ROAS ${c.roas >= 0 ? "up" : "down"} ${pct(c.roas)}`);
  return out;
}

/** Shopify-backed purchases are first-party; the platform's own count is not Shopify truth. */
export const isShopifyBacked = (item: Pick<TopCreative, "result">) => item.result.basis === "SHOPIFY_LAST_TOUCH_PURCHASES";
export const picture = (item: Pick<TopCreative, "creative">) => item.creative?.thumbnailUrl ?? item.creative?.imageUrl ?? null;
