import { day, exactAmount, parseSigned } from "@/modules/business/cash-forecast.model";
import type { OpenReturn, ReturnCondition, ReturnCostComponent, ReturnCostInput } from "@/modules/costs/returns.api";

/* Words and form checks of "Returns to check". Pure functions. */
export const ANSWERS: { id: ReturnCondition; label: string }[] = [{ id: "RECOVERABLE", label: "Back in stock" }, { id: "LOST", label: "Lost" }];
const units = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "item" : "items"}`;

/** "Ordered Mar 2, refunded Mar 9. EGP 450 given back." An amount nobody knows is never 0. */
export function factsText(o: OpenReturn): string {
  const other = o.lastRefundDate?.slice(0, 4) !== o.orderDate.slice(0, 4);
  return `Ordered ${day(o.orderDate, true)}${o.lastRefundDate ? `, refunded ${day(o.lastRefundDate, other)}` : ""}. ${o.refundedAmount === null ? "Amount given back: Unknown." : `${exactAmount(o.refundedAmount, o.currency)} given back.`}`;
}
/** What Shopify says about the stock, before anybody answers. */
export function shopifyText(o: Pick<OpenReturn, "returnedUnits" | "restockedUnits">): string {
  if (o.restockedUnits <= 0) return `Shopify has not put ${o.returnedUnits === 1 ? "it" : "them"} back in stock.`;
  return o.restockedUnits >= o.returnedUnits ? `Shopify already put ${o.returnedUnits === 1 ? "it" : "them"} back in stock.` : `Shopify put ${o.restockedUnits} of ${units(o.returnedUnits)} back in stock.`;
}
/** After an answer: what still has to be done in Shopify, because the product's cost follows Shopify's stock, unit by unit, and not this answer. */
export function afterText(answer: ReturnCondition, o: Pick<OpenReturn, "returnedUnits" | "restockedUnits">): string | null {
  const some = o.restockedUnits > 0 && o.restockedUnits < o.returnedUnits, part = `Shopify put ${o.restockedUnits} of ${units(o.returnedUnits)} back in stock`;
  const one = o.returnedUnits === 1;
  if (answer === "RECOVERABLE" && o.restockedUnits < o.returnedUnits) {
    if (some) { const rest = o.returnedUnits - o.restockedUnits; return `${part}. Put the other ${rest === 1 ? "one" : rest} back in stock in Shopify too. Until then ${rest === 1 ? "its" : "their"} product cost still counts.`; }
    return `Put ${one ? "it" : "them"} back in stock in Shopify too. Until then ${one ? "its" : "their"} product cost still counts.`;
  }
  if (answer === "LOST" && o.restockedUnits > 0) {
    if (some) return `${part}, so the product cost of ${o.restockedUnits === 1 ? "that one" : "those"} is not counted. Correct the stock in Shopify.`;
    return `Shopify counts ${one ? "it" : "them"} as back in stock, so ${one ? "its" : "their"} product cost is not counted. Correct the stock in Shopify.`;
  }
  return null;
}
/** The page of the server's list to ask for next. An order that was answered has left that list, so only the open ones here count. */
export const nextPage = (open: number, limit: number) => Math.floor(open / limit) + 1;
/** Adds what is new. An order can come twice when the list moved. */
export const addOrders = (have: OpenReturn[], more: OpenReturn[]) => { const ids = new Set(have.map((o) => o.orderId)); return [...have, ...more.filter((o) => !ids.has(o.orderId))]; };

/** The kinds of cost, in the words a merchant uses. */
export const COST_KINDS: { id: ReturnCostComponent; label: string }[] = [
  { id: "RETURN_SHIPPING", label: "Shipping it back" }, { id: "OUTBOUND_SHIPPING_RETAINED", label: "First delivery, not given back by the courier" }, { id: "HANDLING", label: "Handling" }, { id: "RESTOCKING", label: "Putting it back in stock" }, { id: "INSPECTION", label: "Checking the item" }, { id: "PACKAGING", label: "New packaging" },
];
export const MAX_COST = 1_000_000, MAX_REFERENCE = 200;
export type CostDraft = { component: ReturnCostComponent; amount: string; reference: string };
export function buildCost(d: CostDraft, eventId: string): { errors: string[] } | { value: ReturnCostInput } {
  const amount = parseSigned(d.amount), reference = d.reference.trim(), errors: string[] = [];
  if (amount === null || amount <= 0) errors.push("Enter an amount above 0, for example 75.");
  else if (amount > MAX_COST) errors.push(`The highest amount is ${MAX_COST.toLocaleString("en-US")}.`);
  if (!reference) errors.push("Say where the amount comes from, for example an invoice number or a courier note.");
  return errors.length || amount === null ? { errors } : { value: { component: d.component, amount, reference, eventId } };
}
