import { guardMoney } from "@/shared/lib/money-access";
import type { CostLine, OrderCosts, OrderLine, OrderOutcome, OrderRefund } from "./order-detail.api";

/* Words and arithmetic for the order panel. Pure functions. A missing number is Unknown, never 0. */

/** The Shopify order sends money as decimal strings. */
export const num = (v: string | number | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};
export const money = guardMoney((v: string | number | null | undefined, currency: string): string => {
  const n = num(v);
  if (n === null) return "Unknown";
  return `${n < 0 ? "−" : ""}${currency} ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Math.abs(n) < 100 && n % 1 !== 0 ? 2 : 0, maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
});
export const qty = (n: number | null | undefined) => (n === null || n === undefined ? "Unknown" : n.toLocaleString("en-US"));
export const label = (code: string | null | undefined) => (code ? code.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Unknown");

/** The cost row for an order line, matched on the line id. */
export const costFor = (costs: OrderCosts | null, line: Pick<OrderLine, "id">): CostLine | null => costs?.lines.find((c) => c.lineId === line.id) ?? null;

/** What the line sold for after every discount. Null when the server could not read it: Shopify's own line total is only used on a server that does not send ours. */
export const lineNet = (line: Pick<OrderLine, "discountedTotal" | "netTotal">): number | null => num(line.netTotal === undefined ? line.discountedTotal : line.netTotal);
/** Every discount on the line, so that price, discount and lineNet add up. */
export const lineDiscount = (line: Pick<OrderLine, "totalDiscount" | "netDiscount">): number | null => num(line.netDiscount === undefined ? line.totalDiscount : line.netDiscount);
/** Line margin: what the line sold for after discounts, minus its COGS. Unknown unless both are known. */
export function lineMargin(line: Pick<OrderLine, "discountedTotal" | "netTotal">, cost: CostLine | null): { amount: number | null; reason: string | null } {
  const revenue = lineNet(line);
  if (!cost) return { amount: null, reason: "No cost was returned for this line." };
  if (cost.cogs.status !== "KNOWN" || cost.cogs.total === null) return { amount: null, reason: costReason(cost.cogs.reason) };
  if (revenue === null) return { amount: null, reason: "What this line sold for after discounts could not be read." };
  return { amount: Math.round((revenue - cost.cogs.total) * 100) / 100, reason: null };
}
const COST_REASON: Record<string, string> = { NO_COST: "No cost is set for this variant in Shopify or Metrico.", CURRENCY_MISMATCH: "The cost is in another currency than the order.", NO_REVENUE: "The cost depends on revenue Shopify did not give.", NO_VARIANT: "The line is not linked to a product variant." };
export const costReason = (r: string | null | undefined) => (r ? (COST_REASON[r] ?? label(r)) : "The cost is not known.");

/** "12 of 14 units have a cost" for the order's COGS coverage. */
export const coverageText = (c: OrderCosts["totals"]["cogs"]) => `${c.coverage.known} of ${c.coverage.total} units have a cost`;

export const OUTCOME_LABEL: Record<OrderOutcome, { text: string; tone: "success" | "warning" | "danger" | "neutral" | "info" }> = {
  DELIVERED: { text: "Delivered", tone: "success" }, PARTIALLY_DELIVERED: { text: "Partly delivered", tone: "warning" }, IN_PROGRESS: { text: "On its way", tone: "info" },
  RETURNED: { text: "Returned to you", tone: "warning" }, FAILED: { text: "Delivery failed", tone: "danger" }, CANCELLED: { text: "Cancelled", tone: "neutral" }, UNKNOWN: { text: "Outcome not known yet", tone: "neutral" }, NO_SHIPMENT: { text: "No shipment linked", tone: "neutral" },
};
export const FEE_SOURCE: Record<string, { text: string; tone: "success" | "info" | "warning" | "neutral" }> = { ACTUAL: { text: "Actual", tone: "success" }, ESTIMATED: { text: "Estimated", tone: "warning" }, COURIER: { text: "Courier", tone: "info" }, UNKNOWN: { text: "Unknown", tone: "neutral" } };

/* A fee Paymob or Kashier reported on a paid transaction. It is its own source: never Estimated, never 0. */
export const feeSourceText = (source: string, gatewayName: string) => (source === "GATEWAY" ? `Reported by ${gatewayName}` : (FEE_SOURCE[source]?.text ?? source));
export const feeSourceTone = (source: string) => (source === "GATEWAY" ? "info" as const : (FEE_SOURCE[source]?.tone ?? "neutral" as const));
export const FEE_REASON: Record<string, string> = { NO_RULE: "No fee rule is set for this gateway.", NO_AMOUNT: "The gateway amount is not known.", CURRENCY_MISMATCH: "The fee rule is in another currency.", NO_GATEWAY_DATA: "Shopify gave no payment gateway for this order." };
export const feeReason = (r: string | null) => (r ? (FEE_REASON[r] ?? label(r)) : null);

/** The sum of units refunded across refunds. */
export const refundedUnits = (refunds: OrderRefund[]) => refunds.reduce((t, r) => t + r.lineItems.reduce((u, l) => u + l.quantity, 0), 0);

/** Discount codes arrive as a list of strings or objects: show the readable part. */
export function discountCodeList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? String((x as { code?: unknown; title?: unknown }).code ?? (x as { title?: unknown }).title ?? "") : "")).filter(Boolean);
}
/** One discount allocation as text ("SPRING10: EGP 20"), whatever shape it arrives in. */
export function allocationText(v: unknown, currency: string): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((a) => {
    if (!a || typeof a !== "object") return "";
    // Shopify's own shape keeps the code and the shop amount one level deeper.
    const x = a as { discountApplication?: { code?: unknown; title?: unknown } | null; allocatedAmountSet?: { shopMoney?: { amount?: unknown } } | null };
    const o = { code: x.discountApplication?.code, title: x.discountApplication?.title, allocatedAmount: x.allocatedAmountSet?.shopMoney, ...(a as { code?: unknown; title?: unknown; allocatedAmount?: unknown; amount?: unknown }) };
    const name = o.code ?? o.title;
    const amt = typeof o.allocatedAmount === "object" && o.allocatedAmount ? (o.allocatedAmount as { amount?: unknown }).amount : (o.allocatedAmount ?? o.amount);
    const value = amt !== undefined && amt !== null ? money(amt as string | number, currency) : "";
    // Shopify gives no name for a discount on real orders: the amount alone is enough.
    return name ? `${String(name)}${value ? `: ${value}` : ""}` : value;
  }).filter(Boolean);
}

/** Flag messages come from the server with "unit(s)": say "1 unit" or "3 units". */
export const flagText = (m: string) => m.replace(/(\d[\d,]*) unit\(s\)/g, (_, n: string) => `${n} ${n === "1" ? "unit" : "units"}`);
/** A sales channel arrives as a code ("web", "pos"): show it in sentence case. */
export const channelText = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
