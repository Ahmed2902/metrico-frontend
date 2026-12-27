import { api } from "@/shared/lib/api";

/* Bosta connection (courier). The backend never returns the API key or the webhook secret from /status.
   /connect and /webhook/rotate return the webhook header value exactly once: callers show it and do not keep it. */

export type BostaStatusValue = "NOT_CONNECTED" | "ACTIVE" | "REAUTH_REQUIRED" | "DISCONNECTED";
export type BostaWebhook = { url: string; headerName: string };
export type BostaWebhookSecret = BostaWebhook & { headerValue: string };

/* Past shipments (backend AHM-207): POST /history-import { months? 1..36 } reads a few pages and returns { historyImport }; GET /status carries the same
   progress. Bosta's list route is unconfirmed until a real key is used (AHM-204), so UNSUPPORTED is a real outcome and is never shown as complete. */
export type HistoryImportStatus = "RUNNING" | "PAUSED" | "COMPLETED" | "UNSUPPORTED" | "FAILED" | "STOPPED";
export type BostaHistoryImport = {
  kind: "HISTORY" | "GAP"; status: HistoryImportStatus; from: string; to: string; imported: number; skipped: number; pages: number;
  startedAt: string; completedAt: string | null; pausedUntil: string | null; pauseReason: "BUDGET" | "PROVIDER" | null;
};

export type BostaStatus = {
  connected: boolean;
  status: BostaStatusValue;
  verification: "VERIFIED" | "UNVERIFIED";
  verifiedAt: string | null;
  connectedAt: string | null;
  lastSyncedAt: string | null;
  webhook: BostaWebhook | null;
  /** Null until an import has started. Absent on a server that does not have it yet. */
  historyImport?: BostaHistoryImport | null;
  /** What the merchant said about Bosta's fees, and how many finished parcels have one. Absent on an older server. */
  fees?: BostaFees;
};
export type BostaFeeSettings = { vat: "NONE" | "INSIDE" | "ON_TOP" | null; vatPercent: number | null; codFeeIncluded: boolean | null; currencyCode: string | null };
export type BostaFees = BostaFeeSettings & { /** The currency in use. Null: it has to be said. */ currency: string | null; currencies: string[]; finishedParcels: number; withFee: number; withoutFee: number };

export type BostaConnectResult = { connected: boolean; status: BostaStatusValue; verification: "VERIFIED" | "UNVERIFIED"; webhook: BostaWebhookSecret };
export type BostaSyncResult = { checked: number; updated: number; unchanged: number; failed: number; stopped?: boolean };

const base = (storeId: string) => `/v1/stores/${storeId}/integrations/bosta`;

export function getBostaStatus(storeId: string, demo = false) {
  return api<BostaStatus>(`${base(storeId)}/status`, {}, demo ? { serverDemo: true } : {});
}

export function saveBostaFees(storeId: string, body: BostaFeeSettings) {
  return api<BostaStatus>(`${base(storeId)}/fees`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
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

export function startBostaHistoryImport(storeId: string, months?: number) {
  return api<{ historyImport: BostaHistoryImport }>(`${base(storeId)}/history-import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(months === undefined ? {} : { months }),
  });
}
