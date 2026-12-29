import { storeApi } from "@/shared/lib/store-api";

/* Stock buying plan, supplier terms and purchases (contract v1.4, section A). Metrico keeps these records itself: nothing here changes Shopify.
   A number that cannot be worked out is null, never 0. Amounts are in `currency`. Dates are store days (YYYY-MM-DD). Reads need viewMoney, writes need editCosts.
   Payments left out on create are built by the server from the supplier terms; left out on an edit they stay as they are. Nothing is worked out here. */

export type BalanceDue = "ON_ORDER" | "ON_ARRIVAL" | "DAYS_AFTER_ARRIVAL";
export type SupplierTerms = { supplierName: string; depositPercent: number; balanceDue: BalanceDue; balanceDays: number | null };
export type Supplier = { supplierName: string; terms: SupplierTerms | null; variants: number };

export type PlanItem = {
  variantId: string; productId: string; productTitle: string; variantTitle: string | null; sku: string | null;
  available: number | null; incoming: number | null; /** Units on open purchases. */ onOrder: number;
  unitsPerDay: number | null; stockOutDate: string | null; status: "REORDER_NOW" | "REORDER_SOON" | "OK";
  orderBy: string | null; /** orderBy plus the lead time. */ arrivesBy: string | null;
  suggestedUnits: number; unitCost: number | null; lineCost: number | null; reason: string;
};
export type PlanSupplier = { /** null: no supplier set. */ supplierName: string | null; terms: SupplierTerms | null; orderBy: string | null; suggestedCost: number | null; knownCost: number; unitsWithoutCost: number; items: PlanItem[] };
export type NotPlanned = { variantId: string; productTitle: string; variantTitle: string | null; reason: string };
export type BuyingPlan = {
  currency: string; today: string; coverDays: number;
  totals: { suggestedCost: number | null; knownCost: number; unitsWithoutCost: number; openPurchases: number; dueNext30Days: number | null; dueNext30DaysReason: string | null };
  suppliers: PlanSupplier[]; notPlanned: NotPlanned[];
  /** A very large store plans only its best sellers. */
  truncated: { shown: number; total: number } | null;
};

export type PurchaseStatus = "PLANNED" | "ORDERED" | "RECEIVED" | "CANCELLED";
export type PaymentLabel = "DEPOSIT" | "BALANCE" | "OTHER";
export type PurchaseLine = { variantId: string | null; title: string; units: number; unitCost: number | null; lineCost: number | null; /** One unit with its share of the freight and customs. Null: not known. Absent on an older server. */ landedUnitCost?: number | null };
/** dueDate is null while it depends on an arrival date nobody has entered. fromTerms: built from the supplier terms, so while unpaid it follows the dates and the total; false never moves. */
export type Payment = { id: string; label: PaymentLabel; dueDate: string | null; amount: number; paidDate: string | null; fromTerms: boolean };
export type Purchase = {
  id: string; supplierName: string | null; status: PurchaseStatus; orderDate: string; expectedArrivalDate: string | null; receivedDate: string | null; notes: string | null; currency: string;
  lines: PurchaseLine[]; /** The goods with their freight and customs. */ total: number | null; /** The goods alone. */ goodsTotal?: number | null; /** On top of the goods. Null: not said. */ freightAmount?: number | null; customsAmount?: number | null; /** It arrived, and what the products cost follows from it since its received date. */ setsProductCost?: boolean; /** False: no price can make this order set a cost, for example one that arrived before this was counted. Absent on an older server. */ canSetProductCost?: boolean; /** VAT on the invoice. Null: not said. */ vatAmount?: number | null; /** The total minus all payments. Null: not known. */ paymentsDifference?: number | null; payments: Payment[]; createdAt: string; updatedAt: string;
};
export type PurchaseList = { currency: string; items: Purchase[]; pagination: { page: number; limit: number; total: number } };

