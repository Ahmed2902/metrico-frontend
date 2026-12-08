import { api } from "@/shared/lib/api";

/* Money in & out statement (backend AHM-184): GET /v1/stores/:storeId/business-performance/money.
   Every line is { amount | null, knownAmount, state, coverage, sources, notes }. amount is null unless the state is KNOWN:
   show Unknown (never 0) and the known part as "at least". Nothing is converted: amounts are in the store currency. */

export type LineState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type MoneyLine = { amount: number | null; knownAmount: number; state: LineState; coverage: { known: number; total: number } | null; sources: string[]; notes: string[] };
export type AdProviderKey = "META" | "TIKTOK" | "GOOGLE_ADS";
/** Whether the channel has an account connected. A NOT_CONNECTED channel still has a spend line of 0, which means "nothing to count", not "no spend". UNKNOWN when the plan must pick a channel first. Absent on an older server. */
export type ChannelConnection = "CONNECTED" | "NOT_CONNECTED" | "UNKNOWN";

export type MoneyStatement = {
  orders: number;
  revenue: { grossSales: MoneyLine; discounts: MoneyLine; refunds: MoneyLine; netRevenue: MoneyLine; shippingCharged: MoneyLine };
  costs: {
    cogs: MoneyLine & { components?: { unit: MoneyLine; custom: MoneyLine } };
    shippingCost: MoneyLine;
    paymentFees: MoneyLine & { components?: { actual: MoneyLine; estimated: MoneyLine } };
    returnLoss: MoneyLine & { pendingAmount?: number };
    otherCosts: MoneyLine & { byCategory?: Record<string, number> };
  };
  shippingProfitLoss: MoneyLine;
  contributionBeforeAds: MoneyLine;
  adSpend: MoneyLine & { byChannel: Record<AdProviderKey, MoneyLine & { connection?: ChannelConnection }> };
  contributionAfterAds: MoneyLine;
  fixedCosts: MoneyLine;
  oneOffExpenses: MoneyLine;
  netProfit: MoneyLine;
};

export type MoneyDataQualityItem = { code: string; severity: "INFO" | "WARNING"; message: string; count?: number };
export type MoneyResponse = {
  range: { from: string; to: string; timezone: string };
  groupBy: "day" | "week" | "month";
  currency: string;
  courier: { connected: boolean; mode: string; lineModes?: Record<string, string>; refusedOrderLosses: { state: string; message: string } };
  orders: { total: number; cancelled: number; otherCurrency: number; counted: number };
  buckets: { from: string; to: string; statement: MoneyStatement }[];
  total: MoneyStatement;
  comparison: { range: { from: string; to: string }; total: MoneyStatement; changes: Record<string, { absolute: number; percent: number | null } | null> } | null;
  dataQuality: MoneyDataQualityItem[];
};

export type MoneyQuery = { from?: string; to?: string; days?: number; groupBy?: "day" | "week" | "month"; compare?: boolean };

export function getMoneyStatement(storeId: string, query: MoneyQuery = {}) {
  const q = new URLSearchParams();
  if (query.from && query.to) { q.set("from", query.from); q.set("to", query.to); } else if (query.days) q.set("days", String(query.days));
  if (query.groupBy) q.set("groupBy", query.groupBy);
  if (query.compare !== undefined) q.set("compare", String(query.compare));
  const s = q.toString();
  return api<MoneyResponse>(`/v1/stores/${storeId}/business-performance/money${s ? `?${s}` : ""}`);
}
