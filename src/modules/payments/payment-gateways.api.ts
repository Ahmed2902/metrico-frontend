import { api } from "@/shared/lib/api";
import { ApiRequestError } from "@/shared/lib/api-core";

/* Payment gateways (Paymob, Kashier). Behind the backend flag `payment-gateways`: with it off every call answers 404 NOT_ENABLED and the card is not shown.
   The secret travels only in the POST body. Nothing here ever returns it. The webhook URL comes back once, from /connect. */

export type GatewayProvider = "PAYMOB" | "KASHIER";
export type GatewayRow = {
  provider: GatewayProvider;
  /** What the gateway calls this secret, from the API: Paymob "HMAC secret", Kashier "Payment API Key". */
  secretLabel: string;
  status: "ACTIVE" | "DISCONNECTED" | "NOT_CONNECTED" | "REAUTH_REQUIRED" | string;
  connectedAt: string | null;
};
export type GatewayList = { gateways: GatewayRow[]; verification: { state: "UNVERIFIED" | "VERIFIED" | string; label: string } };
export type GatewayConnectResult = { provider: GatewayProvider; status: string; webhookUrl: string };

const base = (storeId: string) => `/v1/stores/${storeId}/integrations/payment-gateways`;
const path = (provider: GatewayProvider) => provider.toLowerCase();

/** The list, or null when the feature is not turned on (404). Any other failure is thrown. */
export async function getPaymentGateways(storeId: string): Promise<GatewayList | null> {
  try {
    return await api<GatewayList>(base(storeId));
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
