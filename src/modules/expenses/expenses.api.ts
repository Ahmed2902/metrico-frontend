import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString } from "@/modules/costs/cost-http";

/* Expenses (backend docs/EXPENSES.md, v1.3): every payment the business makes, once or repeating. Every figure, date and status is the server's.
   A store without the `expenses` switch answers 404 and keeps the older lists. */
export type ExpenseKind = "EXPENSE" | "CASH_ONLY";
export type Repeat = "ONCE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY";
export type PaymentStatus = "LATE" | "DUE_SOON" | "UPCOMING" | "PAID" | "SKIPPED";
export type GroupCategory = "OPERATIONS" | "MARKETING" | "OTHER";
/** The amount as entered, and in the store's currency or null with a reason. */
export type Money = { amount: number; currency: string; storeAmount: number | null; reason: string | null };
export type Payment = {
  expenseId: string; name: string; kind: ExpenseKind; /** Names the payment in the address. */ periodStart: string; date: string; covers: { from: string; to: string } | null;
  /** `planned` and `paid` are as typed: VAT that comes on top is not in them. */ planned: Money; paid: (Money & { date: string }) | null; /** What leaves the bank, with VAT on top. Absent on an older server. */ toPay?: Money; /** Nobody marked it: it is taken as paid on its day. */ paidAssumed: boolean; changed: boolean; status: PaymentStatus;
};
export type LastPayment = { date: string; lastCoveredMonth: string | null };
export type ExpenseInput = {
  name: string; kind: ExpenseKind; amount: number; currencyCode?: string; groupId: string | null; departmentId: string | null; paidTo: string | null; notes: string | null;
  repeat: Repeat; payDay: number | null; coversMonth: "SAME" | "BEFORE"; startDate: string; endDate: string | null; trackPayments: boolean;
  /** VAT percent of the amount (docs/VAT.md). 0: none. Left out or null: not said. */ vatPercent?: number | null;
  /** True: the amount was entered without VAT and VAT comes on top. False: it is inside the amount. */ vatOnTop?: boolean;
};
export type Expense = ExpenseInput & {
  /** A part of a salary typed once. Absent on an older server. */ salaryId?: string | null; salaryPart?: "PAY" | "INCOME_TAX" | "EMPLOYEE_INSURANCE" | "COMPANY_INSURANCE" | null;
  id: string; currencyCode: string; category: GroupCategory | null; groupName: string | null; departmentName: string | null; state: "ACTIVE" | "ENDED" | "REMOVED";
  nextPayment: Payment | null; nextChange: { fromDate: string; amount: number } | null; canRemove: boolean; lastPayment: LastPayment | null; hints: string[];
};
export type Paging = { page: number; limit: number; total: number };
export type OlderCost = { costKey: string; name: string; category: GroupCategory; amount: number; currency: string };
export type ExpenseList = { currency: string; today: string; items: Expense[]; withoutPaymentDay: OlderCost[]; pagination: Paging };
export type Preview = { payments: Payment[]; lastPayment: LastPayment | null; pastMonths: { count: number; amount: number | null }; hints: string[] };
/** `total` is null when an amount has no exchange rate; `knownTotal` is the rest. */
export type Sum = { total: number | null; knownTotal: number; notConverted: number };
export type Part = Sum & { paid: number | null; stillToPay: number | null };
export type NamedPart = Part & { id: string | null; name: string | null };
export type ExpenseMonth = { month: string; currency: string; expenses: Part; cashOnly: Part; groups: NamedPart[]; departments: NamedPart[]; /** What the days of the month cost. Absent on an older server. */ cost?: Sum };
export type Named = { id: string; name: string; archived: boolean; inUse: boolean };
export type Group = Named & { starterKey: string | null; category: GroupCategory };
export type EndCheck = { allowed: boolean; earliestEndDate: string; lastPayment: LastPayment | null };
export type Removal = { allowed: boolean; reason: "PAYMENT_MARKED_PAID" | null; pastMonths: { month: string; amount: number | null }[]; restoresOldCost: { name: string; amount: number; currency: string } | null };
export type ExpenseChange = { fromDate: string; amount?: number; payDay?: number; groupId?: string; departmentId?: string | null };
export type PaymentDayInput = { payDay: number; groupId: string; departmentId: string | null; trackPayments: boolean };

