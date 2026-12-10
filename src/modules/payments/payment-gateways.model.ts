import type { GatewayProvider, GatewayRow } from "./payment-gateways.api";

/* Words and rules for the payment gateway cards. Pure functions. */

export const GATEWAY_NAME: Record<GatewayProvider, string> = { PAYMOB: "Paymob", KASHIER: "Kashier" };
export const MIN_SECRET_LENGTH = 8;

export type GatewayBadge = { label: string; tone: "success" | "warning" | "neutral" };

/** What the badge says about a gateway. A status this app does not know reads as Not connected, never as connected. */
export function gatewayBadge(status: string): GatewayBadge {
  if (status === "ACTIVE") return { label: "Connected", tone: "success" };
  if (status === "REAUTH_REQUIRED") return { label: "Reconnect needed", tone: "warning" };
  if (status === "DISCONNECTED") return { label: "Disconnected", tone: "neutral" };
  return { label: "Not connected", tone: "neutral" };
}

export const isConnected = (g: Pick<GatewayRow, "status">) => g.status === "ACTIVE";

/** A secret can be sent once it is long enough. The server has the final say. */
export const secretReady = (value: string) => value.trim().length >= MIN_SECRET_LENGTH;

/** Where the webhook goes, said without claiming to know the gateway's screens. */
export const webhookInstruction = (name: string) => `Metrico cannot add this to ${name} for you. Open your ${name} dashboard and paste this address as the webhook (callback) URL for your account. It is shown only now: copy it before you continue.`;
