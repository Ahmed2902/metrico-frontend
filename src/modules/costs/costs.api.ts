import { api } from "@/shared/lib/api";

/* Cost model client (backend AHM-179), under /v1/stores/:storeId/costs. Members read; owners and admins write.
   A missing cost is Unknown (status INCOMPLETE or UNKNOWN with a reason), never zero: callers must not turn null into 0. */

export type CostScopeType = "PRODUCT" | "VARIANT";
export type CostItemScope = "ALL_PRODUCTS" | "COLLECTION" | "PRODUCT" | "VARIANT";
export type CostCategory = "COGS" | "SHIPPING" | "PAYMENT_FEES" | "MARKETING" | "OPERATIONS" | "OTHER";
export type CostBasis = "PER_UNIT" | "PER_ORDER" | "PERCENT_OF_REVENUE";
export type UnknownReason = "NO_COST" | "CURRENCY_MISMATCH" | "NO_REVENUE" | "NO_VARIANT";

export type CogsOverride = { id: string; scopeType: CostScopeType; scopeId: string; amount: number; currencyCode: string; effectiveFrom: string; effectiveUntil: string | null; note?: string | null };
export type CostItem = {
  id: string; itemKey: string; version: number; name: string; category: CostCategory; basis: CostBasis; amount: number;
  currencyCode: string | null; scopeType: CostItemScope; scopeId: string | null; effectiveFrom: string; effectiveUntil: string | null; notes?: string | null;
};

export type CogsOverrideInput = { scopeType: CostScopeType; scopeId: string; amount: number; currencyCode?: string; effectiveFrom?: string; note?: string };
export type CostItemInput = { name: string; category: CostCategory; basis: CostBasis; amount: number; currencyCode?: string; scopeType?: CostItemScope; scopeId?: string; effectiveFrom?: string; effectiveUntil?: string; notes?: string };
export type CostItemVersionInput = { basis?: CostBasis; amount?: number; currencyCode?: string; effectiveFrom?: string; notes?: string };

export type OrderCogs = { status: "KNOWN" | "INCOMPLETE"; total: number | null; knownSubtotal: number; coverage: { known: number; total: number } };
/** Every cost for an order, per line and per order, with the source and version used. */
export type OrderCosts = { orderId: string; orderDate: string; totals?: { cogsBase?: number | null; cogsCustom?: number | null; cogsUnknownUnits?: number; cogs?: OrderCogs; unknownItems?: number }; [key: string]: unknown };
export type CostCoverage = { range: { from: string; to: string; timezone: string }; truncated?: boolean; [key: string]: unknown };

const base = (storeId: string) => `/v1/stores/${storeId}/costs`;
const json = (method: string, body?: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const query = (params: Record<string, string | number | undefined>) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v !== undefined) q.set(k, String(v)); const s = q.toString(); return s ? `?${s}` : ""; };

export const listCogsOverrides = (storeId: string, filter: { scopeType?: CostScopeType; scopeId?: string } = {}) => api<{ overrides: CogsOverride[] }>(`${base(storeId)}/cogs-overrides${query(filter)}`);
export const setCogsOverride = (storeId: string, input: CogsOverrideInput) => api<CogsOverride>(`${base(storeId)}/cogs-overrides`, json("PUT", input));
export const endCogsOverride = (storeId: string, id: string, effectiveUntil?: string) => api<CogsOverride>(`${base(storeId)}/cogs-overrides/${id}/end`, json("POST", { effectiveUntil }));
export const listCostItems = (storeId: string) => api<{ items: CostItem[] }>(`${base(storeId)}/items`);
export const createCostItem = (storeId: string, input: CostItemInput) => api<CostItem>(`${base(storeId)}/items`, json("POST", input));
export const costItemHistory = (storeId: string, itemKey: string) => api<{ versions: CostItem[] }>(`${base(storeId)}/items/${itemKey}/history`);
export const newCostItemVersion = (storeId: string, itemKey: string, input: CostItemVersionInput) => api<CostItem>(`${base(storeId)}/items/${itemKey}`, json("PUT", input));
export const endCostItem = (storeId: string, itemKey: string, effectiveUntil?: string) => api<CostItem>(`${base(storeId)}/items/${itemKey}/end`, json("POST", { effectiveUntil }));
export const getCostCoverage = (storeId: string, range: { from?: string; to?: string; days?: number } = {}) => api<CostCoverage>(`${base(storeId)}/coverage${query(range)}`);
export const getOrderCosts = (storeId: string, orderId: string) => api<OrderCosts>(`${base(storeId)}/orders/${orderId}`);

/** Order COGS for display: Unknown (null) unless every line has a cost. The known part is shown separately, never as the total. */
export function readOrderCogs(cogs: OrderCogs | undefined): { kind: "known"; total: number } | { kind: "unknown"; knownSubtotal: number; coverage: { known: number; total: number } } | { kind: "unknown"; knownSubtotal: 0; coverage: { known: 0; total: 0 } } {
  if (!cogs) return { kind: "unknown", knownSubtotal: 0, coverage: { known: 0, total: 0 } };
  if (cogs.status === "KNOWN" && cogs.total !== null) return { kind: "known", total: cogs.total };
  return { kind: "unknown", knownSubtotal: cogs.knownSubtotal, coverage: cogs.coverage };
}

/* Variant costs with an only-missing filter and a coverage figure, and the bulk "cost as % of price" change with undo (backend AHM-313). A variant with no cost has unitCost null: Unknown, never 0. */
export type VariantCostRow = { variantId: string; productId: string; productTitle: string; variantTitle: string | null; sku: string | null; price: number | null; /** As it was entered. */ unitCost: number | null; /** What it counts as in profit: without VAT the business gets back, with VAT it does not. Absent on an older server. */ costInProfit?: number | null; hasCost: boolean; /** STOCK_ORDER: from the last stock order that arrived. */ source: "SHOPIFY" | "MANUAL" | "STOCK_ORDER" | null; setAsPercentOfPrice: number | null };
export type VariantCostList = { coverage: { known: number; total: number; missing: number }; page: number; limit: number; total: number; truncated: boolean; variants: VariantCostRow[] };
export type BulkPercentInput = { variantIds?: string[]; filter?: { onlyMissing: boolean; search?: string }; percent: number; replaceExisting: boolean };
export type BulkSkipReason = "NO_PRICE" | "HAS_COST" | "CHANGED_JUST_NOW";
export type BulkPercentResult = { batchId: string; percent: number; applied: number; skipped: { variantId: string; reason: BulkSkipReason }[]; counts: { applied: number; skippedNoPrice: number; skippedHasCost: number; skippedChangedJustNow: number } };
export type BulkUndoResult = { batchId: string; restored: number; changedSince: number };

export const listVariantCosts = (storeId: string, q: { onlyMissing?: boolean; search?: string; page?: number; limit?: number } = {}) =>
  api<VariantCostList>(`${base(storeId)}/variants${query({ onlyMissing: q.onlyMissing ? "true" : undefined, search: q.search?.trim() || undefined, page: q.page, limit: q.limit })}`);
export const applyBulkPercent = (storeId: string, input: BulkPercentInput) => api<BulkPercentResult>(`${base(storeId)}/bulk-percent`, json("POST", input));
export const undoBulkPercent = (storeId: string, batchId: string) => api<BulkUndoResult>(`${base(storeId)}/bulk-percent/${batchId}/undo`, json("POST"));
