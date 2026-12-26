import { api } from "@/shared/lib/api";

/* Who owes what (backend docs/WHO_OWES_WHAT.md). Every amount, total and status is the server's: nothing is added up here. A null amount is not known, never 0. */
export type Figure = { amount: number | null; knownAmount: number };
export type Part = Figure & { orders: number; unknownOrders: number };
export type Payout = Part & {
  key: string; kind: "COURIER" | "PAYMENT_COMPANY"; name: string; /** No courier is connected, so cash orders are taken as delivered. */ assumed: boolean;
  basis: "PAID_UP_TO" | "PAYOUT_DAYS" | null; paidUpTo: string | null; payoutDays: number | null; reason: string | null;
  /** Null: late cannot be seen, which is not the same as nothing late. */ late: Part | null; /** In no total. */ notCollectedYet: Part | null;
  expected: { date: string; amount: number }[]; fees: (Figure & { unknownOrders: number }) | null; amountAfterFees: number | null;
};
export type Bill = { purchaseId: string; label: "DEPOSIT" | "BALANCE" | "OTHER"; dueDate: string | null; amount: number | null; late: boolean };
export type Supplier = Figure & { name: string | null; lateAmount: number | null; purchasesWithoutPayments: number; bills: Bill[] };
export type LateExpense = { expenseId: string; periodStart: string; name: string; date: string; amount: number | null };
export type WhoOwesWhat = {
  currency: string; today: string; courier: { connected: boolean };
  totals: { owedToYou: Figure; youOwe: Figure; net: number | null };
  owedToYou: { payouts: Payout[]; customers: Part & { tooMany: boolean }; unclearOrders: number };
  youOwe: { suppliers: Supplier[]; expenses: Figure & { payments: number; items: LateExpense[] }; plannedPurchases: number };
  notIncluded: string[];
};
export type OwedOrder = { orderId: string; name: string; orderDate: string; date: string | null; amount: number | null; state: string; expectedOn: string | null };
export type OwedOrders = { currency: string; party: { key: string; name: string }; items: OwedOrder[]; pagination: { page: number; limit: number; total: number; pages: number } };

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance/who-owes-what`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
export const getWhoOwesWhat = (storeId: string, demo = false) => api<WhoOwesWhat>(base(storeId), {}, mode(demo));
export const getOwedOrders = (storeId: string, party: string, page: number, demo = false) => api<OwedOrders>(`${base(storeId)}/orders?party=${encodeURIComponent(party)}&page=${page}&limit=50`, {}, mode(demo));
export const savePaidUpTo = (storeId: string, party: string, paidUpTo: string | null) => api<WhoOwesWhat>(`${base(storeId)}/paid-up-to`, { method: "PUT", body: JSON.stringify({ party, paidUpTo }) });
