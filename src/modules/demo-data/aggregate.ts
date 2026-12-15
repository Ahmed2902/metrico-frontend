/* Single-source aggregation helpers. Every area calls these, which is what keeps totals equal. */
import { eachDay, unitCostForTotals, ONE_OFF_COST, OPERATING_COST_PER_MONTH, addDays, type DemoOrder, type DemoWorld } from "./world";
import type { CostLine, Range } from "./types";

export const BOX_COST_PER_ORDER = 6;
export const EMBROIDERY_COST_PER_SHIRT = 15;
export const inRange = (date: string, r: Range) => date >= r.from && date <= r.to;
export const ordersIn = (w: DemoWorld, r: Range) => w.orders.filter((o) => inRange(o.date, r));
const net = (o: DemoOrder) => o.subtotal - o.discount;

/** Orders whose revenue counts. Store A: every non-cancelled order is assumed delivered. Store B: only courier-delivered orders. */
export const recognised = (w: DemoWorld, r: Range) =>
  ordersIn(w, r).filter((o) => !o.cancelled && (w.scenario === "bosta" ? o.delivery === "delivered" : true));
export const revenueOf = (w: DemoWorld, r: Range, only?: (o: DemoOrder) => boolean) => recognised(w, r).filter((o) => !only || only(o)).reduce((s, o) => s + net(o) - o.refund, 0);
export const refundsOf = (w: DemoWorld, r: Range) => recognised(w, r).reduce((s, o) => s + o.refund, 0);
export const adSpendOf = (w: DemoWorld, r: Range) => w.adDays.filter((d) => inRange(d.date, r)).reduce((s, d) => s + d.spend, 0);
export const grossOf = (w: DemoWorld, r: Range) => ordersIn(w, r).reduce((s, o) => s + o.total, 0);

export function cogsOf(w: DemoWorld, r: Range) {
  const cost = new Map(w.products.map((p) => [p.id, unitCostForTotals(p)]));
  return recognised(w, r).reduce((s, o) => s + o.lines.reduce((t, l) => t + (cost.get(l.productId) ?? 0) * l.qty, 0), 0);
}
export function shippingChargedOf(w: DemoWorld, r: Range) { return recognised(w, r).reduce((s, o) => s + o.shippingCharged, 0); }
/** Bosta fees for every parcel that went out, including refused and returned ones. */
export const dispatched = (w: DemoWorld, r: Range) => ordersIn(w, r).filter((o) => o.delivery === "delivered" || o.delivery === "refused" || o.delivery === "returned");
export function courierFeesOf(w: DemoWorld, r: Range) { return dispatched(w, r).reduce((s, o) => s + o.courierFee, 0); }
/** Fees lost on parcels that did not turn into revenue. */
export function refusedLossesOf(w: DemoWorld, r: Range) { return dispatched(w, r).filter((o) => o.delivery !== "delivered").reduce((s, o) => s + o.courierFee, 0); }
export const grossSalesOf = (w: DemoWorld, r: Range) => recognised(w, r).reduce((s, o) => s + o.subtotal, 0);
export const discountsOf = (w: DemoWorld, r: Range) => recognised(w, r).reduce((s, o) => s + o.discount, 0);
/** Whole EGP per day, so any split of a period (day, week, month) adds up exactly. */
export const OPERATING_COST_PER_DAY = Math.round((OPERATING_COST_PER_MONTH * 12) / 365);
export const operatingOf = (r: Range) => eachDay(r.from, r.to).length * OPERATING_COST_PER_DAY;
export const oneOffOf = (w: DemoWorld, r: Range) => (inRange(addDays(w.today, -ONE_OFF_COST.daysAgo), r) ? ONE_OFF_COST.amount : 0);

