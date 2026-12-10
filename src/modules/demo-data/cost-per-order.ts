import type { CostComponentKey, CostGroup, CostPerOrderResponse, CostTotals } from "@/modules/business-performance/cost-per-order.api";
import { costLines, ordersIn } from "./aggregate";
import type { Range } from "./types";
import { addDays, eachDay, regionOf, type DemoOrder, type DemoWorld } from "./world";

/* Cost per delivered order for the demo stores, in the same shape the server sends. Built from the same helpers as the demo Money screen, so its shipping figure is
   exactly the Money shipping line. Without a courier a delivered order is Assumed (Shopify says fulfilled) and COD fees and return loss are Unknown, never 0;
   with Bosta every part is known. This mirrors what the server does for real stores; real stores are never computed here. */

const KEYS: CostComponentKey[] = ["shipping", "codFee", "packaging", "returnLoss"];
const round = (n: number) => Math.round(n * 100) / 100;
export const FEW_ORDERS_BELOW = 5;

class Totals {
  orders = 0;
  delivered = 0;
  private readonly known: Record<CostComponentKey, number> = { shipping: 0, codFee: 0, packaging: 0, returnLoss: 0 };
  private readonly unknown: Record<CostComponentKey, number> = { shipping: 0, codFee: 0, packaging: 0, returnLoss: 0 };
  constructor(private readonly courier: boolean) {}

  add(o: DemoOrder, share = 1) {
    const delivered = this.courier ? o.delivery === "delivered" : true;
    this.orders += share;
    if (delivered) this.delivered += share;
    // Shipping is what the demo Money line counts: Bosta fees on delivered parcels, or the Shopify shipping charge as cost without a courier.
    this.known.shipping += (this.courier ? (delivered ? o.courierFee : 0) : o.shippingCharged) * share;
    if (this.courier) {
      // The 1% COD fee is inside the Bosta fee, and a parcel that came back is a return loss.
      if (!delivered && (o.delivery === "refused" || o.delivery === "returned")) this.known.returnLoss += o.courierFee * share;
    } else if (o.gateway === "cod") {
      // Without a courier nobody knows whether a COD order was refused, or what its COD fee was.
      this.unknown.codFee += share;
      this.unknown.returnLoss += share;
    }
  }

  result(): CostTotals {
    const d = this.delivered;
    const components = Object.fromEntries(KEYS.map((k) => {
      const knownAmount = round(this.known[k]);
      const unknownOrders = Math.round(this.unknown[k]);
      const state = unknownOrders === 0 ? "KNOWN" : "PARTIAL";
      return [k, { knownAmount, unknownOrders, perDeliveredOrder: d > 0 && state === "KNOWN" ? round(knownAmount / d) : null, state }];
    })) as CostTotals["components"];
    const missing = KEYS.filter((k) => components[k].state === "PARTIAL");
    const knownTotal = round(KEYS.reduce((s, k) => s + this.known[k], 0));
    const state = d === 0 ? "NO_DELIVERED_ORDERS" : missing.length === 0 ? "KNOWN" : "PARTIAL";
    return { orders: Math.round(this.orders), deliveredOrders: Math.round(d), components, knownTotal, value: state === "KNOWN" ? round(knownTotal / d) : null, knownValue: d > 0 ? round(knownTotal / d) : null, state, missing };
  }
}

function groups(map: Map<string, { label: string; totals: Totals }>): CostGroup[] {
  return [...map.entries()]
    .map(([key, { label, totals }]) => { const r = totals.result(); return { key, label, ...r, lowSample: r.deliveredOrders < FEW_ORDERS_BELOW }; })
    .sort((a, b) => b.orders - a.orders || a.label.localeCompare(b.label)).slice(0, 25);
}

function build(w: DemoWorld, range: Range) {
  const courier = w.scenario === "bosta";
  const total = new Totals(courier);
  const regions = new Map<string, { label: string; totals: Totals }>();
  const products = new Map<string, { label: string; totals: Totals }>();
  for (const o of ordersIn(w, range).filter((x) => !x.cancelled)) {
    total.add(o);
    const region = regionOf(o.customer);
    const r = regions.get(region) ?? { label: region, totals: new Totals(courier) };
    r.totals.add(o); regions.set(region, r);
    const ids = [...new Set(o.lines.map((l) => l.productId))];
    for (const id of ids) {
      const title = w.products.find((p) => p.id === id)?.title ?? id;
      const p = products.get(id) ?? { label: title, totals: new Totals(courier) };
      p.totals.add(o, 1 / ids.length); products.set(id, p);
    }
  }
  return { total: total.result(), byRegion: groups(regions), byProduct: groups(products) };
}

/** The demo Money shipping line for the range, read from the same cost lines the Money waterfall uses. */
export const demoMoneyShipping = (w: DemoWorld, range: Range) => costLines(w, range).filter((l) => l.category === "Shipping" && !l.name.includes("refused and returned")).reduce((s, l) => s + l.amount, 0);

const previousOf = (range: Range): Range => { const len = eachDay(range.from, range.to).length; const to = addDays(range.from, -1); return { from: addDays(to, -(len - 1)), to }; };

export function buildCostPerOrder(w: DemoWorld, range: Range, withComparison: boolean): CostPerOrderResponse {
  const courier = w.scenario === "bosta";
  const built = build(w, range);
  let comparison: CostPerOrderResponse["comparison"] = null;
  if (withComparison) {
    const prev = previousOf(range);
    const prevTotal = build(w, prev).total;
    const cur = built.total.value, before = prevTotal.value;
    const change = cur === null || before === null ? null : { absolute: round(cur - before), percent: before === 0 ? null : Math.round(((cur - before) / before) * 1000) / 10 };
    comparison = { range: prev, total: prevTotal, change };
  }
  return {
    range: { ...range, timezone: "Africa/Cairo" },
    currency: "EGP",
    courier: { connected: courier },
    basis: {
      formula: "cost per delivered order = (shipping + COD fees + packaging and other fulfilment + return loss) / delivered orders",
      delivered: courier ? "Courier-confirmed: Bosta says the parcel was delivered." : "Assumed: Shopify says fulfilled. Connect a courier to confirm delivery.",
      deliveredBasis: courier ? "COURIER_CONFIRMED" : "ASSUMED",
      packaging: "Custom costs filed under Shipping or Operations. An unpriced cost makes it Unknown.",
      returnLoss: "Courier fees lost on parcels that came back.",
      unknown: courier ? "Unknown parts make a component Partial; its known amount is shown." : "Return loss and COD fees that are not known are Unknown, never zero.",
    },
    ...built,
    comparison,
    dataQuality: built.total.state === "PARTIAL" ? [{ code: "COST_COMPONENT_UNKNOWN", severity: "WARNING", message: "Some costs are Unknown, so the total is Partial, never zero. The known parts are shown." }] : [],
  };
}
