import { api } from "@/shared/lib/api";

/* Month pace (backend AHM-295) and the business health score (AHM-297), both under /v1/stores/:storeId/business-performance. Pace is a projection, never a result. A part left out
   of the score says why and is not a 0. null is Unknown. */
export type PaceFigure = { actual: number | null; projected: number | null };
export type MonthPace =
  | { state: "TOO_EARLY"; reason: string }
  | {
    state: "PROJECTED"; month: string; daysElapsed: number; daysLeft: number; daysInMonth: number; weekdayAdjusted: boolean;
    sales: PaceFigure; adSpend: PaceFigure; /** So far only: it is in the projected profit, not projected on its own. Only when it is a cost. */ adVat?: { actual: number | null }; contributionAfterAds: PaceFigure; netProfit: PaceFigure;
    target: { status: "ON_PACE" | "AHEAD" | "BEHIND"; gap: number | null; target: number | null } | null;
    margin: { projected: number | null; target: number | null; gapPoints: number | null } | null; basis?: string; currency: string; /** Set when a full day of ad spend is not read yet. Null or absent: nothing to say. */ adSpendKnownThrough?: string | null;
  };
export type HealthPart = { key: "margin" | "adEfficiency" | "cash" | "delivery" | "dataCoverage"; label: string; weight: number; score: number | null; value: number | null; valueLabel: string | null; leftOut: string | null; fixAt: "MONEY" | "ADS" | "DELIVERY" | "COSTS"; detail?: string | null };
export type HealthScore = { score: number | null; basedOn: { parts: number; of: number; label: string }; weakestPart: string | null; parts: HealthPart[]; history?: { from: string; to: string; score: number | null }[]; historyNote?: string | null; currency?: string;
  groups?: { key: "profitability" | "ads" | "operations"; label: string; score: number | null }[]; label?: string | null; delta?: number | null; deltaNote?: string | null;
  strongest?: { key: string; label: string; score: number | null; display: string | null } | null; mainRisk?: { key: string; label: string; score: number | null; display: string | null } | null };
export const getMonthPace = (storeId: string, demo = false) => api<MonthPace>(`/v1/stores/${storeId}/business-performance/month-pace`, {}, demo ? { serverDemo: true } : {});
export const getHealthScore = (storeId: string) => api<HealthScore>(`/v1/stores/${storeId}/business-performance/health-score`);

/* Orders that need attention (backend AHM-314): GET /v1/stores/:storeId/orders/needs-attention. Risky orders are Not available yet, never 0. */
export type AttentionCheck =
  | { key: "UNFULFILLED_ORDERS"; state: string; count: number | null; hours: number; oldestHoursOpen: number | null; orderNumbers: string[]; title: string; adminUrl: string | null }
  | { key: "RISKY_ORDERS"; state: "NOT_AVAILABLE"; reason: string };
export type NeedsAttention = { items?: unknown[]; count: number; checks: AttentionCheck[]; empty: boolean };
export const getNeedsAttention = (storeId: string) => api<NeedsAttention>(`/v1/stores/${storeId}/orders/needs-attention`);

/* Guardrails (backend AHM-292): GET /v1/stores/:storeId/business-performance/guardrails. UNKNOWN is not fine; NEEDS_COURIER says so; NOT_SET is no limit. */
export type GuardrailState = "CROSSED" | "OK" | "NOT_SET" | "UNKNOWN" | "NEEDS_COURIER";
export type GuardrailItem = { key: "MAX_DAILY_AD_SPEND" | "MAX_DAILY_AD_SPEND_META" | "MAX_DAILY_AD_SPEND_TIKTOK" | "MAX_DAILY_AD_SPEND_GOOGLE" | "MAX_CAMPAIGN_SPEND_SHARE" | "MIN_CASH_POSITION" | "MIN_CONTRIBUTION_MARGIN" | "MAX_REFUSAL_RATE"; title: string; state: GuardrailState; limit: number | null; actual: number | null; amountAtStake: number | null; daysOver?: number | null; message?: string | null };
export type Guardrails = { currency: string; courierConnected: boolean; items: GuardrailItem[]; crossed?: GuardrailItem[]; anySet: boolean };
export const getGuardrails = (storeId: string) => api<Guardrails>(`/v1/stores/${storeId}/business-performance/guardrails?days=30`);
