import { api } from "@/shared/lib/api";

/* Do a campaign's customers come back (backend AHM-261/264): GET /v1/stores/:storeId/customers/campaigns. Needs the money capability (a viewer gets 403).
   Aggregates only. A customer belongs to the paid campaign Metrico's own attribution credited their verified first order to. NOT_CAPTURED means customer sync is off. */

export type ValueState = "KNOWN" | "PARTIAL" | "UNKNOWN";
export type RetentionPoint = { days: 30 | 60 | 90 | number; /** Customers whose first order is old enough to have lived through this horizon. */ customers: number; repeatRate: number | null; firstOrderContributionPerCustomer: number | null; repeatContributionPerCustomer: number | null; contributionState: ValueState };
export type CampaignRetention = { /** PROVIDER:platformCampaignId */ campaign: string; customers: number; newCustomersLast30Days: number; newCustomersLast7Days: number; points: RetentionPoint[] };
export type CampaignRetentionRead = { state: "NOT_CAPTURED" | "CAPTURED"; store?: { customers: number; points: RetentionPoint[] }; campaigns: CampaignRetention[] };

export const getCampaignRetention = (storeId: string) => api<CampaignRetentionRead>(`/v1/stores/${storeId}/customers/campaigns`);
