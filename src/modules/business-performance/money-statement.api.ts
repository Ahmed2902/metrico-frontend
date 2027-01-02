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
  /** `taxInPrices`: the VAT that was inside prices, taken out of sales (backend docs/SALES_WITHOUT_TAX.md). Only for a store that counts sales without it. */
  revenue: { grossSales: MoneyLine; discounts: MoneyLine; refunds: MoneyLine; taxInPrices?: MoneyLine; netRevenue: MoneyLine; shippingCharged: MoneyLine };
  /** All VAT customers paid, also when it was added on top. Information only, never subtracted. */
  taxCollected?: MoneyLine;
  costs: {
    cogs: MoneyLine & { components?: { unit: MoneyLine; custom: MoneyLine } };
    shippingCost: MoneyLine;
    paymentFees: MoneyLine & { components?: { actual: MoneyLine; estimated: MoneyLine; /** Fees Paymob or Kashier reported. Absent on a server without them. */ gateway?: MoneyLine } };
    returnLoss: MoneyLine & { pendingAmount?: number };
    otherCosts: MoneyLine & { byCategory?: Record<string, number> };
  };
  shippingProfitLoss: MoneyLine;
  contributionBeforeAds: MoneyLine;
  adSpend: MoneyLine & { byChannel: Record<AdProviderKey, MoneyLine & { connection?: ChannelConnection }> };
  /** VAT on ad bills, on top of the spend. Only for a store that does not get VAT back and said the rate. */ adVat?: MoneyLine;
  contributionAfterAds: MoneyLine;
  fixedCosts: MoneyLine;
  oneOffExpenses: MoneyLine;
  netProfit: MoneyLine;
};

export type MoneyDataQualityItem = { code: string; severity: "INFO" | "WARNING"; message: string; count?: number; /** The ad codes name their channel and the last day read. */ provider?: AdProviderKey; date?: string | null };
/** How far a channel's spend is known. */
export type AdChannelRead = { provider: AdProviderKey; state: "CURRENT" | "STOPPED" | "DISCONNECTED"; knownThrough: string | null };
export type MoneyResponse = {
  range: { from: string; to: string; timezone: string };
  groupBy: "day" | "week" | "month";
  currency: string;
  courier: { connected: boolean; mode: string; lineModes?: Record<string, string>; refusedOrderLosses: { state: string; message: string } };
  revenueBasis?: RevenueBasisInfo;
  /** `orderDate` says in words how orders are dated under the basis that was applied. */
  basis?: { orderDate?: string };
  orders: { total: number; cancelled: number; otherCurrency: number; counted: number };
  /** `totalCosts` is null when a cost of the period is Unknown. */
  buckets: { from: string; to: string; statement: MoneyStatement; totalCosts?: number | null; /** What is known of it when it is null. */ knownTotalCosts?: number | null }[];
  total: MoneyStatement;
  comparison: { range: { from: string; to: string }; total: MoneyStatement; changes: Record<string, { absolute: number; percent: number | null } | null>; /** What moved net profit, as ready sentences in order. Absent on an older server. */ why?: string[] } | null;
  dataQuality: MoneyDataQualityItem[];
  /** Null while the store does not check it; absent on an older server. */
  adChannels?: AdChannelRead[] | null;
  /** Where the money stands, stage by stage, from real sources. Absent on an older server. */
  moneyFlow?: MoneyFlow;
  /** Every line in the shared metric shape (backend AHM-315): previous, change, goodWhen, daily series. Absent on an older server. */
  metrics?: Record<string, import("@/shared/design-system/kit").Metric>;
};

/* Money flow (backend, 2026-12-12): Shopify sales, what is left after every cost, what Bosta collected after its fees,
   and card payments after gateway fees. Each stage uses the day its source reports, with no assumed delay.
   A source that is not connected is NOT_CONNECTED, never 0. A PARTIAL stage has amount null and its known part in knownAmount. */
export type FlowState = LineState | "NOT_CONNECTED";
export type FlowStage = {
  id: "SHOPIFY_SALES" | "AFTER_COSTS" | "COURIER_CASH" | "GATEWAY_CASH";
  label: string;
  amount: number | null;
  knownAmount: number;
  state: FlowState;
  source: "SHOPIFY" | "METRICO" | "BOSTA" | "PAYMENT_GATEWAYS";
  notes: string[];
};
export type MoneyFlow = {
  stages: FlowStage[];
  received: { amount: number | null; knownAmount: number; state: FlowState };
};

/** When revenue counts (AHM-273). The assumed "Paid out" basis was removed on 2026-12-12: real money by stage is in `moneyFlow`. */
export type RevenueBasisKey = "ORDER_PLACED" | "DELIVERED";
export type RevenueBasisInfo = {
  applied: RevenueBasisKey;
  available: Record<RevenueBasisKey, boolean>;
  unavailableReasons: Partial<Record<RevenueBasisKey, string>>;
  /** Only under Delivered: orders placed in the range that are not delivered yet. netRevenue is what is known of their revenue. */
  pendingDelivery: { orders: number; netRevenue: number; unknownOrders: number } | null;
  deliveredBy: "COURIER_CONFIRMED" | "MIXED" | "ASSUMED" | null;
  counted: { courierConfirmed: number; assumed: number; notDelivered: number; withoutDeliveryDate: number } | null;
  lookbackDays: number | null;
};

export type MoneyQuery = { from?: string; to?: string; days?: number; groupBy?: "day" | "week" | "month"; compare?: boolean; /** Left out, the server compares with the period just before. */ compareWith?: "year"; /** Sent only when a person chose. Left out, the server decides: Delivered with a courier, Ordered without. */ basis?: RevenueBasisKey };

export function getMoneyStatement(storeId: string, query: MoneyQuery = {}) {
  const q = new URLSearchParams();
  if (query.from && query.to) { q.set("from", query.from); q.set("to", query.to); } else if (query.days) q.set("days", String(query.days));
  if (query.groupBy) q.set("groupBy", query.groupBy);
  if (query.compare !== undefined) q.set("compare", String(query.compare));
  if (query.compareWith) q.set("compareWith", query.compareWith);
  if (query.basis) q.set("basis", query.basis);
  const s = q.toString();
  return api<MoneyResponse>(`/v1/stores/${storeId}/business-performance/money${s ? `?${s}` : ""}`);
}
