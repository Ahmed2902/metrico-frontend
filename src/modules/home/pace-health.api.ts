import { api } from "@/shared/lib/api";

/* Month pace (backend AHM-295) and the business health score (AHM-297), both under /v1/stores/:storeId/business-performance. Pace is a projection, never a result. A part left out
   of the score says why and is not a 0. null is Unknown. */
export type PaceFigure = { actual: number | null; projected: number | null };
export type MonthPace =
  | { state: "TOO_EARLY"; reason: string }
  | {
    state: "PROJECTED"; month: string; daysElapsed: number; daysLeft: number; daysInMonth: number; weekdayAdjusted: boolean;
    sales: PaceFigure; adSpend: PaceFigure; contributionAfterAds: PaceFigure; netProfit: PaceFigure;
    target: { status: "ON_PACE" | "AHEAD" | "BEHIND"; gap: number | null; target: number | null } | null;
    margin: { projected: number | null; target: number | null; gapPoints: number | null } | null; basis?: string; currency: string;
  };
export type HealthPart = { key: "margin" | "adEfficiency" | "cash" | "delivery" | "dataCoverage"; label: string; weight: number; score: number | null; value: number | null; valueLabel: string | null; leftOut: string | null; fixAt: "MONEY" | "ADS" | "DELIVERY" | "COSTS"; detail?: string | null };
export type HealthScore = { score: number | null; basedOn: { parts: number; of: number; label: string }; weakestPart: string | null; parts: HealthPart[]; history?: { from: string; to: string; score: number | null }[]; historyNote?: string | null; currency?: string };
export const getMonthPace = (storeId: string) => api<MonthPace>(`/v1/stores/${storeId}/business-performance/month-pace`);
export const getHealthScore = (storeId: string) => api<HealthScore>(`/v1/stores/${storeId}/business-performance/health-score`);
