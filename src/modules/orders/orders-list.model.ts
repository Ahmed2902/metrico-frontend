import { guardMoney } from "@/shared/lib/money-access";
import { storeDayBound } from "@/shared/lib/store-time";
import type { OrderListFilters, OrderListItem } from "./orders-list.api";

/* Filters and words for the real orders list. Pure functions. */

export type Period = "page" | "7" | "14" | "30" | "90" | "all";
export const PERIODS: { value: Period; label: string }[] = [{ value: "page", label: "Dates above" }, { value: "7", label: "Last 7 days" }, { value: "14", label: "Last 14 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }, { value: "all", label: "All time" }];
export const PAYMENT_STATUSES = ["PAID", "PENDING", "AUTHORIZED", "PARTIALLY_PAID", "PARTIALLY_REFUNDED", "REFUNDED", "VOIDED", "EXPIRED"];
export const FULFILMENT_STATUSES = ["FULFILLED", "PARTIALLY_FULFILLED", "UNFULFILLED", "ON_HOLD", "SCHEDULED"];
export const statusLabel = (s: string | null) => (s ? s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Unknown");

export type OrderFilterState = { q: string; payment: string; fulfilment: string; channel: string; kind: "" | "real" | "test"; period: Period };

/** The query the list and the export both send: one source, so the file always matches the table. `today` is the store's calendar day. */
export function ordersQuery(f: OrderFilterState, today: string, timeZone: string, page?: { from: string; to: string }): OrderListFilters {
  const out: OrderListFilters = {};
  if (f.q.trim()) out.q = f.q.trim();
  if (f.payment) out.financialStatus = f.payment;
  if (f.fulfilment) out.fulfillmentStatus = f.fulfilment;
  if (f.channel.trim()) out.sourceName = f.channel.trim();
  if (f.kind) out.isTest = f.kind === "test";
  if (f.period === "page") {
    // The dates in the page header.
    if (page) { out.from = storeDayBound(page.from, "start", timeZone); out.to = storeDayBound(page.to, "end", timeZone); }
  } else if (f.period !== "all") {
    const days = Number(f.period);
    const start = new Date(`${today}T12:00:00Z`); start.setUTCDate(start.getUTCDate() - (days - 1));
    out.from = storeDayBound(start.toISOString().slice(0, 10), "start", timeZone);
    out.to = storeDayBound(today, "end", timeZone);
  }
  return out;
}

export const money = guardMoney((v: string | null, currency: string) => {
  if (v === null || v === "") return "Unknown";
  const n = Number(v);
  if (!Number.isFinite(n)) return "Unknown";
  return `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) < 100 && n % 1 !== 0 ? 2 : 0, maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
});
/** What happened to the items: "3 items", or "2 of 3 after a refund". */
export function itemsText(o: Pick<OrderListItem, "orderedQuantity" | "currentQuantity">): string {
  const n = (x: number) => `${x} ${x === 1 ? "item" : "items"}`;
  return o.currentQuantity === o.orderedQuantity ? n(o.orderedQuantity) : `${o.currentQuantity} of ${o.orderedQuantity} items`;
}
export const hasRefund = (o: Pick<OrderListItem, "refundCount">) => o.refundCount > 0;
