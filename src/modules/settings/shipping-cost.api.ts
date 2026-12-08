import { api } from "@/shared/lib/api";

/* Shipping cost (backend AHM-180, AHM-211): /v1/stores/:storeId/costs/shipping/{setting,summary}. Each store picks one source for shipping cost,
   effective-dated. With the courier as the source the cost is the courier's fee on the order's linked shipments: it is Unknown, never 0, until the
   courier reports a fee (and never the customer's charge). Totals count Unknown orders separately. */

export type ShippingSource = "COURIER" | "SHOPIFY_SHIPPING_CHARGE" | "MERCHANT_RULE";
export type UnknownReason = "NO_CHARGE_DATA" | "CURRENCY_MISMATCH" | "NO_RULE_AMOUNT" | "NO_LINKED_SHIPMENT" | "COURIER_FEE_MISSING" | "CURRENCY_UNKNOWN";
export type SettingRow = { id?: string; source: ShippingSource; isDefault?: boolean; defaultAmount?: number | null; currencyCode?: string | null; effectiveFrom?: string; effectiveUntil?: string | null; rates?: Record<string, number> | { regionKey: string; amount: number }[] };
export type ShippingSetting = {
  confirmed: boolean; needsSetup: boolean; current: SettingRow;
  available: Record<ShippingSource, boolean>; recommended: ShippingSource; history: SettingRow[];
};
export type DataQualityItem = { code: string; orders: number; message: string };
export type ShippingSummary = {
  range: { from: string; to: string; timezone: string }; currencyCode: string;
  orders: number; knownOrders: number; unknownOrders: number;
  charged: number; knownCost: number; totalCost: number | null; profitLoss: number; shippingLoss: number; lossOrders: number;
  bySource: Partial<Record<ShippingSource, number>>; unknownByReason: Partial<Record<UnknownReason, number>>;
  dataQuality: DataQualityItem[]; truncated: boolean;
};

/** What PUT /setting takes. Only a merchant rule has amounts and rates; the effective date is an ISO instant. */
export type ShippingSettingInput = { source: ShippingSource; defaultAmount?: number; currencyCode?: string; rates?: { regionKey: string; amount: number }[]; effectiveFrom?: string };

const base = (storeId: string) => `/v1/stores/${storeId}/costs/shipping`;
export const getShippingSetting = (storeId: string) => api<ShippingSetting>(`${base(storeId)}/setting`);
export const getShippingSummary = (storeId: string, days = 28) => api<ShippingSummary>(`${base(storeId)}/summary?days=${days}`);
export const putShippingSetting = (storeId: string, input: ShippingSettingInput) => api<ShippingSetting>(`${base(storeId)}/setting`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
