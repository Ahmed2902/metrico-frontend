import { api } from "@/shared/lib/api";
import type { AdRow } from "./ad-manager.model";
import type { Channel } from "@/modules/demo-data/types";

/* The ad manager on real data (backend: GET /analytics/advertising/unified/manager). Everything is what the platform reports: results and revenue are platform-attributed, not Shopify.
   null means the platform does not report it and is shown as a dash, never 0. Rates are fractions (0 to 1). Frequency is only sent for a single-day range. */
export type ManagerQuery = {
  from: string; to: string; level: "campaign" | "ad"; page: number; limit: number; search?: string;
  provider?: "META" | "TIKTOK" | "GOOGLE_ADS"; status?: "ACTIVE" | "PAUSED"; activity?: "SPENDING" | "NO_SPEND"; sort?: string; direction?: "asc" | "desc";
};
type N = number | null;
export type ManagerItem = {
  id: string; name: string; status: string; effectiveStatus?: string; statusGroup: "ACTIVE" | "PAUSED" | "OTHER"; activity?: string; provider: "META" | "TIKTOK" | "GOOGLE_ADS"; accountName?: string | null; currency: string | null;
  objective: string | null; campaign?: { id: string; name: string } | null; budget: { amount: number; mode?: string } | null; spendShareOfBudget: N; daysLive: N;
  spend: number; impressions: N; clicks: N; results: N; revenue: N; roas: N; costPerResult: N; costPerPurchase: N; costPerAddToCart: N; cpm: N; ctrLink: N; lpvRate: N; atcRate: N; cvr: N; reach: N; frequency: N;
  spendSeries: { date: string; spend: N }[];
  media?: { format: string | null; imageUrl: string | null; thumbnailUrl: string | null; videoId: string | null } | null;
  creative?: { threeSecondViewRate: N; holdRate: N; outboundCtr: N; clickToPurchase: N; averageOrder: N } | null;
};
export type ManagerTotals = Partial<Record<"spend" | "impressions" | "clicks" | "results" | "revenue" | "roas" | "costPerResult" | "costPerPurchase" | "costPerAddToCart" | "cpm" | "ctrLink" | "lpvRate" | "atcRate" | "cvr" | "reach", N>>;
export type ManagerResponse = {
  level: string; window?: { from: string; to: string; days: number }; total: number; page: number; limit: number;
  counts?: { byProvider?: Record<string, number>; byStatus?: Record<string, number>; byActivity?: Record<string, number> };
  totals: ManagerTotals | null; totalsNote?: string | null; notes?: string[]; items: ManagerItem[];
};

export function getAdManager(storeId: string, q: ManagerQuery) {
  const p = new URLSearchParams({ from: q.from, to: q.to, level: q.level, page: String(q.page), limit: String(q.limit), sort: q.sort ?? "spend", direction: q.direction ?? "desc" });
  if (q.search?.trim()) p.set("search", q.search.trim());
  if (q.provider) p.set("provider", q.provider);
  p.set("status", q.status ?? "ALL");
  p.set("activity", q.activity ?? "ALL");
  return api<ManagerResponse>(`/v1/stores/${storeId}/analytics/advertising/unified/manager?${p.toString()}`);
}

const CHANNEL: Record<ManagerItem["provider"], Channel> = { META: "meta", TIKTOK: "tiktok", GOOGLE_ADS: "google" };
const pct = (v: N) => (v === null || v === undefined ? null : Number((v * 100).toFixed(1)));

/** A manager item as a table row. A day with no data row is left out of the trend, not drawn as 0. */
export function rowFromManagerItem(i: ManagerItem, kind: AdRow["kind"]): AdRow {
  const format = (i.media?.format ?? "").toUpperCase();
  if (kind !== "campaign") kind = i.media?.videoId || format.includes("VIDEO") ? "video" : format.includes("CAROUSEL") ? "carousel" : "image";
  return {
    id: i.id, name: i.name, currency: i.currency ?? null, channel: CHANNEL[i.provider], status: i.statusGroup === "ACTIVE" ? "ACTIVE" : "PAUSED", productId: "", productTitle: i.campaign?.name ?? "", kind,
    daily: i.spendSeries.map((d) => d.spend).filter((v): v is number => v !== null),
    budget: i.budget?.amount ?? null, spend: i.spend, revenue: i.revenue, roas: i.roas, salesAfterSpend: null,
    budgetUsedPct: pct(i.spendShareOfBudget), results: i.results, costPerResult: i.costPerResult, costPerAddToCart: i.costPerAddToCart, costPerPurchase: i.costPerPurchase,
    impressions: i.impressions, reach: i.reach, frequency: i.frequency, cpm: i.cpm, ctr: pct(i.ctrLink), costPerClick: null,
    lpvRate: pct(i.lpvRate), atcRate: pct(i.atcRate), cvrOfLpv: pct(i.cvr), clickToPurchase: pct(i.creative?.clickToPurchase ?? null), avgOrder: i.creative?.averageOrder ?? null,
    viewRate3s: pct(i.creative?.threeSecondViewRate ?? null), holdRate: pct(i.creative?.holdRate ?? null), outboundCtr: pct(i.creative?.outboundCtr ?? null),
    daysLive: i.daysLive ?? 0, objective: i.objective ?? "", imageUrl: i.media?.thumbnailUrl ?? i.media?.imageUrl ?? null,
  };
}
