import { api } from "@/shared/lib/api";

/* Top creatives of the week (backend AHM-190): GET /v1/stores/:storeId/creatives/top?weeksAgo=&provider=&limit=
   Advice only: there is no write call to any ad platform, so nothing here pauses, edits or publishes an ad. */

export type CreativeProvider = "META" | "TIKTOK" | "GOOGLE_ADS";
export const CREATIVE_PROVIDERS: CreativeProvider[] = ["META", "TIKTOK", "GOOGLE_ADS"];
export type RankingBasis = "SHOPIFY_LAST_TOUCH_PURCHASES" | "PROVIDER_REPORTED_PURCHASES";
export type TopCreativesState = "OK" | "NO_RESULTS" | "NO_AD_ACCOUNT" | "BLOCKED";
export type FatigueState = "SIGNALS" | "NONE" | "UNKNOWN";
export type FatigueReason = "NOT_ENOUGH_IMPRESSIONS" | "LOW_SPEND" | "NO_FREQUENCY";

export type TopCreative = {
  rank: number; adId: string; provider: CreativeProvider; name: string; status: string | null; format: string | null;
  campaign: { id: string; name: string } | null;
  /** Any field can be null: the platform may not return it. */
  creative: { title: string | null; body: string | null; callToAction: string | null; imageUrl: string | null; thumbnailUrl: string | null; hasVideo: boolean } | null;
  currency: string | null;
  spend: number; impressions: number; clicks: number;
  /** A fraction (0.012 is 1.2%). Null when there were no impressions. */
  ctr: number | null;
  /** Null means Unknown: the platform reported none. */
  frequency: number | null;
  result: { basis: RankingBasis; basisLabel: string; purchases: number; costPerPurchase: number | null; providerReportedPurchases: number | null };
  fatigue: { state: FatigueState; reason: FatigueReason | null; changes: { frequency: number | null; ctr: number | null; cpa: number | null; roas: number | null }; magnitude: number };
};

export type TopCreativesResponse = {
  contractVersion: number;
  range: { from: string; to: string; timezone: string };
  comparison: { from: string; to: string };
  basis: {
    ranking: string; labels: Record<RankingBasis, string>; fatigue: string; minimumImpressionsToRank: number;
    fatigueThresholds: { minImpressions: number; minSpendShare: number; frequencyRise: number; ctrFall: number; cpaRise: number; roasFall: number };
  };
  state: TopCreativesState;
  /** The plan code when state is BLOCKED, for example PLAN_CHANNEL_SELECTION_REQUIRED. */
  blocked: string | null;
  items: TopCreative[];
  ranked: number;
  mixedBasis: boolean;
  excluded: { withoutResult: number; belowImpressions: number };
};

export type TopCreativesQuery = { weeksAgo?: number; provider?: CreativeProvider; limit?: number };

export function getTopCreatives(storeId: string, query: TopCreativesQuery = {}) {
  const q = new URLSearchParams();
  if (query.weeksAgo !== undefined) q.set("weeksAgo", String(query.weeksAgo));
  if (query.provider) q.set("provider", query.provider);
  if (query.limit) q.set("limit", String(query.limit));
  const s = q.toString();
  return api<TopCreativesResponse>(`/v1/stores/${storeId}/creatives/top${s ? `?${s}` : ""}`);
}
