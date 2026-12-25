import type { OrderDetail } from "./order-detail.api";
import { label, lineNet, num } from "./order-detail.model";

/* What an order came to, from the parts the panel already has. Pure functions. Contribution needs every part: a part that could not be read is
   named and the contribution is Unknown, never a total with a part counted as 0. */

export type Part = { key: string; label: string; kind: "plus" | "minus"; amount: number | null; why?: string };
export type Contribution = { parts: Part[]; contribution: number | null; missing: string[]; currency: string };

const sum = (values: (number | null)[]): number | null => (values.some((v) => v === null) ? null : Math.round(values.reduce<number>((n, v) => n + (v ?? 0), 0) * 100) / 100);

export function contributionOf(d: OrderDetail): Contribution {
  const o = d.order;
  const items = sum(o.lineItems.map(lineNet));
  const refunds = o.refunds === null ? null : sum(o.refunds.flatMap((r) => r.lineItems.map((l) => num(l.subtotal))));
  const shippingCharged = num(o.currentShippingAmount);
  const costs = d.costs.state === "AVAILABLE" ? d.costs.data : null;
  const cogs = costs ? (costs.totals.cogs.status === "KNOWN" ? costs.totals.cogs.total : null) : null;
  const other = costs ? sum(Object.values(costs.totals.otherByCategory)) : null;
  const shippingCost = d.shipping.state === "AVAILABLE" ? d.shipping.data.cost : null;
  const fees = d.paymentFees.state === "AVAILABLE" ? d.paymentFees.data.total : null;
  const why = (s: { state: string; reason?: string }, fallback: string) => (s.state === "UNAVAILABLE" ? (s.reason ?? fallback) : fallback);
  const parts: Part[] = [
    { key: "items", label: "Items after discounts", kind: "plus", amount: items, why: "What a line sold for after discounts could not be read" },
    { key: "refunds", label: "Refunds", kind: "minus", amount: refunds, why: "Shopify gave no amount for a refund line" },
    { key: "shipping-charged", label: "Shipping paid by the customer", kind: "plus", amount: shippingCharged, why: "Shopify gave no shipping amount" },
    { key: "cogs", label: "Cost of goods", kind: "minus", amount: cogs, why: costs ? "Some units have no cost" : why(d.costs, "Costs could not be read") },
    { key: "shipping-cost", label: "Shipping cost", kind: "minus", amount: shippingCost, why: d.shipping.state === "AVAILABLE" ? (d.shipping.data.reason ? label(d.shipping.data.reason) : "Not known yet") : why(d.shipping, "Shipping cost could not be read") },
    { key: "fees", label: "Payment fees", kind: "minus", amount: fees, why: d.paymentFees.state === "AVAILABLE" ? "Some fees are Unknown" : why(d.paymentFees, "Fees could not be read") },
    { key: "other", label: "Other costs", kind: "minus", amount: other, why: why(d.costs, "Costs could not be read") },
  ];
  const missing = parts.filter((p) => p.amount === null).map((p) => p.label);
  const contribution = missing.length ? null : Math.round(parts.reduce((n, p) => n + (p.kind === "plus" ? 1 : -1) * (p.amount ?? 0), 0) * 100) / 100;
  return { parts, contribution, missing, currency: o.currencyCode };
}

export type TimelineEvent = { at: string; label: string; source: "Shopify" | "Courier"; detail?: string };
/** What happened to the order, oldest first, from Shopify and from the courier. A step with no date is left out, not placed. */
export function timelineOf(d: OrderDetail): TimelineEvent[] {
  const o = d.order;
  const out: TimelineEvent[] = [{ at: o.shopifyCreatedAt, label: "Order placed", source: "Shopify" }];
  if (o.processedAt && o.processedAt !== o.shopifyCreatedAt) out.push({ at: o.processedAt, label: "Payment processed", source: "Shopify" });
  for (const r of o.refunds ?? []) { const at = r.processedAt ?? r.shopifyCreatedAt; if (at) out.push({ at, label: "Refund", source: "Shopify", detail: `${r.lineItems.reduce((n, l) => n + l.quantity, 0)} units` }); }
  if (o.cancelledAt) out.push({ at: o.cancelledAt, label: "Order cancelled", source: "Shopify", detail: o.cancelReason ? label(o.cancelReason) : undefined });
  if (d.courier.state === "AVAILABLE") {
    for (const s of d.courier.data.shipments) if (s.statusOccurredAt) out.push({ at: s.statusOccurredAt, label: label(s.status), source: "Courier", detail: s.trackingNumber ?? s.merchantReference ?? undefined });
  }
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** The order in the Shopify admin, from the store's myshopify domain and the order's Shopify id (a gid or a number). Null when either is missing. */
export function shopifyOrderUrl(myshopifyDomain: string | null | undefined, shopifyOrderId: string | null | undefined): string | null {
  const handle = (myshopifyDomain ?? "").replace(/\.myshopify\.com$/i, "").trim();
  const id = /(\d+)$/.exec(shopifyOrderId ?? "")?.[1];
  return handle && id && /^[a-z0-9][a-z0-9-]*$/i.test(handle) ? `https://admin.shopify.com/store/${handle}/orders/${id}` : null;
}
