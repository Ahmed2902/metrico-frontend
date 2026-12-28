import { api } from "@/shared/lib/api";

/* Cash forecast (contract v1.3, section B): GET /v1/stores/:storeId/business-performance/cash-forecast, cash-settings and cash-balances. Cash, not profit.
   Every figure is the server's; one that cannot be worked out is null and `missing` says what is needed. Balances are only ever added: the one with the latest date is used, then the latest saved. */
export type CashSettings = { codPayoutDelayDays: number | null; cardPayoutDelayDays: number | null; lowCashLevel: number | null };
export type CashState = "OK" | "BELOW_LEVEL" | "BELOW_ZERO" | "UNKNOWN";
export type StockPayment = { purchaseId: string | null; supplierName: string | null; label: string; dueDate: string; amount: number; suggested: boolean };
export type ExpensePayment = { expenseId: string; name: string; kind: "EXPENSE" | "CASH_ONLY"; dueDate: string; amount: number | null; status: "LATE" | "DUE_SOON" | "UPCOMING" | "PAID" | "SKIPPED" };
export type CashWeek = {
  from: string; to: string; opening: number | null; closing: number | null;
  in: { cod: number | null; card: number | null; total: number | null };
  out: { adSpend: number | null; stock: number | null; shippingAndFees: number | null; refunds: number | null; fixedCosts: number | null; oneOffs: number | null; /** Loan repayments and money the owner takes out. Only on a store with Expenses. */ cashOnly?: number | null; total: number | null };
  net: number | null; stockPayments: StockPayment[]; /** Payments of the store's expenses. Only on a store with Expenses. */ expensePayments?: ExpensePayment[];
};
export type MissingItem = { key: string; text: string; fixPath: string | null };
export type CashForecast = {
  currency: string; today: string;
  balance: { amount: number; asOfDate: string; ageDays: number } | null;
  settings: CashSettings;
  courier: { connected: boolean; note?: string };
  weeks: CashWeek[];
  lowest: { week: string; closing: number } | null;
  warning: { state: CashState; week: string | null; shortBy: number | null; message: string };
  assumptions: { key: string; text: string }[];
  missing: MissingItem[];
};
export type CashBalance = { id: string; amount: number; asOfDate: string; note: string | null; createdAt: string };
export type CashBalances = { currency: string; items: CashBalance[] };
export type CashScenario = { includeSuggested: boolean; adSpendChange: number };

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance`;
// `serverDemo` only works once the person has chosen demo data. While demo is just the default nothing is stored, and a read goes to the live endpoint, as for the neighbours. So writes do not lean on it: they refuse here.
const refuse = () => Promise.reject(new Error("Demo data cannot be changed."));
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
export const getCashForecast = (storeId: string, demo = false, s: CashScenario = { includeSuggested: false, adSpendChange: 0 }) =>
  api<CashForecast>(`${base(storeId)}/cash-forecast?weeks=13&includeSuggested=${s.includeSuggested}&adSpendChangePercent=${s.adSpendChange}`, {}, mode(demo));
export const getCashBalances = (storeId: string, demo = false) => api<CashBalances>(`${base(storeId)}/cash-balances`, {}, mode(demo));
export const addCashBalance = (storeId: string, body: { amount: number; asOfDate: string; note: string | null }, demo = false): Promise<CashBalance> =>
  demo ? refuse() : api(`${base(storeId)}/cash-balances`, { method: "POST", body: JSON.stringify(body) });
export const saveCashSettings = (storeId: string, change: Partial<CashSettings>, demo = false): Promise<CashSettings> =>
  demo ? refuse() : api(`${base(storeId)}/cash-settings`, { method: "PUT", body: JSON.stringify(change) });
