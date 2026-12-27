import type { MonthPace } from "./pace-health.api";
import { api } from "@/shared/lib/api";
import { reasonText, type WithReasons } from "@/modules/products/unknown-reason";
import type { ScenarioResult as WhatIfScenario, WhatIfKey } from "@/modules/business-performance/what-if.api";

/* Business overview (backend AHM overview PR): GET /v1/stores/:storeId/business-performance/overview?from&to. Null is Unknown, shown as a dash, never 0.
   Memo lines in the profit breakdown are not subtracted. Cash missing is a right-now number with no series. */
export type BreakdownLine = { key: string; label: string; kind: "add" | "subtract" | "memo" | "total"; amount: number | null; knownAmount?: number | null; state?: string; note?: string | null };
export type DailyPoint = { date: string; value: number | null };
export type Overview = {
  currency?: string;
  profitBreakdown: BreakdownLine[];
  marginWarning: { threshold: number; thresholdSource?: string; actual: number | null; message: string } | null;
  kpiSeries: {
    roas?: { basis: string; /** What the number counts, in the server's words. */ note?: string; daily: DailyPoint[] };
    rtoExposure?: { state: string; total: number | null; knownTotal?: number | null; returnedParcels?: number | null; daily: DailyPoint[] };
    cashMissing?: { state: string; value: number | null; note?: string | null };
  };
  /** Rates are percents from 0 to 100. */
  rtoByCity?: { state: "AVAILABLE" | "NEEDS_COURIER" | "UNAVAILABLE"; storeReturnRate?: number | null; rows: { area: string; parcels: number; returned: number; returnRate: number | null; previousReturnRate: number | null; vsStore: number | null }[] };
  monthSoFar?: { state: string; from?: string; to?: string; /** The month's projection, the same read as Goal progress. */ pace?: MonthPace | null; /** Absent when the month could not be read. */ cumulative?: { date: string; netRevenue: number | null }[] };
  platformClaim?: { state: string; storeSales: number | null; claimed: number | null; percentOfStoreSales: number | null; overClaim?: boolean | null; byPlatform?: { platform: string; claimed: number | null }[]; unavailable?: unknown[]; note?: string | null };
};
export const getOverview = (storeId: string, range: { from: string; to: string }) =>
  api<Overview>(`/v1/stores/${storeId}/business-performance/overview?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`);

/** Top five products by revenue, from the products leaderboard. */
export type TopSku = { rank: number; title: string; revenue: number | null; units: number; /** Why revenue is null, in words. */ why?: string };
export async function getTopSkus(storeId: string, range: { from: string; to: string }): Promise<{ currency: string; items: TopSku[] }> {
  const r = await api<{ currency: string; items: { rank: number; product: { title: string }; current: { netProductRevenue: number | null; netUnits: number } & WithReasons }[] }>(
    `/v1/stores/${storeId}/analytics/products/leaderboard?limit=5&sort=REVENUE&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`);
  return { currency: r.currency, items: r.items.map((i) => ({ rank: i.rank, title: i.product.title, revenue: i.current.netProductRevenue, units: i.current.netUnits, why: i.current.netProductRevenue === null ? reasonText(i.current.unknownReasons?.netProductRevenue, i.current.unknownRevenueLines) ?? undefined : undefined })) };
}

/** What-if scenarios in one call (up to 6): POST /business-performance/what-if/scenarios. Each column overrides today's per-order figures; the server works out every result. */
export type ScenarioOverrides = Partial<Record<WhatIfKey, number>>;
export type AdTargetKind = "roas" | "adSpend" | "adCostPerOrder" | "netProfit";
export type AdTarget = { kind: AdTargetKind; value: number };
/** What the ad plan comes to in one column; null is Unknown (for example net profit when fixed costs are not known). */
export type AdPlan = { roas: number | null; adSpend: number | null; adCostPerOrder: number | null; netProfit: number | null; netMargin: number | null };
export type ScenarioColumn = { label: string; scenario: WhatIfScenario; inputs?: Record<string, number | null>; adPlan?: AdPlan; adPlanBasis?: "TYPED" | "TODAYS_AD_SPEND" };
export const postScenarios = (storeId: string, scenarios: { label: string; overrides: ScenarioOverrides; adTarget?: AdTarget }[]) =>
  api<{ today: WhatIfScenario; currentRoas: number | null; scenarios: ScenarioColumn[] }>(`/v1/stores/${storeId}/business-performance/what-if/scenarios`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenarios }) });
