import type { CostComponentKey, CostGroup, CostPerOrderResponse, CostTotals, DeliveredBasis } from "./cost-per-order.api";

/* Words for the cost per delivered order card. Pure functions. The numbers are the server's: nothing is added up or divided here, and a value that is not known is
   never turned into 0. A partial total shows the part that is known, named "known so far", with what is missing. */

export const COMPONENT_LABEL: Record<CostComponentKey, string> = { shipping: "Shipping", codFee: "COD fees", packaging: "Packaging and fulfilment", returnLoss: "Return loss" };
export const COMPONENT_ORDER: CostComponentKey[] = ["shipping", "codFee", "packaging", "returnLoss"];

export const moneyText = (amount: number, currency: string) => `${currency} ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export type Headline =
  | { kind: "known"; text: string; caption: null }
  | { kind: "partial"; text: string; caption: string }
  | { kind: "none"; text: string; caption: null };

const missingText = (missing: CostComponentKey[]) => missing.map((k) => COMPONENT_LABEL[k].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())).join(", ");

/** When several rows of a table lack the same costs, that list is said once under the table and not in every row. Null when the rows differ. */
export function sharedGap(rows: { partial: boolean; missing: string | null }[]): string | null {
  const gaps = rows.filter((r) => r.partial && r.missing).map((r) => r.missing);
  return gaps.length > 1 && new Set(gaps).size === 1 ? gaps[0]! : null;
}

/** The one figure: the value when everything is known, the known part when something is missing, and a plain sentence when nothing was delivered. */
export function headline(t: CostTotals, fmt: (n: number) => string): Headline {
  if (t.state === "NO_DELIVERED_ORDERS") return { kind: "none", text: "No delivered orders yet", caption: null };
  if (t.state === "KNOWN" && t.value !== null) return { kind: "known", text: fmt(t.value), caption: null };
  if (t.knownValue === null) return { kind: "none", text: "No delivered orders yet", caption: null };
  return { kind: "partial", text: `${fmt(t.knownValue)} known so far`, caption: t.missing.length ? `Not counted yet: ${missingText(t.missing)}.` : "Some costs are not known yet." };
}

export type ComponentRow = { /** The server's per-order amount, only to size a bar. */ value?: number | null; key: CostComponentKey; label: string; state: "KNOWN" | "PARTIAL"; perOrder: string | null; /** What is known in total. A partial cost says "At least", or "Nothing known yet" when no part of it is known: never an amount that reads like 0. */ known: string; why: string | null };

/** One row per cost. A known cost shows its per-order amount from the server; a partial one shows only the amount known so far and how many orders it is unknown for. */
export function componentRows(t: CostTotals, fmt: (n: number) => string): ComponentRow[] {
  return COMPONENT_ORDER.map((key) => {
    const c = t.components[key];
    return {
      key, label: COMPONENT_LABEL[key], state: c.state, value: c.state === "KNOWN" ? c.perDeliveredOrder : null,
      perOrder: c.state === "KNOWN" && c.perDeliveredOrder !== null ? fmt(c.perDeliveredOrder) : null,
      known: c.state === "KNOWN" ? fmt(c.knownAmount) : c.knownAmount > 0 ? `At least ${fmt(c.knownAmount)}` : "Nothing known yet",
      why: c.state === "PARTIAL" ? `Unknown for ${c.unknownOrders.toLocaleString("en-US")} ${c.unknownOrders === 1 ? "order" : "orders"}, so only what is known is counted` : null,
    };
  });
}

/** Whether "delivered" was read from the courier or assumed from Shopify, in words. */
export function basisLabel(b: DeliveredBasis): { label: "Assumed" | "Partly courier-confirmed" | "Courier-confirmed"; tone: "info" | "warning" | "success" } {
  return b === "ASSUMED" ? { label: "Assumed", tone: "info" } : b === "MIXED" ? { label: "Partly courier-confirmed", tone: "warning" } : { label: "Courier-confirmed", tone: "success" };
}

/** Change against the previous period, as the server worked it out. Lower is better for a cost. Null change means one side had no known value, which is said, never shown as 0. */
export function changeLine(cmp: CostPerOrderResponse["comparison"], fmt: (n: number) => string, against = "the previous period"): { text: string; tone: "success" | "warning" | "neutral" } | null {
  if (!cmp) return null;
  if (!cmp.change) return { text: "No change to show: one of the two periods has no fully known cost per delivered order.", tone: "neutral" };
  const { absolute, percent } = cmp.change;
  if (absolute === 0) return { text: `Unchanged from ${against}.`, tone: "neutral" };
  const dir = absolute < 0 ? "Down" : "Up";
  const pct = percent === null ? "" : ` (${Math.abs(percent).toLocaleString("en-US", { maximumFractionDigits: 1 })}%)`;
  return { text: `${dir} ${fmt(Math.abs(absolute))}${pct} from ${against}.`, tone: absolute < 0 ? "success" : "warning" };
}

export type GroupRow = { value?: number | null; key: string; label: string; delivered: string; figure: string; partial: boolean; none: boolean; fewOrders: boolean; missing: string | null };

export function groupRows(groups: CostGroup[], fmt: (n: number) => string): GroupRow[] {
  return groups.map((g) => {
    const h = headline(g, fmt);
    return {
      key: g.key, label: g.label, value: g.state === "KNOWN" ? g.value : g.knownValue ?? null,
      delivered: `${g.deliveredOrders.toLocaleString("en-US")} of ${g.orders.toLocaleString("en-US")}`,
      figure: h.text, partial: h.kind === "partial", none: h.kind === "none", fewOrders: g.lowSample,
      missing: g.missing.length ? missingText(g.missing) : null,
    };
  });
}
