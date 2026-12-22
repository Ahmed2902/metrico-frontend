import type { AdsData, CampaignRow, Channel, CreativeRow } from "@/modules/demo-data/types";

/* Ad manager rows for the demo store. The campaign and creative rows the demo data has (spend, clicks, purchases, platform revenue, ROAS) are kept as they are; the
   remaining columns (budget, reach, frequency, rates, days live, objective) are filled from the row's own id so they stay the same on every visit. Preview data, never
   mixed with Shopify numbers: every figure here is what the ad platform would report. A column the platform does not report is null and shows as a dash. */

export type AdStatus = "ACTIVE" | "PAUSED";
export type AdRow = {
  /** Real data: the ad account's currency. Null when the platform sent none, so the figure shows with no code. Missing on the sample rows. */
  currency?: string | null;
  id: string; name: string; channel: Channel; status: AdStatus; productId: string; productTitle: string; kind: "campaign" | "video" | "image" | "carousel";
  daily: number[];
  budget: number | null; spend: number; revenue: number | null; roas: number | null; salesAfterSpend: number | null; budgetUsedPct: number | null;
  results: number | null; costPerResult: number | null; costPerAddToCart: number | null; costPerPurchase: number | null;
  impressions: number | null; reach: number | null; frequency: number | null; cpm: number | null; ctr: number | null; costPerClick: number | null;
  lpvRate: number | null; atcRate: number | null; cvrOfLpv: number | null; clickToPurchase: number | null; avgOrder: number | null;
  viewRate3s: number | null; holdRate: number | null; outboundCtr: number | null;
  daysLive: number; objective: string;
  /** Real data: the ad's artwork, when the platform sends one. */
  imageUrl?: string | null;
};

/** An amount in the row's own currency. Two ad accounts can bill in two currencies: nothing is converted, and one row's code is never put on another's figure. */
export const inCurrency = (n: number, currency: string | null | undefined, digits = 0) =>
  `${currency ? `${currency} ` : ""}${digits ? n.toFixed(digits) : Math.round(n).toLocaleString("en-US")}`;
export const rowCurrency = (row: Pick<AdRow, "currency"> | null, fallback: string) => (row?.currency === undefined ? fallback : row.currency);

/** A steady number between 0 and 1 for a key and a slot, so the sample does not change on a reload. */
function unit(key: string, slot: number): number {
  let h = 2166136261 ^ slot;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return ((h >>> 0) % 10000) / 10000;
}
const between = (key: string, slot: number, lo: number, hi: number) => lo + unit(key, slot) * (hi - lo);
const OBJECTIVES = ["Sales", "Sales", "Traffic", "Sales", "Engagement"];
/** Google Ads does not report reach or a link-click funnel the way Meta does: those stay empty rather than invented. */
const reportsFunnel = (c: Channel) => c !== "google";