export function costLines(w: DemoWorld, r: Range): CostLine[] {
  const rec = recognised(w, r);
  const lines: CostLine[] = [];
  const missing = new Set(w.products.filter((p) => p.cost === null).map((p) => p.id));
  const cogsOfMissing = rec.reduce((s, o) => s + o.lines.filter((l) => missing.has(l.productId)).reduce((t, l) => t + unitCostForTotals(w.products.find((p) => p.id === l.productId)!) * l.qty, 0), 0);
  lines.push({ category: "COGS", name: "Product cost (Shopify)", amount: cogsOf(w, r) - cogsOfMissing, source: "shopify" });
  // Custom costs filed under COGS add up into COGS everywhere and stay visible line by line.
  lines.push({ category: "COGS", name: "Box (custom)", amount: rec.length * BOX_COST_PER_ORDER, source: "manual" });
  lines.push({ category: "COGS", name: "Embroidery (custom)", amount: rec.reduce((s, o) => s + o.lines.filter((l) => l.productId === "p-linen-shirt").reduce((t, l) => t + l.qty, 0), 0) * EMBROIDERY_COST_PER_SHIRT, source: "manual" });
  if (cogsOfMissing > 0) lines.push({ category: "COGS", name: "Products without a cost (40% of price)", amount: cogsOfMissing, source: "estimated" });
  if (w.scenario === "bosta") {
    lines.push({ category: "Shipping", name: "Bosta courier fees (delivered orders)", amount: courierFeesOf(w, r) - refusedLossesOf(w, r), source: "bosta" });
    lines.push({ category: "Shipping", name: "Bosta fees on refused and returned orders", amount: refusedLossesOf(w, r), source: "bosta" });
  }
  else lines.push({ category: "Shipping", name: "Shopify shipping charge (as cost)", amount: shippingChargedOf(w, r), source: "shopify" });
  const shopifyPay = rec.filter((o) => o.gateway === "shopify_payments");
  // Store B takes cards through Paymob: its fee is the amount Paymob reports, so it reads "Reported by Paymob" and Unverified. Store A keeps Shopify Payments.
  const cardFees = shopifyPay.reduce((s, o) => s + Math.round(o.total * 0.025), 0);
  if (w.scenario === "bosta") lines.push({ category: "Payment fees", name: "Paymob fees (as reported, Unverified)", amount: cardFees, source: null, sourceLabel: "Reported by Paymob · Unverified" });
  else lines.push({ category: "Payment fees", name: "Shopify Payments fees", amount: cardFees, source: "shopify" });
  const cod = rec.filter((o) => o.gateway === "cod");
  if (w.scenario === "no-courier") lines.push({ category: "Payment fees", name: "COD fee rule (1%)", amount: cod.reduce((s, o) => s + Math.round(o.total * 0.01), 0), source: "estimated" });
  // Store B: the 1% COD fee is part of the Bosta courier fee line above, not counted twice.
  for (const ch of ["meta", "tiktok", "google"] as const) {
    const amount = w.adDays.filter((d) => inRange(d.date, r) && w.campaigns.find((c) => c.id === d.campaignId)?.channel === ch).reduce((s, d) => s + d.spend, 0);
    lines.push({ category: "Marketing", name: `${ch === "meta" ? "Meta" : ch === "tiktok" ? "TikTok" : "Google"} Ads spend`, amount, source: null, sourceLabel: ch === "meta" ? "Meta" : ch === "tiktok" ? "TikTok" : "Google Ads" });
  }
  lines.push({ category: "Operations", name: "Fixed monthly costs (rent, tools)", amount: operatingOf(r), source: "manual" });
  const one = oneOffOf(w, r);
  if (one) lines.push({ category: "Other", name: ONE_OFF_COST.name, amount: one, source: "manual" });
  return lines;
}
export const totalCosts = (lines: CostLine[]) => lines.reduce((s, l) => s + l.amount, 0);
export const netProfitOf = (w: DemoWorld, r: Range) => revenueOf(w, r) - totalCosts(costLines(w, r));

/** Contribution after ads: revenue minus variable costs (COGS, shipping, payment fees) and marketing. Fixed and one-off costs are excluded. */
export const contributionOf = (w: DemoWorld, r: Range) =>
  revenueOf(w, r) - costLines(w, r).filter((l) => l.category !== "Operations" && l.category !== "Other").reduce((s, l) => s + l.amount, 0);
