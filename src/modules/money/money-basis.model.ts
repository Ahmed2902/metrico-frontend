import type { RevenueBasisKey } from "@/modules/business-performance/money-statement.api";

/* Words and rules for the "Count revenue when" control on Money. Pure functions. The server works every figure out; this decides only what to ask for and what to say. */

export type BasisChoice = RevenueBasisKey;
export const BASIS_ORDER: RevenueBasisKey[] = ["ORDER_PLACED", "DELIVERED", "CASH_PAID_OUT"];
export const BASIS_LABEL: Record<RevenueBasisKey, string> = { ORDER_PLACED: "Ordered", DELIVERED: "Delivered", CASH_PAID_OUT: "Paid out" };

/** A choice that can be asked for. Anything else falls back to Ordered. */
export const askable = (value: unknown): value is BasisChoice => value === "ORDER_PLACED" || value === "DELIVERED" || value === "CASH_PAID_OUT";

/** What to say under the control when Paid out is counted: the server's own words, or a plain line that never reads as a confirmed transfer. */
export const paidOutAssumption = (info: { assumption?: { text: string } | null }): string => info.assumption?.text?.trim() || "Assumed: every delivered order's money is counted as paid out a few days after delivery. This is not a confirmed bank transfer.";

export const storageKey = (storeId: string, source: string) => `metrico:money-basis:${storeId}:${source}`;

/** What a person chose before for this store, or the default. A stored value that is not a way revenue can be counted is ignored. */
export function chosenBasis(stored: string | null, fallback: BasisChoice): BasisChoice {
  return askable(stored) ? stored : fallback;
}

export const deliveredByLabel = (by: "COURIER_CONFIRMED" | "MIXED" | "ASSUMED" | null): { label: string; tone: "success" | "warning" | "info" } | null =>
  by === "COURIER_CONFIRMED" ? { label: "Courier-confirmed", tone: "success" } : by === "MIXED" ? { label: "Partly courier-confirmed", tone: "warning" } : by === "ASSUMED" ? { label: "Assumed", tone: "info" } : null;

export type PendingLine = { text: string; unknownNote: string | null } | { text: string; unknownNote: null };

/** The Pending delivery line: how many orders wait for delivery and what is known of their revenue. An order whose revenue is not known is said so, never counted as 0. */
export function pendingLine(p: { orders: number; netRevenue: number; unknownOrders: number } | null, fmt: (n: number) => string): PendingLine | null {
  if (!p) return null;
  if (p.orders === 0) return { text: "No orders are waiting for delivery.", unknownNote: null };
  const known = p.unknownOrders > 0 ? `at least ${fmt(p.netRevenue)}` : fmt(p.netRevenue);
  return {
    text: `${p.orders.toLocaleString("en-US")} ${p.orders === 1 ? "order is" : "orders are"} waiting for delivery, ${known} in net revenue. They are not counted until they arrive.`,
    unknownNote: p.unknownOrders > 0 ? `${p.unknownOrders.toLocaleString("en-US")} of them ${p.unknownOrders === 1 ? "has" : "have"} no known revenue yet, so that amount is Unknown.` : null,
  } as PendingLine;
}