function fromParts(id: string, name: string, channel: Channel, productId: string, productTitle: string, kind: AdRow["kind"], daily: number[], spend: number, clicks: number, purchases: number, revenue: number, roas: number | null, paused: boolean): AdRow {
  const ctr = between(id, 1, 0.009, 0.026);
  const impressions = clicks > 0 ? Math.round(clicks / ctr) : Math.round(between(id, 2, 8000, 60000));
  const reach = reportsFunnel(channel) ? Math.round(impressions / between(id, 3, 1.15, 2.4)) : null;
  const lpv = reportsFunnel(channel) ? between(id, 4, 0.72, 0.9) : null;
  const atc = reportsFunnel(channel) ? between(id, 5, 0.12, 0.24) : null;
  const addToCarts = lpv !== null && atc !== null ? Math.round(clicks * lpv * atc) : null;
  const budget = Math.round(between(id, 6, 30, 260) / 10) * 10;
  const days = Math.max(1, daily.length);
  return {
    id, name, channel, status: paused ? "PAUSED" : "ACTIVE", productId, productTitle, kind, daily,
    budget, spend, revenue: purchases > 0 ? revenue : revenue > 0 ? revenue : 0, roas, salesAfterSpend: revenue > 0 ? Math.round(revenue - spend) : null,
    budgetUsedPct: spend > 0 ? Math.min(100, Number(((spend / days / budget) * 100).toFixed(1))) : null,
    results: purchases, costPerResult: purchases > 0 ? Number((spend / purchases).toFixed(2)) : null,
    costPerAddToCart: addToCarts ? Number((spend / addToCarts).toFixed(2)) : null, costPerPurchase: purchases > 0 ? Number((spend / purchases).toFixed(2)) : null,
    impressions, reach, frequency: reach ? Number((impressions / reach).toFixed(2)) : null, cpm: impressions > 0 ? Number(((spend / impressions) * 1000).toFixed(2)) : null,
    ctr: Number((ctr * 100).toFixed(1)), costPerClick: clicks > 0 ? Number((spend / clicks).toFixed(2)) : null,
    lpvRate: lpv === null ? null : Number((lpv * 100).toFixed(1)), atcRate: atc === null ? null : Number((atc * 100).toFixed(1)),
    cvrOfLpv: lpv !== null && clicks > 0 ? Number(((purchases / Math.max(1, clicks * lpv)) * 100).toFixed(1)) : null,
    clickToPurchase: clicks > 0 ? Number(((purchases / clicks) * 100).toFixed(1)) : null, avgOrder: purchases > 0 ? Number((revenue / purchases).toFixed(2)) : null,
    viewRate3s: kind === "video" ? Number(between(id, 7, 12, 36).toFixed(1)) : null, holdRate: kind === "video" ? Number(between(id, 8, 5, 20).toFixed(1)) : null,
    outboundCtr: reportsFunnel(channel) ? Number(between(id, 9, 0.8, 2.6).toFixed(1)) : null,
    daysLive: Math.round(between(id, 10, 4, 120)), objective: OBJECTIVES[Math.floor(unit(id, 11) * OBJECTIVES.length)]!,
  };
}

export function campaignRows(data: AdsData): AdRow[] {
  return data.campaigns.map((c: CampaignRow) => fromParts(c.id, c.name, c.channel, c.productId, c.productTitle, "campaign", c.daily, c.spend, c.clicks, c.purchases, c.reportedRevenue, c.roas.kind === "number" && typeof c.roas.value === "number" ? c.roas.value : null, unit(c.id, 20) < 0.12));
}

export function creativeRows(data: AdsData): AdRow[] {
  const kinds: AdRow["kind"][] = ["video", "image", "carousel"];
  return data.creatives.map((c: CreativeRow) => {
    const kind: AdRow["kind"] = c.video ? "video" : kinds[1 + Math.floor(unit(c.id, 30) * 2)]!;
    const aov = between(c.id, 31, 900, 2400);
    const revenue = Math.round(c.purchases * aov);
    const clicks = Math.round(between(c.id, 32, 0.011, 0.028) * Math.max(1, c.spend) * 40);
    return fromParts(c.id, c.name, c.channel, c.productId, c.productTitle, kind, [], c.spend, clicks, c.purchases, revenue, c.spend > 0 && revenue > 0 ? Number((revenue / c.spend).toFixed(2)) : null, unit(c.id, 33) < 0.2);
  });
}

export const COLUMN_SETS = [
  { id: "economics", label: "Economics", keys: ["budget", "spend", "roas", "costPerAddToCart", "costPerPurchase", "revenue", "salesAfterSpend", "budgetUsedPct"] },
  { id: "delivery", label: "Delivery", keys: ["budget", "spend", "impressions", "reach", "frequency", "cpm", "daysLive"] },
  { id: "engagement", label: "Engagement", keys: ["spend", "results", "costPerResult", "ctr", "cpm", "impressions"] },
  { id: "funnel", label: "Funnel", keys: ["spend", "ctr", "lpvRate", "atcRate", "cvrOfLpv", "costPerAddToCart", "costPerPurchase"] },
  { id: "creative", label: "Creative", keys: ["spend", "roas", "ctr", "frequency", "daysLive", "objective"] },
  { id: "all", label: "All columns", keys: ["budget", "spend", "roas", "costPerAddToCart", "costPerPurchase", "revenue", "budgetUsedPct", "results", "costPerResult", "ctr", "lpvRate", "atcRate", "cvrOfLpv", "frequency", "salesAfterSpend", "impressions", "reach", "cpm", "daysLive", "objective"] },
] as const;
export type ColumnSetId = (typeof COLUMN_SETS)[number]["id"];
