import type { HealthCode, HealthItem } from "./courier-health.api";

/* Words for the courier data-quality checks. Pure functions. */

export const CODE_TITLE: Record<HealthCode, string> = {
  FULFILLED_ORDER_NO_SHIPMENT: "Fulfilled orders with no courier shipment",
  SHIPMENT_NO_ORDER: "Courier shipments with no order",
  SHIPMENT_STUCK: "Shipments stuck in one status",
  SHIPMENT_FEE_MISSING: "Shipments with no fee from the courier",
  COD_AMOUNT_MISMATCH: "Cash on delivery amount differs from the order",
};
export const itemTitle = (i: Pick<HealthItem, "code" | "title">) => i.title ?? CODE_TITLE[i.code];
export const itemMessage = (i: Pick<HealthItem, "message" | "summary">) => i.message ?? i.summary ?? "";

/** "12 found, first 10 shown" when the list is cut, otherwise just the count. */
export function countText(i: Pick<HealthItem, "count" | "links" | "truncated">): string {
  const n = i.count.toLocaleString("en-US");
  return i.truncated || i.links.length < i.count ? `${n} found, ${i.links.length} shown` : `${n} found`;
}
export const isOrderLink = (l: { type: string }) => l.type === "ORDER";
export const TONE = { WARNING: "warning", INFO: "info" } as const;
