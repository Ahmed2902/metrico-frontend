import { api } from "@/shared/lib/api";
import type { MonthOrder, OrderDelivery } from "@/modules/profit-and-loss/profit-and-loss.api";

/* The order side panel (backend AHM-213): GET /v1/stores/:storeId/orders/:orderId/detail returns the Shopify order plus every other section, each
   either { state: "AVAILABLE", data } or { state: "UNAVAILABLE", code, reason }. A missing number is never 0: it is Unknown with its reason.
   GET /v1/stores/:storeId/shipments/:shipmentId is the shipment panel. Money from the Shopify order arrives as decimal strings. */

export type Section<T> = { state: "AVAILABLE"; data: T } | { state: "UNAVAILABLE"; code: string; reason: string };
type Dec = string | number | null;

export type OrderLine = {
  id: string; shopifyLineItemId?: string; shopifyProductId?: string | null; shopifyVariantId?: string | null; sku: string | null; title: string; variantTitle: string | null;
  quantity: number; currentQuantity: number; /** Null for a role that may not see money. */ refundableQuantity: number | null;
  originalUnitPrice: Dec; originalTotal: Dec; /** Shopify's own figure: it leaves out discounts on the whole order. Use lineNet. */ discountedTotal: Dec; /** The VAT inside this line, taken out of netTotal. Only for a store that counts sales without it; null: not read. */ netTax?: Dec; /** The line after every discount, worked out by the server. Null: it could not be read. Missing on an older server. */ netTotal?: Dec; /** The line at full price minus netTotal: every discount on it. */ netDiscount?: Dec; discountedUnitPriceAfterAllDiscounts: Dec; totalDiscount: Dec;
  discountAllocations: unknown; requiresShipping?: boolean; restockable?: boolean;
  product: { id: string; title: string } | null; variant: { id: string; title: string | null; displayName: string | null; sku: string | null } | null;
};
export type OrderRefund = {
  id: string; shopifyRefundId?: string; shopifyCreatedAt: string | null; processedAt: string | null; totalRefunded: Dec; currencyCode: string | null;
  lineItems: { id: string; quantity: number; restocked: boolean | null; restockType: string | null; price: Dec; subtotal: Dec; tax: Dec; orderLineItemId: string | null; location: { id: string; name: string } | null }[];
};
export type ShopifyOrder = {
  id: string; shopifyOrderId?: string; name: string; shopifyCreatedAt: string; processedAt: string | null; shopifyUpdatedAt: string | null; cancelledAt: string | null; cancelReason: string | null;
  sourceName: string | null; isTest: boolean; currencyCode: string; presentmentCurrencyCode: string | null;
  displayFinancialStatus: string | null; displayFulfillmentStatus: string | null;
  currentSubtotalLineItemsQuantity: number | null; currentSubtotalAmount: Dec; currentShippingAmount: Dec; currentTotalDiscountsAmount: Dec; currentTotalTaxAmount: Dec; currentTotalAmount: Dec;
  discountCodes: unknown; lineItems: OrderLine[]; /** Null for a role that may not see money: that is not "no refunds". */ refunds: OrderRefund[] | null;
};

export type CostItem = { itemId?: string; itemKey?: string; name: string; category: string; basis: string; status: "KNOWN" | "UNKNOWN"; amount: number | null; source?: string; reason?: string };
export type CostLine = { lineId: string; quantity: number; cogs: { status: "KNOWN" | "UNKNOWN"; unitCost: number | null; total: number | null; source: "SHOPIFY" | "MANUAL" | "STOCK_ORDER" | null; reason?: string }; items: CostItem[] };
export type OrderCosts = {
  orderId: string; orderDate: string; currency: string; lines: CostLine[]; orderItems: CostItem[];
  totals: { cogsBase: number; cogsCustom: number; cogsTotal: number; cogsUnknownUnits: number; cogsKnownUnits: number; cogs: { status: "KNOWN" | "INCOMPLETE"; total: number | null; knownSubtotal: number; coverage: { known: number; total: number } }; otherByCategory: Record<string, number>; unknownItems: number };
};
export type OrderShipping = { orderId: string; source: string; isDefault: boolean; sourceLabel: string; charged: number | null; cost: number | null; profitLoss: number | null; status: "KNOWN" | "UNKNOWN"; reason: string | null; usedDefaultRate?: boolean; regionKey: string | null };
export type FeeLine = { gatewayKey: string; gatewayName: string; source: "ACTUAL" | "ESTIMATED" | "COURIER" | "GATEWAY" | "UNKNOWN"; amount: number | null; currencyCode: string; reason: string | null; basis: Record<string, unknown>; fallbackFromActual: boolean };
export type OrderPaymentFees = { orderId: string; lines: FeeLine[]; total: number | null; knownSubtotal: number; status: "KNOWN" | "INCOMPLETE" };
export type OrderOutcome = "DELIVERED" | "PARTIALLY_DELIVERED" | "IN_PROGRESS" | "RETURNED" | "FAILED" | "CANCELLED" | "UNKNOWN" | "NO_SHIPMENT";
export type OrderShipment = { id: string; providerShipmentId?: string; trackingNumber: string | null; merchantReference: string | null; kind: string; status: string; statusOccurredAt: string | null; linkedOrderId: string | null; successorShipmentId: string | null; rawType?: string | null; rawState?: number | string | null; codAmount?: number | string | null };
export type OrderCourier = { orderId: string; outcome: OrderOutcome; customerReturn: "NONE" | "IN_PROGRESS" | "COMPLETED"; shipments: OrderShipment[] };
export type OrderRegion = { status: string; method: string | null; countryCode: string | null; regionKey: string | null; rawProvince: string | null; rawProvinceCode: string | null; rawCity: string | null };
export type OrderCustomer = { customerOrderIndex: number | null; daysToConversion: number | null; customerJourneyReady: boolean | null; kind: "NEW" | "RETURNING" | "UNKNOWN"; orderNumber: number | null; reason: string | null };
export type OrderFlag = { code: string; severity: "INFO" | "WARNING"; message: string };

