import { api } from "@/shared/lib/api";
import type { CreativeProvider } from "./creatives.api";

/* Creative analysis (backend AHM-242): hook, hold, retention, funnel and a diagnosis for each creative.
   GET /v1/stores/:storeId/creatives/analysis?days|from&to&provider&mediaType&limit
   GET /v1/stores/:storeId/creatives/analysis/:adId  -> { item }   (404 CREATIVE_ANALYSIS_NOT_FOUND)
   A number the platform did not report is null: Unknown, never 0. Results are platform-reported, not Shopify. Every comparison
   is against the account's own median, never an outside benchmark. */

export type MediaType = "VIDEO" | "IMAGE" | "UNKNOWN";
export type AnalysisState = "OK" | "NO_RESULTS" | "BLOCKED" | "NO_AD_ACCOUNT";
export type VideoState = "KNOWN" | "INSUFFICIENT_SAMPLE" | "NO_VIDEO_DATA";
export type RetentionStage = "START_TO_25" | "P25_TO_50" | "P50_TO_75" | "P75_TO_95" | "P95_TO_100";
export type DiagnosisCode = "WEAK_HOOK" | "GOOD_HOOK_POOR_HOLD" | "WATCHED_BUT_NOT_CLICKING" | "WEAK_CLICK" | "CLICKS_NOT_REACHING_CART" | "STRONG_ACROSS_FUNNEL";

export type VideoAnalysis = {
  state: VideoState; reason: string | null;
  /** Words for each rate. hook and hold are null where the platform has no such measure (Google Ads). Older servers send only hook and hold. */
  definitions: { hook: string | null; hold: string | null; views?: string | null; retention?: string | null } | null;
  /** What the retention shares are measured against: plays (Meta, TikTok) or impressions (Google Ads). Older servers do not send it. */
  retentionBase?: "PLAYS" | "IMPRESSIONS" | null;
  /** Plays for Meta and TikTok; video views for Google Ads. */
  plays: number | null;
  /** Google Ads only: video views divided by impressions. */
  viewRate?: number | null;
  hook: { seconds: number | null; views: number | null; rate: number | null; costPerView: number | null };
  hold: { label: string | null; views: number | null; rate: number | null; costPerView: number | null };
  averageWatchSeconds: number | null;
  retention: { p25: number | null; p50: number | null; p75: number | null; p95: number | null; p100: number | null };
  completionRate: number | null;
  largestDrop: { stage: RetentionStage; rate: number } | null;
};
export type FunnelStep = { key: string; label: string; count: number | null; rateFromPrevious: number | null };
export type Diagnosis = { code: DiagnosisCode; tone: "GOOD" | "WATCH"; title: string; summary: string; evidence: { metric: string; value: number; benchmark: number; unit: "RATE" | "CURRENCY" }[] };

export type CreativeAnalysis = {
  adId: string; provider: CreativeProvider; name: string; status: string | null; format: string | null; mediaType: MediaType; currency: string | null;
  campaign: { id: string; name: string } | null;
  creative: { title: string | null; body: string | null; callToAction: string | null; imageUrl: string | null; thumbnailUrl: string | null; hasVideo: boolean } | null;
  delivery: { spend: number; impressions: number; frequency: number | null; cpm: number | null };
  clicks: { clicks: number; linkClicks: number | null; ctr: number | null; linkCtr: number | null; cpc: number | null };
  video: VideoAnalysis | null;
  funnel: FunnelStep[];
  results: { label: string; purchases: number | null; purchaseValue: number | null; roas: number | null; costPerPurchase: number | null };
  change: { label: string; hookRatePoints: number | null; holdRatePoints: number | null; clickRatePoints: number | null; spend: number };
  diagnosis: { state: "READY" | "NEEDS_PEERS" | "INSUFFICIENT_SAMPLE"; items: Diagnosis[] };
};
export type PeerBenchmark = { provider: CreativeProvider; mediaType: MediaType; peers: number; hookRate: number | null; holdRate: number | null; clickRate: number | null; cartPerClick: number | null; costPerPurchase: number | null };
export type AnalysisMethod = { summary: string; thresholds: Record<string, number>; minimumImpressionsForRates: number };
type Base = { contractVersion: string; range: { from: string; to: string; days: number; timezone: string }; comparison: { from: string; to: string }; method: AnalysisMethod };
export type CreativeAnalysisResponse = Base & { state: AnalysisState; blocked: string | null; items: CreativeAnalysis[]; total?: number; benchmarks: PeerBenchmark[]; excluded: { belowImpressions: number | string } };
export type CreativeAnalysisDetail = Base & { item: CreativeAnalysis; benchmarks: PeerBenchmark[] };

export type AnalysisQuery = { days?: number; from?: string; to?: string; provider?: CreativeProvider; mediaType?: "VIDEO" | "IMAGE"; limit?: number };

function qs(q: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
const query = (q: AnalysisQuery) => qs({ ...(q.from && q.to ? { from: q.from, to: q.to } : { days: q.days }), provider: q.provider, mediaType: q.mediaType, limit: q.limit });

export const getCreativeAnalysis = (storeId: string, q: AnalysisQuery = {}) => api<CreativeAnalysisResponse>(`/v1/stores/${storeId}/creatives/analysis${query(q)}`);
export const getCreativeAnalysisItem = (storeId: string, adId: string, q: Omit<AnalysisQuery, "provider" | "mediaType" | "limit"> = {}) => api<CreativeAnalysisDetail>(`/v1/stores/${storeId}/creatives/analysis/${encodeURIComponent(adId)}${query(q)}`);
