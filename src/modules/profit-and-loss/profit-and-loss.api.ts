import { api, apiFile, type ApiFile } from "@/shared/lib/api";

/* Monthly profit and loss (backend docs/PROFIT_AND_LOSS.md). Every amount, total, change and status is the server's. Shown only when the store's `profit-and-loss` switch is on.
Contract v1.0. */
/** `netRevenue` is what is known of it; the orders whose sales are not known are counted apart. */
export type Pending = { orders: number; netRevenue: number; unknownOrders: number };
export type LineState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type Missing = { code: string; count: number | null; fixPath: string | null };
export type LineNote = { code: string; amount?: number | null; date?: string | null; count?: number | null; /** The amount is only the known part. */ atLeast?: boolean };
export type PnlLine = {
  key: string; label: string; section: string; kind: "LINE" | "TOTAL" | "INFO"; /** Costs are sent as positive amounts; this says which way they count. 0: a total, or outside the profit. */ sign: 1 | -1 | 0; id: string | null;
  /** Null when not fully known. */ amount: number | null; knownAmount: number; state: LineState;
  previous: number | null; /** NONE: there was no such month. */ previousState: LineState | "NONE"; change: number | null; changePercent: number | null;
  missing: Missing[]; notes: LineNote[]; /** Expense lines only. */ category: "OPERATIONS" | "MARKETING" | "OTHER" | null; hasDetail: boolean;
};
export type ProfitAndLoss = {
  month: string; currency: string; timezone: string; firstMonth: string | null; currentMonth: string;
  range: { from: string; to: string }; /** False: the current month, up to today. */ complete: boolean; previousRange: { from: string; to: string };
  revenue: { basis: string; assumed: boolean; note: string | null; /** Placed in the month and not delivered yet: in no figure. Absent on a month closed before this was counted, and without a courier. */ pending?: Pending | null }; orders: { counted: number; cancelled: number; otherCurrency: number };
  lines: PnlLine[];
  /* Month closing (docs/MONTH_CLOSING.md). Absent on a server without it. */
  /** Null: the month is not closed, and every figure is of now. */ closing?: { version: number; closedAt: string; acceptedMissing: boolean; rulesChanged: boolean; changes: ClosingChange[] } | null;
  /** The month before is closed too, and its column is its closed figures. */ previousClosed?: boolean;
  comparison?: "SAME_RULES" | "RULES_CHANGED";
};
export type Figure = { amount: number | null; state: LineState };
export type ClosingChange = Pick<PnlLine, "key" | "label" | "section" | "kind" | "sign"> & { closed: number | null; closedState: LineState; now: number | null; nowState: LineState; difference: number | null };
export type ClosingItem = { code: string; count: number | null; fixPath: string | null; amount?: number; date?: string; needsAccept: boolean };
export type ClosingVersion = { version: number; currency: string; closedAt: string; closedBy: string | null; acceptedMissing: boolean; netSales: Figure; netProfit: Figure; reopenedAt: string | null; reopenedBy: string | null; reopenReason: string | null };
export type MonthClosingState = { month: string; status: "NOT_OVER" | "OPEN" | "CLOSED"; checklist: ClosingItem[] | null; needsAccept: boolean; fingerprint: string | null; netSales: Figure | null; netProfit: Figure | null; history: ClosingVersion[] };
export type DetailRow = { id: string; label: string; amount: number | null; state: LineState; /** Days of the month it covers. */ days?: number };
/** `open`/`openTotal`: return losses only, the returned orders nobody said anything about. */
export type LineDetail = { key: string; month: string; currency: string; by: string; rows: DetailRow[]; total: number | null; open?: { orderId: string; orderName: string; returnedUnits: number; date: string }[]; openTotal?: number; /** What the line was when the month was closed. */ closed?: Figure | null };

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance/profit-and-loss`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
export const getProfitAndLoss = (storeId: string, month: string | null, demo = false, asNow = false) => api<ProfitAndLoss>(`${base(storeId)}${month ? `?month=${month}${asNow ? "&figures=now" : ""}` : ""}`, {}, mode(demo));
export const getMonthClosing = (storeId: string, month: string, demo = false) => api<MonthClosingState>(`${base(storeId)}/closing?month=${month}`, {}, mode(demo));
export const closeMonth = (storeId: string, month: string, fingerprint: string, acceptMissing: boolean) => api<MonthClosingState>(`${base(storeId)}/closing`, { method: "POST", body: JSON.stringify({ month, fingerprint, acceptMissing }) });
export const reopenMonth = (storeId: string, month: string, reason: string) => api<MonthClosingState>(`${base(storeId)}/closing/reopen`, { method: "POST", body: JSON.stringify({ month, reason }) });
export const getLineDetail = (storeId: string, key: string, month: string, demo = false) => api<LineDetail>(`${base(storeId)}/lines/${encodeURIComponent(key)}?month=${month}`, {}, mode(demo));
export const exportProfitAndLoss = (storeId: string, month: string): Promise<ApiFile> => apiFile(`/v1/stores/${storeId}/exports/profit-and-loss?month=${month}&format=csv`);

/* The two views behind the statement: months side by side, and every order of a month. A server without them answers 404. */
export type MonthCell = { amount: number | null; /** The known part when it is not fully known. Absent on an older server. */ knownAmount?: number | null; state: LineState; /** Percent of the net sales of that month. Null when those are not known, 0 or below. */ shareOfNetSales: number | null };
export type MonthsLine = Pick<PnlLine, "key" | "label" | "section" | "kind" | "sign" | "id" | "category"> & { /** One per month, in the order of `months`. */ cells: MonthCell[]; total: MonthCell };
export type PnlMonths = { currency: string; firstMonth: string | null; currentMonth: string; months: { month: string; complete: boolean; closed?: boolean; orders: ProfitAndLoss["orders"]; pending?: Pending | null }[]; /** Months worked out with different rules. */ rulesDiffer?: boolean; revenue: { basis?: string; assumed: boolean }; lines: MonthsLine[] };
export const ORDER_AMOUNTS = ["grossSales", "discounts", "refunds", "taxInPrices", "netSales", "productCosts", "shippingCharged", "shippingCost", "paymentFees", "otherOrderCosts", "profit"] as const;
export type OrderAmounts = Partial<Record<(typeof ORDER_AMOUNTS)[number], number | null>>;
export type MonthOrder = { orderId: string; name: string; date: string; amounts: OrderAmounts; missing: string[]; returnNotChecked: boolean; /** NOT_DELIVERED: refused or returned, so it has costs and no sale. Absent on an older server. */ delivery?: OrderDelivery };
export type OrderDelivery = "DELIVERED" | "ASSUMED" | "NOT_DELIVERED";
export type OrderShow = "all" | "missing" | "loss" | "refunded";
export type OrderQuery = { month: string | null; show: OrderShow; sort: "date" | "netSales" | "profit"; direction: "asc" | "desc"; page: number };
export type PnlOrders = {
  month: string; currency: string; firstMonth: string | null; currentMonth: string; range: { from: string; to: string }; complete: boolean; /** The orders are as they are now, so in a closed month they can differ from its statement. */ closed?: boolean; /** Too many orders for one read: none are listed and there are no totals. */ truncated: boolean;
  counts: { total: number; counted: number; cancelled: number; otherCurrency: number; missing: number; loss: number; refunded: number; /** Listed for their costs. They are not in `counted`. */ notDelivered?: number }; revenue?: ProfitAndLoss["revenue"];
  totals: OrderAmounts | null; pagination: { page: number; limit: number; total: number; pages: number }; orders: MonthOrder[];
};
const orderParams = ({ month, show, sort, direction }: Omit<OrderQuery, "page">) => `${month ? `month=${month}&` : ""}show=${show}&sort=${sort}&direction=${direction}`;
export const getPnlMonths = (storeId: string, from: string | null, demo = false) => api<PnlMonths>(`${base(storeId)}/months${from ? `?from=${from}` : ""}`, {}, mode(demo));
export const getPnlOrders = (storeId: string, q: OrderQuery, demo = false) => api<PnlOrders>(`${base(storeId)}/orders?${orderParams(q)}&page=${q.page}&limit=50`, {}, mode(demo));
export const exportPnlOrders = (storeId: string, q: Omit<OrderQuery, "page">, format: "csv" | "xlsx"): Promise<ApiFile> => apiFile(`/v1/stores/${storeId}/exports/profit-and-loss-orders?${orderParams(q)}&format=${format}`);