/** The order's own row of the profit statement, so the two always agree. PENDING: with the courier, so it counts nowhere yet and the amounts are what it brings if it arrives. */
export type OrderProfit = { currency: string; /** What the return cost: goods that cannot be sold again, the trip back. Not in the profit of the order. Null: not known yet. */ returnLoss: number | null; row: Omit<MonthOrder, "name" | "delivery"> & { delivery: OrderDelivery | "PENDING" } };

export type OrderDetail = { order: ShopifyOrder; costs: Section<OrderCosts>; shipping: Section<OrderShipping>; paymentFees: Section<OrderPaymentFees>; profit: Section<OrderProfit>; courier: Section<OrderCourier>; customer: OrderCustomer; region: Section<OrderRegion>; flags: OrderFlag[] };

export type ShipmentEvent = { id: string; occurredAt: string; status: string; rawType: string | null; rawState: number | string | null; source: string | null; evidence: unknown; recordedAt?: string };
export type ShipmentLinkEvent = { id: string; orderId: string | null; action: "LINKED" | "UNLINKED" | "REJECTED"; method: "AUTO_EXACT" | "MANUAL"; actorUserId: string | null; reason: string | null; createdAt: string };
export type ShipmentDetail = {
  id: string; provider: string; providerShipmentId: string; trackingNumber: string | null; merchantReference: string | null; kind: string; rawType: string | null; status: string;
  rawState: number | string | null; rawStatusLabel: string | null; statusOccurredAt: string | null; codAmount: number | null; currencyCode: string | null; shippingFeeAmount: number | null; codFeeAmount: number | null;
  feeDetails: unknown; destinationCity: string | null; destinationZone: string | null; providerCreatedAt: string | null; providerUpdatedAt: string | null; lastSeenAt: string | null; createdAt: string;
  successorShipmentId?: string | null; linkedOrderId: string | null;
  linkedOrder: { id: string; name: string; currencyCode: string; total: number | null; createdAt: string } | null;
  replaces: { id: string; trackingNumber: string | null; status: string }[]; replacedBy: string | null;
  unknown: { shippingFee: string | null; codAmount: string | null; destination: string | null; order: string | null };
  statusHistory: ShipmentEvent[]; linkHistory: ShipmentLinkEvent[];
};

/** For a role that may not see money the server sends null in place of the cost, shipping and fee sections. Each becomes a section that is not available, with the reason. */
const HIDDEN = { state: "UNAVAILABLE", code: "MONEY_RESTRICTED", reason: "Not available for your role" } as const;
const NOT_SENT = { state: "UNAVAILABLE", code: "NOT_SENT", reason: "The profit of this order could not be read" } as const;
export const orderShape = (d: OrderDetail): OrderDetail => ({ ...d, costs: d.costs ?? HIDDEN, shipping: d.shipping ?? HIDDEN, paymentFees: d.paymentFees ?? HIDDEN, profit: d.profit === undefined ? NOT_SENT : (d.profit ?? HIDDEN) });

export const getOrderDetail = (storeId: string, orderId: string) => api<OrderDetail>(`/v1/stores/${storeId}/orders/${encodeURIComponent(orderId)}/detail`).then(orderShape);
export const getShipmentDetail = (storeId: string, shipmentId: string) => api<ShipmentDetail>(`/v1/stores/${storeId}/shipments/${encodeURIComponent(shipmentId)}`);
