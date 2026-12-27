import { guardMoney } from "@/shared/lib/money-access";
import type { DataQualityItem, ShippingSetting, ShippingSource, ShippingSummary, UnknownReason } from "./shipping-cost.api";

/* Words and formatting for shipping cost. Pure functions. Unknown is never 0. */

export const SOURCE_LABEL: Record<ShippingSource, string> = { COURIER: "Courier fees (Bosta)", SHOPIFY_SHIPPING_CHARGE: "Shopify shipping charge", MERCHANT_RULE: "Merchant rule" };
export const SOURCE_HELP: Record<ShippingSource, string> = {
  COURIER: "The courier's delivery fee on the order's linked shipments. Unknown until the courier reports a fee: never 0 and never the customer's charge.",
  SHOPIFY_SHIPPING_CHARGE: "What the customer paid for shipping is treated as the cost, so shipping profit or loss is always zero.",
  MERCHANT_RULE: "A flat cost per order, or a cost per governorate. Rule costs are estimates.",
};
export const UNKNOWN_REASON: Record<UnknownReason, string> = {
  NO_LINKED_SHIPMENT: "No courier shipment is linked to the order",
  COURIER_FEE_MISSING: "The courier has not reported a fee yet",
  CURRENCY_UNKNOWN: "The courier did not say which currency its fee is in",
  CURRENCY_MISMATCH: "The cost is in another currency than the store",
  NO_CHARGE_DATA: "Shopify gave no shipping amount",
  NO_RULE_AMOUNT: "The merchant rule has no amount for this order",
};
export const reasonLabel = (code: string) => (code in UNKNOWN_REASON ? UNKNOWN_REASON[code as UnknownReason] : code.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

export const money = guardMoney((n: number, currency: string) => `${n < 0 ? "−" : ""}${currency} ${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0, minimumFractionDigits: Math.abs(n) < 100 && n % 1 !== 0 ? 2 : 0 })}`);
export const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });

/** With a courier connected and nothing chosen, its own fees are the cost and nothing has to be confirmed. */
export const usesCourierFees = (s: Pick<ShippingSetting, "current">) => s.current.source === "COURIER" && Boolean(s.current.isDefault);
/** The source in force, with "default, not confirmed" until the merchant has saved one. */
export function currentSourceText(s: Pick<ShippingSetting, "confirmed" | "current">): string {
  const label = SOURCE_LABEL[s.current.source];
  return s.confirmed || usesCourierFees(s) ? label : `${label} (default, not confirmed)`;
}

/** Cost with its coverage: a known cost with Unknown orders is "At least", never a total. */
export function costText(s: Pick<ShippingSummary, "totalCost" | "knownCost" | "unknownOrders" | "knownOrders" | "currencyCode">): string {
  if (s.knownOrders === 0 && s.unknownOrders > 0) return "Unknown";
  return s.totalCost === null ? `At least ${money(s.knownCost, s.currencyCode)}` : money(s.totalCost, s.currencyCode);
}
export const unknownReasons = (s: Pick<ShippingSummary, "unknownByReason">) => Object.entries(s.unknownByReason).filter(([, n]) => (n ?? 0) > 0).map(([code, n]) => ({ code, label: reasonLabel(code), orders: n as number })).sort((a, b) => b.orders - a.orders);
export const qualityText = (i: DataQualityItem) => `${count(i.orders)} ${i.orders === 1 ? "order" : "orders"}: ${i.message}`;
