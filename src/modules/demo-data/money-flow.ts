import type { FlowStage, MoneyFlow } from "@/modules/business-performance/money-statement.api";
import { courierFeesOf, ordersIn } from "./aggregate";
import type { Range } from "./types";
import type { DemoWorld } from "./world";

/* Where the money is, for the demo stores, in the same shape the server sends. The store with Bosta shows the cash on delivery
   Bosta collected on delivered parcels minus its fees on every parcel that went out. Neither demo store has Paymob or Kashier
   connected, and the store with no courier has no Bosta, so those stages say Not connected, never 0.
   The Bosta store also takes cards through Paymob: payments matched to Shopify orders by exact order number are counted at what Paymob reports. */

const round = (n: number) => Math.round(n * 100) / 100;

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
    // The Bosta store takes cards through Paymob. Its payments are matched to Shopify orders by exact order number and counted at what Paymob reports, after its fee.
    const card = ordersIn(w, range).filter((o) => o.gateway === "shopify_payments" && !o.cancelled);
    const net = round(card.reduce((s, o) => s + o.total - Math.round(o.total * 0.025), 0));
    stages.push({ id: "GATEWAY_CASH", label: "Card payments, after gateway fees", amount: net, knownAmount: net, state: "KNOWN", source: "PAYMENT_GATEWAYS", notes: ["Only payments matched to a Shopify order are counted."] });
    const total = round(courierNet + net);
    received = { amount: total, knownAmount: total, state: "KNOWN" };
  } else {
    stages.push({ id: "GATEWAY_CASH", label: "Card payments, after gateway fees", amount: null, knownAmount: 0, state: "NOT_CONNECTED", source: "PAYMENT_GATEWAYS", notes: ["Connect Paymob or Kashier to see the card payments you received."] });
  }
  return { stages, received };
}
