import type { RevenueBasisInfo } from "@/modules/business-performance/money-statement.api";
import { ordersIn } from "./aggregate";
import type { MoneyBasisChoice, Range, Scenario } from "./types";
import type { DemoWorld } from "./world";

/* When revenue counts, for the demo stores. The demo world already knows each order's outcome, so the two ways are two views of the same orders:
   Delivered counts the orders the courier delivered (or, with no courier, that Shopify shows as fulfilled: Assumed), and Ordered also counts the parcels still on their way.
   Parcels that came back earn nothing either way. So Delivered differs from Ordered only by what is in transit. Real stores are never worked out here: the server does it. */

export const DEMO_LOOKBACK_DAYS = 60;

/** The demo courier store has always counted delivered orders everywhere (Home, Customers, Reports), so that is what it opens on. The store with no courier opens on Ordered. */
export const defaultBasis = (scenario: Scenario): MoneyBasisChoice => (scenario === "bosta" ? "DELIVERED" : "ORDER_PLACED");

/** The world as the chosen basis counts it. With a courier, Ordered counts what is in transit as if it will arrive. */
export function worldForBasis(w: DemoWorld, basis: MoneyBasisChoice): DemoWorld {
  if (w.scenario !== "bosta" || basis === "DELIVERED") return w;
  return { ...w, orders: w.orders.map((o) => (o.delivery === "in-transit" ? { ...o, delivery: "delivered" as const } : o)) };
}

export const orderDateText = (basis: MoneyBasisChoice) => basis === "DELIVERED"
  ? `Revenue and the costs of an order are dated by the day it was delivered (courier-confirmed), or by the day it was placed when no courier covers it (Assumed). Orders placed up to ${DEMO_LOOKBACK_DAYS} days earlier are counted when delivered in the range. Ad spend stays on the day it was spent.`
  : "Orders are dated by the day they were created in the store timezone. A refund reduces the day the order was placed.";

const PAID_OUT_REASON = "Needs the courier payout data. Bosta does not expose payouts in the documentation we can read yet.";

export function revenueBasisInfo(w: DemoWorld, range: Range, basis: MoneyBasisChoice): RevenueBasisInfo & { orderDate: string } {
  const delivered = basis === "DELIVERED";
  const inRange = ordersIn(w, range).filter((o) => !o.cancelled);
  const courier = w.scenario === "bosta";
  const waiting = courier ? inRange.filter((o) => o.delivery === "in-transit") : [];
  return {
    applied: basis,
    available: { ORDER_PLACED: true, DELIVERED: true, CASH_PAID_OUT: false },
    unavailableReasons: { CASH_PAID_OUT: PAID_OUT_REASON },
    pendingDelivery: delivered ? { orders: waiting.length, netRevenue: waiting.reduce((s, o) => s + (o.subtotal - o.discount - o.refund), 0), unknownOrders: 0 } : null,
    deliveredBy: delivered ? (courier ? "COURIER_CONFIRMED" : "ASSUMED") : null,
    counted: delivered ? { courierConfirmed: courier ? inRange.filter((o) => o.delivery === "delivered").length : 0, assumed: courier ? 0 : inRange.length, notDelivered: courier ? inRange.filter((o) => o.delivery === "refused" || o.delivery === "returned").length : 0, withoutDeliveryDate: 0 } : null,
    lookbackDays: delivered ? DEMO_LOOKBACK_DAYS : null,
    orderDate: orderDateText(basis),
  };
}
