import { api } from "@/shared/lib/api";
import { ApiRequestError } from "@/shared/lib/api-core";

/* Payment gateways (Paymob, Kashier), available to every store. A card is hidden only when the list answers 404.
   The secret travels only in the POST body. Nothing here ever returns it. The webhook URL comes back once, from /connect. */

export type GatewayProvider = "PAYMOB" | "KASHIER";
export type GatewayRow = {
  provider: GatewayProvider;
  /** What the gateway calls this secret, from the API: Paymob "HMAC secret", Kashier "Payment API Key". */
  secretLabel: string;
  status: "ACTIVE" | "DISCONNECTED" | "NOT_CONNECTED" | "REAUTH_REQUIRED" | string;
  connectedAt: string | null;
  /** The fees the gateway reported. Absent on an older server. */
  fees?: { apiKey: "NOT_NEEDED" | "MISSING" | "SAVED" | "REJECTED" | string; payments: number; withFee: number; withVat: number; paidOut: number };
};
export type GatewayList = { gateways: GatewayRow[]; verification: { state: "UNVERIFIED" | "VERIFIED" | string; label: string } };
export type GatewayConnectResult = { provider: GatewayProvider; status: string; webhookUrl: string };

const base = (storeId: string) => `/v1/stores/${storeId}/integrations/payment-gateways`;
const path = (provider: GatewayProvider) => provider.toLowerCase();

/** The list, or null on a 404 (the card is then not drawn). Any other failure is thrown. */
export async function getPaymentGateways(storeId: string, demo = false): Promise<GatewayList | null> {
  try {
    return await api<GatewayList>(base(storeId), {}, demo ? { serverDemo: true } : {});
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

export function connectPaymentGateway(storeId: string, provider: GatewayProvider, secret: string) {
  return api<GatewayConnectResult>(`${base(storeId)}/${path(provider)}/connect`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret }) });
}

export function disconnectPaymentGateway(storeId: string, provider: GatewayProvider) {
  return api<unknown>(`${base(storeId)}/${path(provider)}/disconnect`, { method: "POST" });
}

/** Paymob's API key, sent once in the body. Null takes it out. It is never sent back. */
export function setPaymobApiKey(storeId: string, apiKey: string | null) {
  return api<{ provider: GatewayProvider; apiKey: string }>(`${base(storeId)}/paymob/api-key`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ apiKey }) });
}
