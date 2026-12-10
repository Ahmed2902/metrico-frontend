import { guardMoney } from "@/shared/lib/money-access";
import type { GroupOutcome, MetricValue, OutcomeKey, RateValue, RefusalFees } from "./delivery.api";

/* Words and formatting for Delivery. Pure functions. A rate with no final orders is not 0%. */

export const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const percent = (fraction: number) => `${(fraction * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
export const money = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`);

/** A rate as text, with the number of orders it is out of. */
export function rateText(r: RateValue): { text: string; known: boolean; of: string | null } {
  if (r.state !== "AVAILABLE" || r.value === null) return { text: "Unknown", known: false, of: null };
  return { text: percent(r.value), known: true, of: `of ${count(r.of)} ${r.of === 1 ? "order" : "orders"} with a final outcome` };
}
/** A metric as text: the value, or why there is none. */
export function metricText(m: MetricValue, fmt: (n: number) => string): { text: string; known: boolean; note: string | null } {
  if (m.state === "AVAILABLE") return { text: fmt(m.value), known: true, note: m.sample !== undefined ? `from ${count(m.sample)} ${m.sample === 1 ? "order" : "orders"}` : null };
  return { text: "Unknown", known: false, note: m.message };
}
export const days = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${n === 1 ? "day" : "days"}`;

export const FUNNEL_LABEL: Record<OutcomeKey, string> = { NO_SHIPMENT: "No shipment yet", IN_PROGRESS: "On its way", DELIVERED: "Delivered", PARTIALLY_DELIVERED: "Partly delivered", RETURNED: "Returned to you", FAILED: "Delivery failed", CANCELLED: "Cancelled", UNKNOWN: "Outcome not known" };
export const FUNNEL_ORDER: OutcomeKey[] = ["NO_SHIPMENT", "IN_PROGRESS", "DELIVERED", "PARTIALLY_DELIVERED", "RETURNED", "FAILED", "CANCELLED", "UNKNOWN"];
export const FUNNEL_COLOR: Record<OutcomeKey, string> = { NO_SHIPMENT: "#98a2b3", IN_PROGRESS: "var(--mx-chart-1)", DELIVERED: "var(--mx-chart-3)", PARTIALLY_DELIVERED: "var(--mx-chart-2)", RETURNED: "var(--mx-warning)", FAILED: "var(--mx-danger)", CANCELLED: "#c6ccd6", UNKNOWN: "#98a2b3" };

/** A region or product row: few orders is not a signal. The region key UNKNOWN is the orders with no region. */
export const groupLabel = (g: Pick<GroupOutcome, "key" | "label">) => (g.key === "UNKNOWN" ? "Unknown region" : g.label);
export const LOW_SAMPLE_NOTE = "few orders, not a signal";

/** Orders that have not left Shopify's hands yet are not counted as failed. */
export const funnelTotal = (f: Record<OutcomeKey, number>) => FUNNEL_ORDER.reduce((t, k) => t + (f[k] ?? 0), 0);

/** What refused parcels cost in courier fees. Different currencies are listed, never added. Parcels with no fee from the courier make it "At least"; nothing known is Unknown, never 0. */
export function refusalFeeText(f: RefusalFees | null | undefined): { text: string; known: boolean } {
  if (!f) return { text: "Unknown", known: false };
  if (f.byCurrency.length === 0) return f.parcelsWithoutFee > 0 ? { text: `Unknown: ${count(f.parcelsWithoutFee)} refused ${f.parcelsWithoutFee === 1 ? "parcel has" : "parcels have"} no fee from the courier`, known: false } : { text: "No refused parcels", known: true };
  const amounts = f.byCurrency.map((x) => money(x.amount, x.currencyCode)).join(" + ");
  return { text: f.parcelsWithoutFee > 0 ? `At least ${amounts}` : amounts, known: true };
}
