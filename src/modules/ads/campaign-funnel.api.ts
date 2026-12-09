import { api } from "@/shared/lib/api";

/* Where each campaign loses its shoppers (backend AHM-260/264): GET /v1/stores/:storeId/tracking/campaign-funnel.
   Ad (clicks per impression) -> landing -> cart -> checkout start -> purchase, each against the store's other campaigns. Only the FIRST broken stage is named.
   A step that cannot be judged is UNKNOWN, never 0. "Purchase" here means the pixel saw checkout complete. Advice only. */

export type ChainStage = "AD" | "LANDING" | "CART" | "CHECKOUT" | "PURCHASE";
export type StepStatus = "OK" | "BROKEN" | "UNKNOWN";
export type ChainStep = { stage: ChainStage; label: string; status: StepStatus; /** Shoppers entering the stage (impressions for the ad). */ entered: number | null; /** Of those, how many moved on (clicks for the ad). */ moved: number | null; rate: number | null; /** The same rate for the store's other campaigns. */ reference: number | null; why: string | null };
export type CampaignChain = { campaignId: string; name: string; provider: "META" | "TIKTOK" | "GOOGLE_ADS"; sessions: number; firstBroken: ChainStage | null; adHealthy: boolean; steps: ChainStep[] };
export type CampaignFunnelState = "READY" | "NO_PAID_SESSIONS" | "TOO_FEW_LINKED" | "NOT_ENOUGH_SESSIONS";
export type CampaignFunnel = { state: CampaignFunnelState; range: { from: string; to: string; timezone?: string } | null; linkedShare: number | null; paidSessions: number; campaignSessions: number; chains: CampaignChain[]; notes: string[] };

export const getCampaignFunnel = (storeId: string) => api<CampaignFunnel>(`/v1/stores/${storeId}/tracking/campaign-funnel`);
