import { api } from "@/shared/lib/api";

/* Open cash on delivery orders whose buyer refused parcels from this store before (backend AHM-302): GET /v1/stores/:storeId/orders/refusal-risk. Advice only, and no buyer details are sent.
   NEEDS_COURIER and UNKNOWN are not "all clear": they come with a note that says why nothing can be said. */
export type RefusalRiskOrder = { orderId: string; name: string; createdAt: string; refusedOrders: number; finishedOrders: number; label: string };
export type RefusalRisk = { state: "AVAILABLE" | "NEEDS_COURIER" | "UNKNOWN"; note: string; historyDays: number; openCodOrders: number | null; buyerUnknown: number | null; truncated: boolean; orders: RefusalRiskOrder[] };
export const getRefusalRisk = (storeId: string) => api<RefusalRisk>(`/v1/stores/${storeId}/orders/refusal-risk`);
