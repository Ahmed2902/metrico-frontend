import { api, apiFile, type ApiFile } from "@/shared/lib/api";

/* Monthly profit and loss (backend docs/PROFIT_AND_LOSS.md). Every amount, total, change and status is the server's. Shown only when the store's `profit-and-loss` switch is on.
Contract v1.0. */
export type LineState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type Missing = { code: string; count: number | null; fixPath: string | null };
export type LineNote = { code: string; amount?: number | null; date?: string | null; count?: number | null };
export type PnlLine = {
  key: string; label: string; section: string; kind: "LINE" | "TOTAL" | "INFO"; /** Costs are sent as positive amounts; this says which way they count. 0: a total, or outside the profit. */ sign: 1 | -1 | 0; id: string | null;
  /** Null when not fully known. */ amount: number | null; knownAmount: number; state: LineState;
  previous: number | null; /** NONE: there was no such month. */ previousState: LineState | "NONE"; change: number | null; changePercent: number | null;
  missing: Missing[]; notes: LineNote[]; /** Expense lines only. */ category: "OPERATIONS" | "MARKETING" | "OTHER" | null; hasDetail: boolean;
};
export type ProfitAndLoss = {
  month: string; currency: string; timezone: string; firstMonth: string | null; currentMonth: string;
  range: { from: string; to: string }; /** False: the current month, up to today. */ complete: boolean; previousRange: { from: string; to: string };
  revenue: { basis: string; assumed: boolean; note: string | null }; orders: { counted: number; cancelled: number; otherCurrency: number };
  lines: PnlLine[];
};
export type DetailRow = { id: string; label: string; amount: number | null; state: LineState; /** Days of the month it covers. */ days?: number };
/** `open`/`openTotal`: return losses only, the returned orders nobody said anything about. */
export type LineDetail = { key: string; month: string; currency: string; by: string; rows: DetailRow[]; total: number | null; open?: { orderId: string; orderName: string; returnedUnits: number; date: string }[]; openTotal?: number };

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance/profit-and-loss`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
export const getProfitAndLoss = (storeId: string, month: string | null, demo = false) => api<ProfitAndLoss>(`${base(storeId)}${month ? `?month=${month}` : ""}`, {}, mode(demo));
export const getLineDetail = (storeId: string, key: string, month: string, demo = false) => api<LineDetail>(`${base(storeId)}/lines/${encodeURIComponent(key)}?month=${month}`, {}, mode(demo));
export const exportProfitAndLoss = (storeId: string, month: string): Promise<ApiFile> => apiFile(`/v1/stores/${storeId}/exports/profit-and-loss?month=${month}&format=csv`);

/* The two views behind the statement: months side by side, and every order of a month. A server without them answers 404. */
export type MonthCell = { amount: number | null; state: LineState; /** Percent of the net sales of that month. Null when those are not known, 0 or below. */ shareOfNetSales: number | null };
export type MonthsLine = Pick<PnlLine, "key" | "label" | "section" | "kind" | "sign" | "id" | "category"> & { /** One per month, in the order of `months`. */ cells: MonthCell[]; total: MonthCell };
export type PnlMonths = { currency: string; firstMonth: string | null; currentMonth: string; months: { month: string; complete: boolean; orders: ProfitAndLoss["orders"] }[]; revenue: { assumed: boolean }; lines: MonthsLine[] };
export const ORDER_AMOUNTS = ["grossSales", "discounts", "refunds", "taxInPrices", "netSales", "productCosts", "shippingCharged", "shippingCost", "paymentFees", "otherOrderCosts", "profit"] as const;
export type OrderAmounts = Partial<Record<(typeof ORDER_AMOUNTS)[number], number | null>>;
export type MonthOrder = { orderId: string; name: string; date: string; amounts: OrderAmounts; missing: string[]; returnNotChecked: boolean };
export type OrderShow = "all" | "missing" | "loss" | "refunded";
export type OrderQuery = { month: string | null; show: OrderShow; sort: "date" | "netSales" | "profit"; direction: "asc" | "desc"; page: number };
export type PnlOrders = {
  month: string; currency: string; firstMonth: string | null; currentMonth: string; range: { from: string; to: string }; complete: boolean; /** Too many orders for one read: none are listed and there are no totals. */ truncated: boolean;
  counts: { total: number; counted: number; cancelled: number; otherCurrency: number; missing: number; loss: number; refunded: number };
  totals: OrderAmounts | null; pagination: { page: number; limit: number; total: number; pages: number }; orders: MonthOrder[];
};
const orderParams = ({ month, show, sort, direction }: Omit<OrderQuery, "page">) => `${month ? `month=${month}&` : ""}show=${show}&sort=${sort}&direction=${direction}`;
export const getPnlMonths = (storeId: string, from: string | null, demo = false) => api<PnlMonths>(`${base(storeId)}/months${from ? `?from=${from}` : ""}`, {}, mode(demo));
export const getPnlOrders = (storeId: string, q: OrderQuery, demo = false) => api<PnlOrders>(`${base(storeId)}/orders?${orderParams(q)}&page=${q.page}&limit=50`, {}, mode(demo));
export const exportPnlOrders = (storeId: string, q: Omit<OrderQuery, "page">, format: "csv" | "xlsx"): Promise<ApiFile> => apiFile(`/v1/stores/${storeId}/exports/profit-and-loss-orders?${orderParams(q)}&format=${format}`);
