import { api } from "@/shared/lib/api";

/* The VAT page (backend docs/VAT.md). Every amount, total and difference is the server's: nothing is added up here. A null amount is not known, never 0. */
export type Figure = { amount: number | null; knownAmount: number };
export type Sold = { sales: number; vat: number };
export type ByRate = { rates: ({ title: string | null; rate: number } & Sold)[]; shipping: Sold | null; withoutVat: { sales: number }; notSplit: { orders: number; sales: number | null; vat: number } | null };
export type PaidSource = "EXPENSE" | "OLD_MONTHLY_COST" | "OLD_ONE_OFF_COST" | "PURCHASE" | "INVOICE" | "COURIER" | "PAYMENT_COMPANY" | "AD_PLATFORM";
export type AdCompany = "META" | "TIKTOK" | "GOOGLE_ADS";
/** A company whose own fees or ad bill Metrico knows, so an invoice of it takes their place. */
export type FeeCompany = "BOSTA" | "PAYMOB" | "KASHIER" | AdCompany;
/** `vatPercent` null: not said, 0: no VAT. */
export type AdBill = { provider: AdCompany; name: string; vatPercent: number | null };
export type ProductCostVat = { vatPercent: number | null; vatOnTop: boolean };
export type PaidItem = { source: PaidSource; id: string; name: string | null; group: string | null; usuallyNoVat: boolean; /** A month for an old monthly cost. */ date: string; bills: number; amount: number | null; vatPercent: number | null; /** Expenses: VAT on top of the amount, not inside it. */ vatOnTop?: boolean; vat: number | null; missing: "NOT_SAID" | "NO_EXCHANGE_RATE" | "FEE_NOT_KNOWN" | null; canSay: boolean; /** Of `bills`, those whose fee or VAT is not known. */ unknownBills?: number; /** An invoice: the company whose own fees it replaces. */ covers?: FeeCompany | null };
export type PaidGroup = { knownAmount: number; items: PaidItem[] };
export type Collected = Figure & { orders: number; unreadOrders: number; otherCurrencyOrders: number };
export type Paid = Figure & { missing: string[]; notSaid: number };
export type VatMonth = {
  month: string; currency: string; timezone: string; firstMonth: string; currentMonth: string; range: { from: string; to: string }; complete: boolean;
  collected: Collected & { /** Null: too many orders to split. */ byRate: ByRate | null };
  paid: Paid & { expenses: PaidGroup; purchases: PaidGroup; /** What the courier and the payment companies took. Absent on an older server. */ fees?: PaidGroup; /** The bills of the ad platforms, one per platform with spend. Absent on an older server. */ ads?: PaidGroup; invoices: PaidGroup; notIncluded: string[] };
  difference: number | null; /** Whether the business gets back the VAT it pays. Null: not sure. Absent on an older server. */ getsVatBack?: boolean | null; /** The store's ad platforms, also those without spend this month. */ adBills?: AdBill[]; /** Said once for all unit costs. */ productCostVat?: ProductCostVat; closing: null | { closedAt: string; collected: number | null; changed: boolean };
};
export type VatMonths = { currency: string; firstMonth: string; currentMonth: string; months: { month: string; complete: boolean; collected: Figure; paid: Figure; difference: number | null }[]; total: { collected: Figure; paid: Figure; difference: number | null } };

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance/vat`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export const getVat = (storeId: string, month: string | null, demo = false) => api<VatMonth>(`${base(storeId)}${month ? `?month=${month}` : ""}`, {}, mode(demo));
export const getVatMonths = (storeId: string, from: string | null, to: string | null, demo = false) => {
  const q = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
  return api<VatMonths>(`${base(storeId)}/months${q ? `?${q}` : ""}`, {}, mode(demo));
};
export const sayExpenseVat = (storeId: string, id: string, vatPercent: number | null, vatOnTop?: boolean) => api<unknown>(`/v1/stores/${storeId}/costs/expenses/${encodeURIComponent(id)}`, send("PATCH", { vatPercent, ...(vatOnTop === undefined ? {} : { vatOnTop }) }));
export const sayPurchaseVat = (storeId: string, id: string, vatAmount: number | null) => api<unknown>(`/v1/stores/${storeId}/inventory/purchases/${encodeURIComponent(id)}/vat`, send("PUT", { vatAmount }));
export const setGetsVatBack = (storeId: string, getsVatBack: boolean | null) => api<unknown>(`${base(storeId)}/gets-vat-back`, send("PUT", { getsVatBack }));
export const sayAdVat = (storeId: string, provider: AdCompany, vatPercent: number | null) => api<unknown>(`${base(storeId)}/ad-bills`, send("PUT", { provider, vatPercent }));
export const sayProductCostVat = (storeId: string, vatPercent: number | null, vatOnTop: boolean) => api<unknown>(`${base(storeId)}/product-costs`, send("PUT", { vatPercent, vatOnTop }));
export const addVatInvoice = (storeId: string, body: { clientRequestId: string; date: string; name: string; vatAmount: number; /** Left out: taken from the name. */ covers?: FeeCompany | null }) => api<unknown>(`${base(storeId)}/invoices`, send("POST", body));
export const removeVatInvoice = (storeId: string, id: string) => api<unknown>(`${base(storeId)}/invoices/${encodeURIComponent(id)}`, { method: "DELETE" });
