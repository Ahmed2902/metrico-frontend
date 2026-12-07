import { api } from "@/shared/lib/api";
import { costsBase, jsonInit, queryString } from "./cost-http";

/* Fixed monthly costs and one-off expenses (backend AHM-182). Categories: OPERATIONS, MARKETING, OTHER. Months are YYYY-MM. */

export type OperatingCategory = "OPERATIONS" | "MARKETING" | "OTHER";
export type FixedCost = { id?: string; costKey: string; name: string; category: OperatingCategory; amount: number; currencyCode: string | null; startMonth: string; endMonth: string | null; notes?: string | null; [key: string]: unknown };
export type OneOffExpense = { id: string; name: string; category: OperatingCategory; amount: number; currencyCode: string | null; expenseDate: string; notes?: string | null };
export type FixedCostInput = { name: string; category?: OperatingCategory; amount: number; currencyCode?: string; startMonth: string; endMonth?: string; notes?: string };
export type FixedCostChange = { fromMonth: string; amount?: number; currencyCode?: string; name?: string; notes?: string };
export type OneOffInput = { name: string; category?: OperatingCategory; amount: number; currencyCode?: string; expenseDate: string; notes?: string };

export const listFixedCosts = (storeId: string) => api<{ costs: FixedCost[] }>(`${costsBase(storeId)}/fixed`);
export const createFixedCost = (storeId: string, input: FixedCostInput) => api<FixedCost>(`${costsBase(storeId)}/fixed`, jsonInit("POST", input));
export const fixedCostHistory = (storeId: string, costKey: string) => api<{ versions: FixedCost[] }>(`${costsBase(storeId)}/fixed/${costKey}/history`);
export const changeFixedCost = (storeId: string, costKey: string, input: FixedCostChange) => api<FixedCost>(`${costsBase(storeId)}/fixed/${costKey}`, jsonInit("PUT", input));
export const endFixedCost = (storeId: string, costKey: string, lastMonth: string) => api<FixedCost>(`${costsBase(storeId)}/fixed/${costKey}/end`, jsonInit("POST", { lastMonth }));
export const listOneOffs = (storeId: string) => api<{ expenses: OneOffExpense[] }>(`${costsBase(storeId)}/one-offs`);
export const createOneOff = (storeId: string, input: OneOffInput) => api<OneOffExpense>(`${costsBase(storeId)}/one-offs`, jsonInit("POST", input));
export const deleteOneOff = (storeId: string, id: string) => api<unknown>(`${costsBase(storeId)}/one-offs/${id}`, { method: "DELETE" });
/** Daily fixed, one-off and total, per-item totals, conversions and unavailable charges. Charges that could not be priced are listed, not counted as 0. */
export const getOperatingCosts = (storeId: string, days = 28) => api<Record<string, unknown>>(`${costsBase(storeId)}/operating${queryString({ days })}`);

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
export function validateFixedCost(input: { name: string; amount: number; startMonth: string; endMonth?: string }) {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push("Enter a name.");
  if (!Number.isFinite(input.amount) || input.amount < 0) errors.push("The amount cannot be negative.");
  if (!MONTH.test(input.startMonth)) errors.push("Use a start month such as 2026-03.");
  if (input.endMonth && !MONTH.test(input.endMonth)) errors.push("Use an end month such as 2026-12.");
  if (input.endMonth && MONTH.test(input.startMonth) && MONTH.test(input.endMonth) && input.endMonth < input.startMonth) errors.push("The end month must not be before the start month.");
  return errors;
}
