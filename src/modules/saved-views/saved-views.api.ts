import { api } from "@/shared/lib/api";

/* Saved views (backend AHM-216): /v1/stores/:storeId/saved-views. A saved view is a screen's filters under a name: the page's URL query, stored so it can be
   reopened in one click. Nothing about the numbers is stored, so a saved view always shows today's data. Personal views are visible to their owner only;
   team views to every member. */

export type SavedViewArea = "BUSINESS_PERFORMANCE" | "MONEY" | "ADS" | "CREATIVES" | "PRODUCTS" | "INVENTORY" | "ORDERS" | "CUSTOMERS" | "DELIVERY" | "REPORTS" | "DATA_QUALITY" | "ADVISOR" | "TRACKING";
export type Visibility = "PERSONAL" | "TEAM";
export type ParamValue = string | number | boolean;
export type ViewParams = Record<string, ParamValue | ParamValue[]>;
export type SavedView = { id: string; name: string; area: SavedViewArea; visibility: Visibility; params: ViewParams; query: string; isMine: boolean; canEdit: boolean; canChangeVisibility: boolean; createdAt: string; updatedAt: string };

const base = (storeId: string) => `/v1/stores/${storeId}/saved-views`;
const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const listSavedViews = (storeId: string, area: SavedViewArea) => api<{ views: SavedView[] }>(`${base(storeId)}?area=${area}`);
export const createSavedView = (storeId: string, input: { name: string; area: SavedViewArea; visibility: Visibility; params: ViewParams }) => api<SavedView>(base(storeId), json("POST", input));
export const updateSavedView = (storeId: string, id: string, patch: { name?: string; params?: ViewParams; visibility?: Visibility }) => api<SavedView>(`${base(storeId)}/${encodeURIComponent(id)}`, json("PATCH", patch));
export const deleteSavedView = (storeId: string, id: string) => api<{ deleted: boolean }>(`${base(storeId)}/${encodeURIComponent(id)}`, json("DELETE"));

type ErrorLike = { status?: number; code?: string; message?: string };
const err = (e: unknown): ErrorLike => (e && typeof e === "object" ? (e as ErrorLike) : {});
export const isNameTaken = (e: unknown) => err(e).code === "SAVED_VIEW_NAME_TAKEN";
export const isLimit = (e: unknown) => err(e).code === "SAVED_VIEW_LIMIT";
export const isForbidden = (e: unknown) => err(e).code === "SAVED_VIEW_FORBIDDEN" || err(e).status === 403;
export const isGone = (e: unknown) => err(e).status === 404;
