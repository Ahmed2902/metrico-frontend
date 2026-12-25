import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString, type Range } from "./cost-http";

/* Returns, net revenue and return loss (backend AHM-183). Revenue is the line after discounts, before tax and without customer-paid
   shipping (basis DISCOUNTED_TOTAL_EX_TAX); tax is Unknown. Amounts keep their currency: totalsByCurrency, never converted. */

export const REVENUE_BASIS_LABEL = { DISCOUNTED_TOTAL_EX_TAX: "After discounts, before tax" } as const;
export type ReturnCondition = "RECOVERABLE" | "LOST";
export type ReturnCostComponent = "OUTBOUND_SHIPPING_RETAINED" | "RETURN_SHIPPING" | "HANDLING" | "RESTOCKING" | "INSPECTION" | "PACKAGING";
export const RETURN_COST_LABEL: Record<ReturnCostComponent, string> = {
  OUTBOUND_SHIPPING_RETAINED: "Outbound shipping kept by the courier", RETURN_SHIPPING: "Return shipping", HANDLING: "Handling", RESTOCKING: "Restocking", INSPECTION: "Inspection", PACKAGING: "Packaging",
};
/** A cost the merchant entered by hand. The product's own cost is never part of return loss. A reversal is a negative amount pointing at the entry it reverses. */
export type ReturnCostInput = {
  component: ReturnCostComponent; amount: number; currencyCode?: string; reference: string; eventId?: string;
  incurredAt?: string; /** Defaults to true. False records the cost as pending confirmation. */ confirmed?: boolean; confirmedAt?: string;
  attachedTo?: string; allocation?: Record<string, number>; reverses?: string; corrects?: string;
};

export type OpenReturn = {
  orderId: string; name: string; /** The day the order counts on. */ orderDate: string; lastRefundDate: string | null; currency: string; /** Null when a refund has no amount. */ refundedAmount: number | null;
  returnedUnits: number; /** Units Shopify already put back in stock. */ restockedUnits: number; items: { title: string; sku: string | null; returnedUnits: number; restockedUnits: number }[];
  /** BY_SETTING: counts as back in stock by the store's setting. COURIER_FEE_NOT_KNOWN: the setting does not cover it. Missing on an older server. */
  state?: "NOT_CHECKED" | "COURIER_FEE_NOT_KNOWN" | "BY_SETTING";
};
export type OpenReturns = { total: number; page: number; limit: number; hasMore: boolean; orders: OpenReturn[]; /** Orders that need an answer, and orders the setting counts. Missing on an older server. */ counts?: { unknown: number; bySetting: number } };
/** "Returned items count as back in stock unless marked lost" (backend docs/RETURN_DEFAULT.md). Off by default. It never changes product cost or stock. */
export type ReturnSetting = { backInStockUnlessLost: boolean; updatedAt: string | null };
export const getReturnSetting = (storeId: string) => api<ReturnSetting>(`${costsBase(storeId)}/returns/setting`);
export const putReturnSetting = (storeId: string, backInStockUnlessLost: boolean) => api<ReturnSetting>(`${costsBase(storeId)}/returns/setting`, jsonInit("PUT", { backInStockUnlessLost }));
/** Returned orders nobody said anything about. Each one keeps return losses and net profit Unknown. Newest order first; without dates, all of them. */
export const getOpenReturns = (storeId: string, q: { from?: string; to?: string; page?: number; limit?: number }) => api<OpenReturns>(`${costsBase(storeId)}/returns/open${queryString(q)}`);
export const getOrderReturns = (storeId: string, orderId: string) => api<Record<string, unknown>>(`${costsBase(storeId)}/returns/orders/${orderId}`);
export const putReturnInspection = (storeId: string, orderId: string, input: { condition: ReturnCondition; note?: string }) => api<Record<string, unknown>>(`${costsBase(storeId)}/returns/orders/${orderId}/inspection`, jsonInit("PUT", input));
export const addReturnCost = (storeId: string, orderId: string, input: ReturnCostInput) => api<Record<string, unknown>>(`${costsBase(storeId)}/returns/orders/${orderId}/costs`, jsonInit("POST", input));
export const getReturnsByProduct = (storeId: string, range: Range = {}) => api<Record<string, unknown>>(`${costsBase(storeId)}/returns/products${queryString(range)}`);

/** The server needs evidence for every merchant entry, and a negative amount must point at the entry it reverses. */
export function validateReturnCost(input: { component?: string; amount: number; reference: string; reverses?: string }) {
  const errors: string[] = [];
  if (!input.component) errors.push("Choose what the cost is for.");
  if (!input.reference.trim()) errors.push("Add a reference (an invoice, receipt or courier note) as evidence.");
  if (!Number.isFinite(input.amount) || input.amount === 0) errors.push("Enter an amount.");
  if (input.amount < 0 && !input.reverses) errors.push("A negative amount must say which earlier entry it reverses.");
  return errors;
}

type Totals = { currency?: string; total?: number | null }[];
/** A single total only when every amount is in one currency. With several, the total is withheld and each currency is listed. */
export function readCurrencyTotals(totalsByCurrency: Totals | undefined | null): { kind: "none" } | { kind: "single"; currency: string; total: number } | { kind: "many"; totals: { currency: string; total: number }[] } {
  const rows = (totalsByCurrency ?? []).filter((t): t is { currency: string; total: number } => typeof t.currency === "string" && typeof t.total === "number");
  if (rows.length === 0) return { kind: "none" };
  if (rows.length === 1) return { kind: "single", currency: rows[0]!.currency, total: rows[0]!.total };
  return { kind: "many", totals: rows };
}
