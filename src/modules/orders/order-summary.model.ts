import { amount, decimalsOf, ORDER_AMOUNT_LABEL } from "@/modules/profit-and-loss/profit-and-loss.model";
import type { OrderDetail, OrderProfit } from "./order-detail.api";
import { label } from "./order-detail.model";

/* What an order came to, and what happened to it. Pure functions. Every amount is the server's: nothing is added up here. */

/** The steps of the profit statement in its own order, with the way each one counts. "total" is a sum the server made. */
const STEPS = [["grossSales", "plus"], ["discounts", "minus"], ["refunds", "minus"], ["taxInPrices", "minus"], ["netSales", "total"], ["productCosts", "minus"], ["shippingCharged", "plus"], ["shippingCost", "minus"], ["paymentFees", "minus"], ["otherOrderCosts", "minus"], ["profit", "total"]] as const;
export type ProfitStep = { key: (typeof STEPS)[number][0]; kind: "plus" | "minus" | "total"; label: string; amount: number | null };
/** Only the steps the server sent: VAT is one of them only for a store that counts sales without it. */
export const profitSteps = (p: OrderProfit): ProfitStep[] =>
  STEPS.flatMap(([key, kind]) => { const value = p.row.amounts[key]; return value === undefined ? [] : [{ key, kind, label: key === "profit" ? profitLabel(p) : ORDER_AMOUNT_LABEL[key], amount: value }]; });
export const profitLabel = (p: OrderProfit) => (p.row.delivery === "PENDING" ? "Profit if it arrives" : ORDER_AMOUNT_LABEL.profit);
/** All amounts of the order with the same decimals, so the steps visibly add up. */
export const profitText = (p: OrderProfit) => { const decimals = decimalsOf([...Object.values(p.row.amounts), p.returnLoss]); return (n: number) => `${n < 0 ? "−" : ""}${p.currency} ${amount(Math.abs(n), decimals)}`; };
/** What the delivery means for these amounts. `day` is the day the order counts on, as text. */
export function deliveryNote(p: OrderProfit, day: string): string {
  switch (p.row.delivery) {
    case "PENDING": return "The courier still has this order, so it counts in no month yet. These amounts are what it brings if it arrives.";
    case "NOT_DELIVERED": return `This order was not delivered, so there is no sale. Only what it cost counts, on ${day}.`;
    case "DELIVERED": return `The courier delivered this order. It counts on ${day}.`;
    default: return `No courier confirmed this delivery, so the sale is assumed. It counts on ${day}.`;
  }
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
