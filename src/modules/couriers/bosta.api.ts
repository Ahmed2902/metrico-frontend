import { api } from "@/shared/lib/api";

/* Bosta connection (courier). The backend never returns the API key or the webhook secret from /status.
   /connect and /webhook/rotate return the webhook header value exactly once: callers show it and do not keep it. */

export type BostaStatusValue = "NOT_CONNECTED" | "ACTIVE" | "REAUTH_REQUIRED" | "DISCONNECTED";
export type BostaWebhook = { url: string; headerName: string };
export type BostaWebhookSecret = BostaWebhook & { headerValue: string };

export type BostaStatus = {
  connected: boolean;
  status: BostaStatusValue;
  verification: "VERIFIED" | "UNVERIFIED";
  verifiedAt: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  webhook: BostaWebhook | null;
};

export type BostaConnectResult = { connected: boolean; status: BostaStatusValue; verification: "VERIFIED" | "UNVERIFIED"; webhook: BostaWebhookSecret };
export type BostaSyncResult = { checked: number; updated: number; unchanged: number; failed: number; stopped?: boolean };

const base = (storeId: string) => `/v1/stores/${storeId}/integrations/bosta`;

export function getBostaStatus(storeId: string) {
  return api<BostaStatus>(`${base(storeId)}/status`);
}

/** The key travels only in the request body. It is never put in a URL, storage or a log. */
export function connectBosta(storeId: string, apiKey: string) {
  return api<BostaConnectResult>(`${base(storeId)}/connect`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ apiKey }),
  });
}

export function rotateBostaWebhook(storeId: string) {
  return api<{ webhook: BostaWebhookSecret }>(`${base(storeId)}/webhook/rotate`, { method: "POST" });
}

export function syncBosta(storeId: string) {
  return api<BostaSyncResult>(`${base(storeId)}/sync`, { method: "POST" });
}

export function disconnectBosta(storeId: string) {
  return api<{ disconnected: true }>(`${base(storeId)}/disconnect`, { method: "POST" });
}
