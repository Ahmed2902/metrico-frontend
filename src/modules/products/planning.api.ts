import { api } from "@/shared/lib/api";

/* Lead time, safety buffer and supplier (backend AHM-198). One setting set at three levels: a variant beats its product, which beats the store
   default, and each field resolves on its own. Until the merchant saves once, the store lead time (14 days) and buffer (7 days) are Metrico starting
   values, not supplier terms (merchantConfirmed false). Days are whole numbers 0 to 365. Writes are owner/admin. */

export type PlanningSource = "VARIANT" | "PRODUCT" | "STORE" | "NONE";
export type Resolved<T> = { value: T; source: PlanningSource; merchantConfirmed: boolean };
export type ResolvedPlanning = { leadTimeDays: Resolved<number>; safetyBufferDays: Resolved<number>; supplierName: Resolved<string | null>; coverDays: number };
export type PlanningDefaults = { leadTimeDays: number; safetyBufferDays: number; supplierName: string | null; lowStockThreshold: number; /** AHM-200. Older servers do not send it. */ slowMovingDays?: number; merchantConfirmed: boolean; reviewedAt: string | null };
export type PlanningOverride = {
  id: string; scope: "PRODUCT" | "VARIANT"; productId: string | null; variantId: string | null; productTitle: string | null; variantTitle: string | null;
  leadTimeDays: number | null; safetyBufferDays: number | null; supplierName: string | null; updatedAt: string;
};
export type PlanningSettings = { defaults: PlanningDefaults; overrides: PlanningOverride[]; resolutionOrder: string };
export type VariantPlanning = { variantId: string; productId: string; productTitle: string | null; variantTitle: string | null; planning: ResolvedPlanning; resolutionOrder: string };
export type PlanningHistoryItem = { id?: string; scope: "STORE" | "PRODUCT" | "VARIANT"; productId: string | null; variantId: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; changedByUserId: string | null; changedAt: string };
export type PlanningHistory = { total: number; page: number; limit: number; items: PlanningHistoryItem[] };
export type OverrideResult = { override: { leadTimeDays: number | null; safetyBufferDays: number | null; supplierName: string | null } | null; changed: boolean; cleared: boolean };
export type StoreDefaultsInput = { restockLeadTimeDays: number; lowStockThreshold: number; safetyBufferDays?: number; supplierName?: string | null; slowMovingDays?: number };
/** A change to one product or variant. A field left out is unchanged; null follows the next level up. */
export type OverrideInput = ({ productId: string; variantId?: undefined } | { variantId: string; productId?: undefined }) & { leadTimeDays?: number | null; safetyBufferDays?: number | null; supplierName?: string | null };

const base = (storeId: string) => `/v1/stores/${storeId}/inventory/planning`;
const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const getPlanning = (storeId: string, demo = false) => api<PlanningSettings>(base(storeId), {}, demo ? { serverDemo: true } : {});
export const getVariantPlanning = (storeId: string, variantId: string) => api<VariantPlanning>(`${base(storeId)}/variants/${encodeURIComponent(variantId)}`);
export const getPlanningHistory = (storeId: string, page = 1, limit = 10) => api<PlanningHistory>(`${base(storeId)}/history?limit=${limit}&page=${page}`);
export const saveStoreDefaults = (storeId: string, input: StoreDefaultsInput) => api<unknown>(`/v1/stores/${storeId}/intelligence/settings/inventory-planning`, json("PATCH", input));
export const saveOverride = (storeId: string, input: OverrideInput) => api<OverrideResult>(`${base(storeId)}/overrides`, json("PUT", input));
export const removeOverride = (storeId: string, id: string) => api<{ removed: boolean }>(`${base(storeId)}/overrides/${encodeURIComponent(id)}`, json("DELETE"));