/** The store's switch for Expenses. Owners and admins only; the server decides. */
export const switchExpenses = (storeId: string, enabled: boolean) => api<unknown>(`/v1/stores/${storeId}/feature-flags/expenses`, jsonInit("PUT", { enabled }));
const base = (storeId: string) => `${costsBase(storeId)}/expenses`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
type Query = Record<string, string | number | undefined>;

export const listExpenses = (storeId: string, q: { state?: "ACTIVE" | "ENDED"; page?: number; limit?: number } = {}, demo = false) => api<ExpenseList>(`${base(storeId)}${queryString(q)}`, {}, mode(demo));
export const listPayments = (storeId: string, q: { from?: string; to?: string; status?: PaymentStatus; expenseId?: string; page?: number; limit?: number }, demo = false) =>
  api<{ currency: string; items: Payment[]; pagination: Paging }>(`${base(storeId)}/payments${queryString(q as Query)}`, {}, mode(demo));
export const getExpenseMonth = (storeId: string, month: string, demo = false) => api<ExpenseMonth>(`${base(storeId)}/month${queryString({ month })}`, {}, mode(demo));
export const getExpense = (storeId: string, id: string, demo = false) => api<Expense>(`${base(storeId)}/${id}`, {}, mode(demo));
export const previewExpense = (storeId: string, input: ExpenseInput) => api<Preview>(`${base(storeId)}/preview`, jsonInit("POST", input), { invalidateResourceCache: false });
export const createExpense = (storeId: string, input: ExpenseInput & { clientRequestId: string }) => api<Expense>(base(storeId), jsonInit("POST", input));
export const editExpense = (storeId: string, id: string, body: { name?: string; paidTo?: string | null; notes?: string | null; trackPayments?: boolean }) => api<Expense>(`${base(storeId)}/${id}`, jsonInit("PATCH", body));
export const changeExpense = (storeId: string, id: string, body: ExpenseChange) => api<Expense>(`${base(storeId)}/${id}/changes`, jsonInit("POST", body));
export const checkEnd = (storeId: string, id: string, endDate: string) => api<EndCheck>(`${base(storeId)}/${id}/end${queryString({ endDate })}`);
export const endExpense = (storeId: string, id: string, endDate: string) => api<Expense>(`${base(storeId)}/${id}/end`, jsonInit("POST", { endDate }));
export const checkRemoval = (storeId: string, id: string) => api<Removal>(`${base(storeId)}/${id}/removal`);
export const removeExpense = (storeId: string, id: string) => api<Expense>(`${base(storeId)}/${id}`, { method: "DELETE" });
type PaymentKey = Pick<Payment, "expenseId" | "periodStart">;
const payment = (storeId: string, p: PaymentKey) => `${base(storeId)}/${p.expenseId}/payments/${p.periodStart}`;
export const setPayment = (storeId: string, p: PaymentKey, body: { amount: number } | { skipped: true } | { reset: true }) => api<Payment>(payment(storeId, p), jsonInit("PUT", body));
export const markPaid = (storeId: string, p: PaymentKey, body: { paidDate: string; amount?: number } | { paidDate: null }) => api<Payment>(`${payment(storeId, p)}/paid`, jsonInit("POST", body));

const names = (storeId: string, of: "groups" | "departments") => `${costsBase(storeId)}/expense-${of}`;
export const listGroups = (storeId: string, demo = false) => api<{ groups: Group[] }>(names(storeId, "groups"), {}, mode(demo)).then((r) => r.groups);
export const listDepartments = (storeId: string, demo = false) => api<{ departments: Named[] }>(names(storeId, "departments"), {}, mode(demo)).then((r) => r.departments);
export const addGroup = (storeId: string, body: { name: string; category: GroupCategory }) => api<Group>(names(storeId, "groups"), jsonInit("POST", body));
export const addDepartment = (storeId: string, body: { name: string }) => api<Named>(names(storeId, "departments"), jsonInit("POST", body));
export const editName = (storeId: string, of: "groups" | "departments", id: string, body: { name?: string; archived?: boolean }) => api<Named>(`${names(storeId, of)}/${id}`, jsonInit("PATCH", body));
export const setPaymentDay = (storeId: string, costKey: string, body: PaymentDayInput) => api<Expense>(`${costsBase(storeId)}/fixed/${costKey}/payment-day`, jsonInit("POST", body));