export type PaymentInput = { id?: string; label: PaymentLabel; dueDate: string | null; amount: number; /** Only on a new purchase: it is paid already. */ paidDate?: string };
export type PurchaseEdit = {
  /** Left out: unchanged. Null: not said. */ vatAmount?: number | null; freightAmount?: number | null; customsAmount?: number | null;
  supplierName: string | null; orderDate: string; expectedArrivalDate: string | null; notes: string | null;
  lines: { variantId: string | null; title: string; units: number; unitCost: number | null }[]; payments?: PaymentInput[];
};
/** What an order cost, also after it arrived. Left out: unchanged. Null: not said. A price is given by the place of its line, from 0. */
export type PurchaseCosts = { freightAmount?: number | null; customsAmount?: number | null; prices?: { line: number; unitCost: number | null }[] };
/** clientRequestId: one per opened form and the same on every retry, so a retry cannot make a second purchase. */
export type PurchaseCreate = PurchaseEdit & { status: "PLANNED" | "ORDERED" | "RECEIVED"; /** With RECEIVED: the day it arrived. */ receivedDate?: string; clientRequestId: string };

const read = (demo: boolean) => (demo ? { serverDemo: true } : {});
const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
const purchase = (id: string) => `/inventory/purchases/${encodeURIComponent(id)}`;

export const getBuyingPlan = (storeId: string, coverDays: number, demo = false) => storeApi<BuyingPlan>(storeId, `/inventory/buying-plan?coverDays=${coverDays}`, {}, read(demo));
export const getSuppliers = (storeId: string, demo = false) => storeApi<{ suppliers: Supplier[] }>(storeId, "/inventory/suppliers", {}, read(demo));
export const getPurchases = (storeId: string, q: { status: PurchaseStatus | ""; page: number; limit: number }, demo = false) =>
  storeApi<PurchaseList>(storeId, `/inventory/purchases?${new URLSearchParams({ ...(q.status ? { status: q.status } : {}), page: String(q.page), limit: String(q.limit) })}`, {}, read(demo));

export const getPurchase = (storeId: string, id: string, demo = false) => storeApi<Purchase>(storeId, purchase(id), {}, read(demo));
/** The merchant's own words. They can change after the purchase is received too. */
export const setPurchaseNotes = (storeId: string, id: string, notes: string | null) => storeApi<Purchase>(storeId, `${purchase(id)}/notes`, send("PUT", { notes }));
export const saveTerms = (storeId: string, body: SupplierTerms) => storeApi<SupplierTerms>(storeId, "/inventory/suppliers/terms", send("PUT", body));
export const createPurchase = (storeId: string, body: PurchaseCreate) => storeApi<Purchase>(storeId, "/inventory/purchases", send("POST", body));
export const editPurchase = (storeId: string, id: string, body: PurchaseEdit) => storeApi<Purchase>(storeId, purchase(id), send("PUT", body));
/** The full list: known payments with their id, new ones without. An empty list says there is nothing to pay. Also works on a received purchase. */
export const setPurchasePayments = (storeId: string, id: string, payments: PaymentInput[]) => storeApi<Purchase>(storeId, `${purchase(id)}/payments`, send("PUT", { payments }));
/** Freight and customs bills often come after the goods. The sales since it arrived are worked out again by the server. */
export const setPurchaseCosts = (storeId: string, id: string, body: PurchaseCosts) => storeApi<Purchase>(storeId, `${purchase(id)}/costs`, send("PUT", body));
export const setPurchaseStatus = (storeId: string, id: string, body: { status: PurchaseStatus; date?: string }) => storeApi<Purchase>(storeId, `${purchase(id)}/status`, send("POST", body));
export const setPaymentPaid = (storeId: string, id: string, paymentId: string, paidDate: string | null) => storeApi<Purchase>(storeId, `${purchase(id)}/payments/${encodeURIComponent(paymentId)}/paid`, send("POST", { paidDate }));
