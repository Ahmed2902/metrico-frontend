import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString, type Range } from "./cost-http";

/* Shipping cost source of truth (backend AHM-180). One source per store, effective-dated; orders keep the source they were created under.
   COURIER cost is Unknown until courier fees exist (COURIER_FEES_NOT_AVAILABLE): never zero and never the customer's charge. */

export type ShippingSource = "SHOPIFY_SHIPPING_CHARGE" | "MERCHANT_RULE" | "COURIER";
export type ShippingRate = { regionKey: string; amount: number };
export type ShippingSettingInput = { source: ShippingSource; defaultAmount?: number; currencyCode?: string; rates?: ShippingRate[]; effectiveFrom?: string };

export type ShippingSetting = {
  source: ShippingSource;
  /** False for the default (Shopify shipping charge) until the merchant confirms a source. */
  confirmed: boolean;
  needsSetup: boolean;
  available: ShippingSource[];
  recommended: ShippingSource | null;
  history: { source: ShippingSource; effectiveFrom: string; effectiveUntil?: string | null; [key: string]: unknown }[];
  [key: string]: unknown;
};
/** Totals are Unknown (null) unless every order is known; the unknown orders are counted separately. */
export type ShippingSummary = { range?: { from: string; to: string }; charged?: number | null; totalCost: number | null; profitLoss?: number | null; shippingLoss?: number | null; lossOrders?: number; unknownOrders?: number; [key: string]: unknown };

export const getShippingSetting = (storeId: string) => api<ShippingSetting>(`${costsBase(storeId)}/shipping/setting`);
export const putShippingSetting = (storeId: string, input: ShippingSettingInput) => api<ShippingSetting>(`${costsBase(storeId)}/shipping/setting`, jsonInit("PUT", input));
export const getShippingSummary = (storeId: string, range: Range = {}) => api<ShippingSummary>(`${costsBase(storeId)}/shipping/summary${queryString(range)}`);
export const getOrderShipping = (storeId: string, orderId: string) => api<Record<string, unknown>>(`${costsBase(storeId)}/shipping/orders/${orderId}`);

export const SHIPPING_SOURCE_LABEL: Record<ShippingSource, string> = {
  SHOPIFY_SHIPPING_CHARGE: "Shopify shipping charge",
  MERCHANT_RULE: "Merchant rule",
  COURIER: "Courier fees",
};

/** Wording for the current source. The default is shown as not confirmed so the merchant is asked to confirm it. */
export function shippingSourceNotice(setting: Pick<ShippingSetting, "source" | "confirmed" | "needsSetup">) {
  const label = SHIPPING_SOURCE_LABEL[setting.source];
  return setting.needsSetup || !setting.confirmed ? `${label} (default, not confirmed)` : label;
}
