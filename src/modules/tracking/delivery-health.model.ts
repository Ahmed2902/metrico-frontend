import type { DeliveryAlert, DeliveryCell, IdentifierKind, ProviderState, PurchaseGap } from "./delivery-health.api";

/* Words and formatting for event delivery health. Pure functions. Delivery is not attribution. */

export const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const percent = (fraction: number) => `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
/** A rate that may be missing: null is Unknown (nothing finished or no orders), never 0. */
export const rateText = (r: number | null) => (r === null ? "Unknown" : percent(r));

/** Platform setup state. Shadow, paused and not set up are "not live", not alarms. */
export const STATE_LABEL: Record<ProviderState, { text: string; tone: "success" | "neutral" | "info"; alarm: false; explain: string }> = {
  LIVE: { text: "Live", tone: "success", alarm: false, explain: "Purchases are being sent to this platform." },
  SHADOW: { text: "Testing: recorded, not sent", tone: "info", alarm: false, explain: "Metrico records what it would send but does not send it yet." },
  PAUSED: { text: "Paused", tone: "neutral", alarm: false, explain: "Sending is paused on purpose." },
  NO_DESTINATION: { text: "Not set up", tone: "neutral", alarm: false, explain: "No destination is configured for this platform, so nothing is sent." },
};
export const isLive = (state: ProviderState) => state === "LIVE";

export const ALERT_TEXT: Record<DeliveryAlert, { title: string; detail: string }> = {
  NO_PURCHASES_RECEIVED: { title: "No purchases have reached this platform", detail: "There are Shopify orders in this period but none were accepted." },
  DELIVERY_FAILURE_RATE: { title: "Many purchase deliveries are failing", detail: "Look at the failure reasons below." },
  CREDENTIAL_RECONNECT_REQUIRED: { title: "Reconnect this platform", detail: "Its access expired, so purchases cannot be delivered until you reconnect." },
  PURCHASES_OVERDUE: { title: "Some purchases are overdue", detail: "They have been waiting for more than a day." },
};

export const IDENTIFIER_LABEL: Record<IdentifierKind, string> = { clickId: "Click id", browserId: "Browser id", email: "Email", phone: "Phone", externalId: "External id", userAgent: "Browser details", ip: "IP address" };
export const humanize = (code: string) => code.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const EVENT_LABEL: Record<string, string> = { PURCHASE: "Purchase", PAGE_VIEW: "Page view", PRODUCT_VIEW: "Product view", ADD_TO_CART: "Added to cart", BEGIN_CHECKOUT: "Checkout started" };
export const eventLabel = (name: string) => EVENT_LABEL[name] ?? humanize(name);

/** Reasons as a short list, biggest first: "Consent not given: 12 · Other: 2". */
export function reasonList(by: Record<string, number>): string {
  return Object.entries(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, v]) => `${humanize(k)}: ${count(v)}`).join(" · ");
}

/** The same reasons as chips, biggest first. */
export function reasonChips(by: Record<string, number>): { label: string; value: string }[] {
  return Object.entries(by).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, v]) => ({ label: humanize(k), value: count(v) }));
}

/** The gap buckets as chart segments. They add up to the Shopify orders. */
export function gapSegments(g: PurchaseGap) {
  return [
    { key: "accepted", label: "Accepted by the platform", value: g.accepted, color: "var(--mx-chart-3)" },
    { key: "waiting", label: "Waiting to be sent", value: g.waiting, color: "var(--mx-chart-1)" },
    { key: "excluded", label: "Not sent on purpose (consent and similar)", value: g.excluded, color: "var(--mx-border-strong)" },
    { key: "failed", label: "Failed", value: g.failed, color: "var(--mx-danger)" },
    { key: "notQueued", label: "Never queued", value: g.notQueued, color: "var(--mx-chart-2)" },
  ];
}
export const toInvestigate = (g: PurchaseGap) => g.failed + g.notQueued;

/** Change in accepted purchases against the previous period, or null when there is nothing to compare. */
export function acceptedChange(now: DeliveryCell, before: DeliveryCell | undefined): { text: string; direction: "up" | "down" | "flat" } | null {
  if (!before || before.accepted === 0) return null;
  const pct = ((now.accepted - before.accepted) / before.accepted) * 100;
  if (Math.abs(pct) < 0.05) return { text: "no change vs previous period", direction: "flat" };
  return { text: `${Math.abs(pct).toLocaleString("en-US", { maximumFractionDigits: 1 })}% vs previous period (${count(before.accepted)})`, direction: pct > 0 ? "up" : "down" };
}
