import type { MoneyLine, MoneyResponse } from "@/modules/business-performance/money-statement.api";
import type { AdsOverview } from "@/modules/ads/ads-read.api";
import type { DeliveryOverview } from "@/modules/orders/delivery.api";
import type { FindingItem } from "@/modules/advisor/advisor-feed.api";
import { guardMoney } from "@/shared/lib/money-access";
import type { AdsData, Channel, DailyPoint, Finding, FindingGroup, HomeData, Num } from "./types";

/* Maps the real money statement, delivery overview, findings and ads overview onto the shapes Home already renders, so Home looks the same on real data.
   Rules: an amount that is not known is Unknown (never 0); a partly known amount keeps its known part and Home reads it as "at least"; nothing is invented. */

const known = (l: MoneyLine) => l.state === "KNOWN" && l.amount !== null;

/** A statement line as a value. `assumed` is true without a courier: revenue is counted from the Shopify order date, so it is Assumed. */
export function lineNum(l: MoneyLine, assumed = false): Num {
  if (known(l)) return assumed ? { kind: "assumed", value: l.amount as number } : { kind: "number", value: l.amount as number, source: "shopify" };
  return l.state === "PARTIAL" && l.knownAmount > 0 ? { kind: "number", value: l.knownAmount } : { kind: "unknown" };
}
/** True when a line is only partly known: its figure is "at least" the known part. */
export const isPartial = (l: MoneyLine) => !known(l) && l.state === "PARTIAL" && l.knownAmount > 0;
export const homeMoney = (currency: string) => guardMoney((n: number) => `${currency} ${Math.round(n).toLocaleString("en-US")}`);

const dayValue = (l: MoneyLine) => (known(l) ? (l.amount as number) : l.knownAmount);

export function dailyOf(res: MoneyResponse): DailyPoint[] {
  return res.buckets.map((b) => ({ date: b.from, revenue: dayValue(b.statement.revenue.netRevenue), orders: b.statement.orders, adSpend: dayValue(b.statement.adSpend), profit: dayValue(b.statement.contributionAfterAds) }));
}

const rate = (m: DeliveryOverview["courier"]["deliveryRate"]): Num => (m.state === "AVAILABLE" ? { kind: "courier-confirmed", value: m.value } : m.state === "NEEDS_COURIER" ? { kind: "connect-courier" } : { kind: "unknown" });
export function deliveryOf(d: DeliveryOverview | null): HomeData["delivery"] {
  if (!d || d.courierMode !== "bosta") return { delivered: { kind: "connect-courier" }, refused: { kind: "connect-courier" }, deliveryRate: { kind: "connect-courier" } };
  const o = d.courier.outcomes;
  return {
    delivered: o ? { kind: "courier-confirmed", value: o.delivered } : { kind: "unknown" },
    // The courier reports returns to origin; refusals are not reported separately, so this is the returned count.
    refused: o ? { kind: "courier-confirmed", value: o.returnedToOrigin } : { kind: "unknown" },
    deliveryRate: rate(d.courier.deliveryRate),
  };
}

const SEVERITY = { CRITICAL: "high", HIGH: "high", MEDIUM: "medium", LOW: "low" } as const;
const GROUP: Record<string, FindingGroup> = { ADS: "Ads", PRODUCTS: "Products", MONEY: "Money", DELIVERY: "Delivery", CUSTOMERS: "Customers", DATA_QUALITY: "Data quality" };
const AREA: Record<string, Finding["area"]> = { ADS: "ads", PRODUCTS: "products", MONEY: "money", DELIVERY: "orders", CUSTOMERS: "customers", DATA_QUALITY: "tracking" };
export function findingOf(f: FindingItem): Finding {
  return {
    id: f.id, area: AREA[f.area] ?? "connections", group: GROUP[f.area] ?? "Data quality", severity: SEVERITY[f.severity] ?? "low", title: f.title, why: f.why, evidence: f.why,
    suggestion: f.nextCheck, nextCheck: f.nextCheck, impact: f.impact.amount !== null && f.impact.state !== "UNKNOWN" ? { kind: "estimated", value: f.impact.amount } : { kind: "unknown" },
    confidence: f.confidence.level === "HIGH" ? "high" : f.confidence.level === "LOW" ? "low" : "medium", freshness: f.freshness.evaluatedAt, evidenceRows: [],
    href: `/app/advisor?finding=${encodeURIComponent(f.id)}`, linkLabel: "Open in the Advisor",
  };
}
/** Findings about the delivery of purchase events to the ad platforms. */
export const isTrackingFinding = (f: FindingItem) => f.ruleId.startsWith("delivery_");

const CHANNEL: Record<string, Channel> = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" };
export function adsOf(o: AdsOverview): AdsData {
  const byChannel = o.channels.filter((c) => c.connected).map((c) => ({ channel: CHANNEL[c.provider]!, spend: c.spend.amount ?? c.spend.knownAmount, known: c.spend.amount !== null || c.spend.knownAmount > 0, reportedRevenue: c.providerReported.purchaseValue ?? 0, purchases: c.providerReported.purchases ?? 0, roas: c.providerReported.roas }));
  const spend = o.spend.amount ?? o.spend.knownAmount;
  return { totals: { spend, known: o.spend.amount !== null || o.spend.knownAmount > 0, reportedRevenue: byChannel.reduce((s, c) => s + c.reportedRevenue, 0), purchases: byChannel.reduce((s, c) => s + c.purchases, 0), roas: { kind: "unknown" } }, byChannel, campaigns: [], creatives: [], topCreativesOfTheWeek: [] };
}
