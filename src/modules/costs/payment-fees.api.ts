import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString, type Range } from "./cost-http";

/* Payment fees (backend AHM-181). The Shopify gateway and balance sync is not built, so orders show Unknown fees
   (ORDER_GATEWAY_UNKNOWN) until a rule is set and a gateway is known. Unknown is never shown as 0. */

export type FeeRule = { id?: string; gatewayKey: string; gatewayName: string; percent: number; fixedAmount: number; currencyCode: string | null; effectiveFrom: string; effectiveUntil: string | null; [key: string]: unknown };
export type FeeRuleInput = { gatewayName: string; percent: number; fixedAmount?: number; currencyCode?: string; effectiveFrom?: string };
export type FeeGateway = { gatewayKey?: string; gatewayName: string; hasRule?: boolean; orders?: number; [key: string]: unknown };

/** A stored rule carries its name as `displayName`; without one the key is still better than nothing. */
export const listFeeRules = async (storeId: string) => {
  const { rules } = await api<{ rules: (Omit<FeeRule, "gatewayName"> & { gatewayName?: string; displayName?: string })[] }>(`${costsBase(storeId)}/payment-fees/rules`);
  return { rules: rules.map((r): FeeRule => ({ ...r, gatewayName: r.displayName ?? r.gatewayName ?? r.gatewayKey } as FeeRule)) };
};
export const putFeeRule = (storeId: string, input: FeeRuleInput) => api<FeeRule>(`${costsBase(storeId)}/payment-fees/rules`, jsonInit("PUT", input));
export const feeRuleHistory = (storeId: string, gatewayKey: string) => api<{ versions: FeeRule[] }>(`${costsBase(storeId)}/payment-fees/rules/${gatewayKey}/history`);
export const endFeeRule = (storeId: string, gatewayKey: string, effectiveUntil?: string) => api<FeeRule>(`${costsBase(storeId)}/payment-fees/rules/${gatewayKey}/end`, jsonInit("POST", { effectiveUntil }));
/** Gateways seen on the orders of a period; without dates the server uses its own default period. */
export const listFeeGateways = (storeId: string, q?: { from: string; to: string }) => api<{ gateways: FeeGateway[] }>(`${costsBase(storeId)}/payment-fees/gateways${q ? `?from=${q.from}&to=${q.to}` : ""}`);
export const getFeeSummary = (storeId: string, range: Range = {}) => api<Record<string, unknown>>(`${costsBase(storeId)}/payment-fees/summary${queryString(range)}`);
export const getOrderFees = (storeId: string, orderId: string) => api<Record<string, unknown>>(`${costsBase(storeId)}/payment-fees/orders/${orderId}`);

/** A percentage is 0 to 100 and a fixed amount is not negative; the form checks this before the server does. */
export function validateFeeRule(input: { gatewayName: string; percent: number; fixedAmount?: number }) {
  const errors: string[] = [];
  if (!input.gatewayName.trim()) errors.push("Enter the payment method name.");
  if (!Number.isFinite(input.percent) || input.percent < 0 || input.percent > 100) errors.push("The percentage must be between 0 and 100.");
  if (input.fixedAmount !== undefined && (!Number.isFinite(input.fixedAmount) || input.fixedAmount < 0)) errors.push("The fixed fee cannot be negative.");
  return errors;
}
