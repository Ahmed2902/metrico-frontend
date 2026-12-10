import { api } from "@/shared/lib/api";
import type { CreativeProvider } from "./creatives.api";

/* Creative reads (backend AHM-259/265): GET /v1/stores/:storeId/creatives/reads?limit=25 (1 to 60). One read per creative from the platform's own numbers,
   over four whole store-local weeks ending yesterday. Needs the money capability: a viewer gets 403, so the page is not shown to them.
   A number the platform did not report is null, never 0. Advice only. */

export type EvidenceLevel = "HIGH" | "MEDIUM" | "LOW";
export type RetentionStage = "START_TO_25" | "P25_TO_50" | "P50_TO_75" | "P75_TO_95" | "P95_TO_100";
export type CurvePoint = { /** Share of the video: 0.25, 0.5, 0.75, 0.95 or 1. */ at: number; reachedRate: number | null; /** Null when the video length is not known. */ atSeconds: number | null };
export type CreativeWeek = { weekStart: string; spend: number; impressions: number; plays: number | null; ctr: number | null; cpm: number | null; frequency: number | null; hookRate: number | null; holdRate: number | null };
export type VideoRead = {
  state: "KNOWN" | "INSUFFICIENT_SAMPLE" | "NO_VIDEO_DATA"; reason: string | null; plays: number | null;
  hookSeconds: number | null; hookRate: number | null; holdLabel: string | null; holdRate: number | null;
  lengthSeconds: number | null; averageWatchSeconds: number | null; averageWatchShare: number | null;
  curve: CurvePoint[]; largestDrop: { stage: RetentionStage; rate: number; fromSeconds: number | null; toSeconds: number | null } | null;
};
export type CreativeRead = {
  creativeId: string; provider: CreativeProvider; media: "VIDEO" | "IMAGE"; name: string | null; title: string | null; thumbnailUrl: string | null; imageUrl: string | null;
  productId: string | null; objective: string | null; adIds: string[]; campaignIds: string[]; currency: string | null; ageDays: number | null;
  current: { spend: number; spendShare: number | null; impressions: number; ctr: number | null; cpm: number | null; frequency: number | null; platformPurchases: number | null; creditedOrders: number | null };
  video: VideoRead | null; series: CreativeWeek[]; evidence: { level: EvidenceLevel; limits: string[] };
};
export type CreativeReads = {
  contractVersion: string; state: "OK" | "NO_RESULTS" | "BLOCKED"; blocked: string | null;
  window: { from: string; to: string; timezone: string; weekStarts: string[] };
  method: { summary: string; limit: string; rules: unknown }; total: number; items: CreativeRead[];
};

export const getCreativeReads = (storeId: string, limit = 25) => api<CreativeReads>(`/v1/stores/${storeId}/creatives/reads?limit=${Math.min(60, Math.max(1, Math.round(limit)))}`);
