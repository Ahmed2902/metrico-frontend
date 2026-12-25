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
