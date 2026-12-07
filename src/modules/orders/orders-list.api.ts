import { api } from "@/shared/lib/api";

/* The store's real orders (backend): GET /v1/stores/:storeId/integrations/shopify/orders. Filters are the same ones the export takes, so a file matches the
   table. Money is sent as decimal strings. `id` is the Metrico order id the order panel opens. */

export type OrderListItem = {
  id: string; shopifyOrderId: string; name: string; shopifyCreatedAt: string; processedAt: string | null; cancelledAt: string | null; cancelReason: string | null;
  sourceName: string | null; isTest: boolean; currencyCode: string; presentmentCurrencyCode: string | null;
  displayFinancialStatus: string | null; displayFulfillmentStatus: string | null;
  currentSubtotalAmount: string | null; currentShippingAmount: string | null; currentTotalDiscountsAmount: string | null; currentTotalTaxAmount: string | null; currentTotalAmount: string | null;
  discountCodes: unknown; lineItemCount: number; orderedQuantity: number; currentQuantity: number; refundCount: number; refundedAmount: string | null;
};
export type OrderList = { items: OrderListItem[]; page: number; limit: number; total: number; totalPages?: number; hasNext?: boolean };
export type OrderListFilters = { q?: string; financialStatus?: string; fulfillmentStatus?: string; sourceName?: string; isTest?: boolean; from?: string; to?: string };

export function getOrders(storeId: string, f: OrderListFilters, page: number, limit = 25) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, page, limit })) if (v !== undefined && v !== "") p.set(k, String(v));
  return api<OrderList>(`/v1/stores/${storeId}/integrations/shopify/orders?${p.toString()}`);
}
