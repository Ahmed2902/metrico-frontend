import { api } from "@/shared/lib/api";

/* The answers about VAT (backend docs/VAT.md). What it does to a cost and to profit is the server's. */
export type AdCompany = "META" | "TIKTOK" | "GOOGLE_ADS";
/** `vatPercent` null: not said, 0: no VAT. */
export type AdBill = { provider: AdCompany; name: string; vatPercent: number | null };
export type ProductCostVat = { vatPercent: number | null; vatOnTop: boolean };
/** A company whose own fees or ad bill Metrico knows, so an invoice of it takes their place. */
export type FeeCompany = "BOSTA" | "PAYMOB" | "KASHIER" | AdCompany;
export type VatInvoice = { id: string; name: string | null; date: string; vat: number | null; covers?: FeeCompany | null };
export type VatMonth = {
  month: string; currency: string; firstMonth: string; currentMonth: string; range: { from: string; to: string };
  /** Invoices the merchant added by hand, in this month. `fees`, `ads`: the companies the server knows the own fees or bills of. */ paid: { invoices: { items: VatInvoice[] }; fees?: unknown; ads?: unknown };

  /** Whether the business gets back the VAT it pays. Null: not sure. Absent on an older server. */ getsVatBack?: boolean | null; /** The store's ad platforms, also those without spend this month. */ adBills?: AdBill[]; /** Said once for all unit costs. */ productCostVat?: ProductCostVat;
};

const base = (storeId: string) => `/v1/stores/${storeId}/business-performance/vat`;
const mode = (demo: boolean) => (demo ? { serverDemo: true } : {});
const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
export const getVat = (storeId: string, month: string | null, demo = false) => api<VatMonth>(`${base(storeId)}${month ? `?month=${month}` : ""}`, {}, mode(demo));
export const sayExpenseVat = (storeId: string, id: string, vatPercent: number | null, vatOnTop?: boolean) => api<unknown>(`/v1/stores/${storeId}/costs/expenses/${encodeURIComponent(id)}`, send("PATCH", { vatPercent, ...(vatOnTop === undefined ? {} : { vatOnTop }) }));
export const sayPurchaseVat = (storeId: string, id: string, vatAmount: number | null) => api<unknown>(`/v1/stores/${storeId}/inventory/purchases/${encodeURIComponent(id)}/vat`, send("PUT", { vatAmount }));
export const setGetsVatBack = (storeId: string, getsVatBack: boolean | null) => api<unknown>(`${base(storeId)}/gets-vat-back`, send("PUT", { getsVatBack }));
export const sayAdVat = (storeId: string, provider: AdCompany, vatPercent: number | null) => api<unknown>(`${base(storeId)}/ad-bills`, send("PUT", { provider, vatPercent }));
export const sayProductCostVat = (storeId: string, vatPercent: number | null, vatOnTop: boolean) => api<unknown>(`${base(storeId)}/product-costs`, send("PUT", { vatPercent, vatOnTop }));
export const addVatInvoice = (storeId: string, body: { clientRequestId: string; date: string; name: string; vatAmount: number; /** Left out: taken from the name. */ covers?: FeeCompany | null }) => api<unknown>(`${base(storeId)}/invoices`, send("POST", body));
export const removeVatInvoice = (storeId: string, id: string) => api<unknown>(`${base(storeId)}/invoices/${encodeURIComponent(id)}`, { method: "DELETE" });
