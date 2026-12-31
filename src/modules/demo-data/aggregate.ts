/* The orders of the sample world that the remaining sample lists share. Money figures come from the demo store's own answers, not from here. */
import type { DemoWorld } from "./world";
import type { Range } from "./types";

const ordersIn = (w: DemoWorld, r: Range) => w.orders.filter((o) => o.date >= r.from && o.date <= r.to);

/** Orders whose revenue counts. Store A: every non-cancelled order is assumed delivered. Store B: only courier-delivered orders. */
export const recognised = (w: DemoWorld, r: Range) =>
  ordersIn(w, r).filter((o) => !o.cancelled && (w.scenario === "bosta" ? o.delivery === "delivered" : true));
/** Every parcel that went out, including refused and returned ones. */
export const dispatched = (w: DemoWorld, r: Range) => ordersIn(w, r).filter((o) => o.delivery === "delivered" || o.delivery === "refused" || o.delivery === "returned");
