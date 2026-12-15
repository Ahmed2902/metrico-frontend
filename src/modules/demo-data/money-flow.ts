import type { FlowStage, MoneyFlow } from "@/modules/business-performance/money-statement.api";
import { courierFeesOf, ordersIn } from "./aggregate";
import type { Range } from "./types";
import type { DemoWorld } from "./world";

/* Where the money is, for the demo stores, in the same shape the server sends. The store with Bosta shows the cash on delivery
   Bosta collected on delivered parcels minus its fees on every parcel that went out. Neither demo store has Paymob or Kashier
   connected, and the store with no courier has no Bosta, so those stages say Not connected, never 0.
   The Bosta store also takes cards through Paymob: payments are matched to Shopify orders by exact order number, some card orders have no matching
   payment yet, so the stage is Partial: Unknown, with "At least" the matched part. Gateway amounts are as reported and Unverified. */

const round = (n: number) => Math.round(n * 100) / 100;
const hash = (text: string) => { let h = 7; for (const ch of text) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h; };
/** Card orders (the Paymob ones in the Bosta store) whose payment has been matched by exact order number: about eight in ten. */
const matched = (id: string) => hash(id) % 10 < 8;

export function demoMoneyFlow(w: DemoWorld, range: Range, sales: number, afterCosts: number): MoneyFlow {
  const bosta = w.scenario === "bosta";
  const stages: FlowStage[] = [
    { id: "SHOPIFY_SALES", label: "Shopify sales", amount: round(sales), knownAmount: round(sales), state: "KNOWN", source: "SHOPIFY", notes: [] },
    { id: "AFTER_COSTS", label: "After product cost and every other cost", amount: round(afterCosts), knownAmount: round(afterCosts), state: "KNOWN", source: "METRICO", notes: [] },
  ];
  let received: MoneyFlow["received"] = { amount: null, knownAmount: 0, state: "NOT_CONNECTED" };
  let courierNet = 0;
  if (bosta) {
    const collected = ordersIn(w, range).filter((o) => o.gateway === "cod" && o.delivery === "delivered").reduce((s, o) => s + o.total, 0);
    courierNet = round(collected - courierFeesOf(w, range));
    stages.push({ id: "COURIER_CASH", label: "Bosta collected, after its fees", amount: courierNet, knownAmount: courierNet, state: "KNOWN", source: "BOSTA", notes: [] });
    received = { amount: courierNet, knownAmount: courierNet, state: "KNOWN" };
  } else {
    stages.push({ id: "COURIER_CASH", label: "Bosta collected, after its fees", amount: null, knownAmount: 0, state: "NOT_CONNECTED", source: "BOSTA", notes: ["Connect Bosta to see the cash it collected for you."] });
  }
  if (bosta) {
    const card = ordersIn(w, range).filter((o) => o.gateway === "shopify_payments" && !o.cancelled);
    const paid = card.filter((o) => matched(o.id));
    const unmatched = card.length - paid.length;
    const net = round(paid.reduce((s, o) => s + o.total - Math.round(o.total * 0.025), 0));
    stages.push({
      id: "GATEWAY_CASH", label: "Card payments, after gateway fees", amount: null, knownAmount: net, state: unmatched > 0 ? "PARTIAL" : "KNOWN", source: "PAYMENT_GATEWAYS",
      notes: [`Paymob payments matched to Shopify orders by exact order number, as reported and Unverified.${unmatched > 0 ? ` ${unmatched} card ${unmatched === 1 ? "order has" : "orders have"} no matching payment yet.` : ""}`],
    });
    if (unmatched === 0) stages[stages.length - 1] = { ...stages[stages.length - 1]!, amount: net };
    const total = round(courierNet + net);
    received = unmatched > 0 ? { amount: null, knownAmount: total, state: "PARTIAL" } : { amount: total, knownAmount: total, state: "KNOWN" };
  } else {
    stages.push({ id: "GATEWAY_CASH", label: "Card payments, after gateway fees", amount: null, knownAmount: 0, state: "NOT_CONNECTED", source: "PAYMENT_GATEWAYS", notes: ["Connect Paymob or Kashier to see the card payments you received."] });
  }
  return { stages, received };
}
