import { api } from "@/shared/lib/api";

/* Urgent alerts (backend AHM-299): a short list of problems checked every hour and sent by email. The main switch is the store's business-alerts flag; these are the parts of it. */
export type UrgentAlertSettings = { adsNoOrders: boolean; adFunds: boolean; refusals: boolean; guardrails: boolean; quietFromHour: number; quietToHour: number };
export type UrgentAlert = { id: string; type: "SPEND_NO_ORDERS" | "AD_FUNDS" | "REFUSALS" | "GUARDRAIL"; headline: string; detail: string | null; screen: string | null; status: "PENDING" | "SENDING" | "SENT" | "EXPIRED"; createdAt: string; sentAt: string | null };
export type UrgentAlerts = { enabled: boolean; settings: UrgentAlertSettings; recent: UrgentAlert[]; /** This role sees only the alerts without money in them. */ recentRestricted: boolean };

export const getUrgentAlerts = (storeId: string) => api<UrgentAlerts>(`/v1/stores/${storeId}/urgent-alerts`);
export const saveUrgentAlerts = (storeId: string, change: Partial<UrgentAlertSettings>) =>
  api<unknown>(`/v1/stores/${storeId}/urgent-alerts/settings`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) }, { invalidateResourceCache: true });
