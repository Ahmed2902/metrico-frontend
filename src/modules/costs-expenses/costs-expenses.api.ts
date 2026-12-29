import { api } from "@/shared/lib/api";
import { jsonInit, queryString } from "@/modules/costs/cost-http";

/* Everything a store pays for in one month (backend docs/COSTS_AND_EXPENSES.md). Every amount, total and state is the server's: no row is ever added up here. A null amount is not known, never 0. */
export type CostKind = "STOCK" | "SALARY" | "RENT" | "UTILITIES" | "SOFTWARE" | "MARKETING" | "OTHER" | "NOT_A_COST" | "PRODUCT_COST" | "ADS" | "SHIPPING" | "PAYMENT_FEES" | "RETURNS" | "ORDER_COSTS" | "STOCK_LOSS";
/** What opens for a row. AUTOMATIC: Metrico works it out, so there is nothing to edit. */
export type CostSource = "EXPENSE" | "SALARY" | "STOCK_ORDER" | "OLD_COST" | "STOCK_LOSS" | "AUTOMATIC";
export type Known = { amount: number | null; knownAmount: number };
export type Bills = { total: number | null; paid: number | null; stillToPay: number | null; late: number | null; notConverted: number };
export type CostPayment = { expenseId: string | null; periodStart: string | null; paymentId: string | null; part: string | null; date: string | null; amount: number | null; status: "PAID" | "LATE" | "DUE_SOON" | "UPCOMING" | "SKIPPED" | "PLANNED"; paidAssumed: boolean; paidDate: string | null };
export type CostRow = {
  key: string; kind: CostKind; source: CostSource; id: string | null; name: string; /** The merchant's own words. */ details: string | null; paidTo: string | null; group: string | null;
  date: string | null; repeat: "ONCE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY" | null; amount: number | null; knownAmount: number; state: "KNOWN" | "PARTIAL" | "UNKNOWN";
  /** What it puts into the profit of the month. */ inProfit: Known; /** The money of its payments in the month. Null when the company takes it itself. */ month: Bills | null;
  payments: CostPayment[]; /** Already inside the amount. Null: none, or not said. */ vat: { amount: number | null; percent: number | null; onTop: boolean } | null; vatSaid: boolean;
  stock: { status: "PLANNED" | "ORDERED" | "RECEIVED" | "CANCELLED"; /** Absent on an older server. */ setsProductCost?: boolean; canSetProductCost?: boolean; freightAmount?: number | null; customsAmount?: number | null; units: number; lines: { title: string; units: number; unitCost: number | null; lineCost: number | null; landedUnitCost?: number | null; variantId: string | null }[]; expectedArrivalDate: string | null; receivedDate: string | null; currency: string } | null;
};
/** Packaging that is counted twice or in no cost. `rows` name rows of the list, perhaps on another page of it. A key this app does not know is not shown. */
export type CostWarning = { key: string; items: string[]; rows: { key: string; name: string }[] };
export type CostMonth = {
  month: string; currency: string; today: string; currentMonth: string; firstMonth: string; lastMonth: string; range: { from: string; to: string } | null; complete: boolean; getsVatBack: boolean | null;
  /** Of the whole month, whatever is filtered. */
  totals: { inProfit: Known; bills: Bills; planned: number | null; rows: number; byKind: { kind: CostKind; inProfit: Known; bills: Bills; planned: number | null; rows: number }[] };
  /** Absent on an older server, which does not record lost stock either. */ warnings?: CostWarning[];
  items: CostRow[]; pagination: { page: number; limit: number; total: number; pages: number };
};
export type CostQuery = { month?: string; kind?: string; repeats?: "repeating" | "once"; page?: number };

export const getCostMonth = (storeId: string, q: CostQuery, demo = false) =>
  api<CostMonth>(`/v1/stores/${storeId}/business-performance/costs-and-expenses${queryString({ month: q.month, kind: q.kind, repeats: q.repeats, page: q.page, limit: 50 })}`, {}, demo ? { serverDemo: true } : {});

/* Lost or damaged stock (backend docs/STOCK_LOSSES.md). No payment, so it is in the profit and never in the bills. */
export type LossReason = "LOST" | "DAMAGED";
export type StockLossInput = { date: string; variantId: string; units: number; reason: LossReason; /** Left out: the product cost of that day. */ unitCost?: number; notes: string | null };
export type StockLoss = { id: string; date: string; variantId: string; title: string; units: number; reason: LossReason; unitCost: number; notes: string | null; amount: number };
export const createStockLoss = (storeId: string, body: StockLossInput & { clientRequestId: string }) => api<StockLoss>(`/v1/stores/${storeId}/costs/stock-losses`, jsonInit("POST", body));
export const removeStockLoss = (storeId: string, id: string) => api<{ id: string }>(`/v1/stores/${storeId}/costs/stock-losses/${encodeURIComponent(id)}`, { method: "DELETE" });
