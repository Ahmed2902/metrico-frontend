/* Orders list, order detail and delivery outcomes. Customers are anonymous keys; no names, emails, phones or addresses. */
import { dispatched, ordersIn, shippingChargedOf, courierFeesOf, refusedLossesOf } from "./aggregate";
import { build as buildMetric, previousRange } from "./home-metrics";
import type { DeliveryBoard, DeliveryData, Num, OrderDetailData, OrderListRow, Range, ShopifyStatus } from "./types";
import { REGIONS, addDays, regionOf, unitCostForTotals, type DemoOrder, type DemoWorld } from "./world";

const SOURCE_NAME: Record<string, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads", organic: "Organic", direct: "Direct" };
export const sourceName = (s: string) => SOURCE_NAME[s] ?? s;
const hash = (text: string) => { let h = 7; for (const ch of text) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h; };
const age = (w: DemoWorld, o: DemoOrder) => Math.round((Date.parse(`${w.today}T00:00:00Z`) - Date.parse(`${o.date}T00:00:00Z`)) / 86_400_000);
const num = (value: number, source?: "shopify" | "bosta" | "manual" | "estimated"): Num => ({ kind: "number", value, source });
const PAYMENT = { shopify_payments: "Shopify Payments", cod: "Cash on delivery" } as const;

/** Hours from order to fulfilment, from the Shopify fulfilment record. */
export const fulfilHours = (o: DemoOrder) => 4 + (hash(o.id) % 49);

export function shopifyStatus(w: DemoWorld, o: DemoOrder): ShopifyStatus {
  if (o.cancelled) return "cancelled";
  if (o.refund > 0) return "refunded";
  if (age(w, o) < 1 && hash(o.id) % 3 === 0) return "unfulfilled";
  if (hash(o.id) % 23 === 0) return "partially fulfilled";
  return "fulfilled";
}

type Step = { step: string; date: string };
/** Bosta shipment events that have happened by today. Unmatched or not-yet-reached steps are simply absent. */
export function shipmentEvents(w: DemoWorld, o: DemoOrder): Step[] {
  if (o.cancelled || w.scenario !== "bosta") return [];
  const h = hash(o.id);
  const offsets = [{ step: "Created", d: 0 }, { step: "Picked up", d: 1 }, { step: "Out for delivery", d: 2 + (h % 2) }];
  const finalStep = o.delivery === "delivered" ? "Delivered" : o.delivery === "refused" ? "Refused" : o.delivery === "returned" ? "Returned to origin" : null;
  if (finalStep) offsets.push({ step: finalStep, d: 3 + (h % 3) + (finalStep === "Returned to origin" ? 3 : 0) });
  const a = age(w, o);
  return offsets.filter((s) => s.d <= a).map((s) => ({ step: s.step, date: addDays(o.date, s.d) }));
}

export function buildOrderList(w: DemoWorld, range: Range): OrderListRow[] {
  return [...ordersIn(w, range)].reverse().map((o) => ({
    id: o.id, date: o.date, total: o.total,
    status: shopifyStatus(w, o),
    payment: PAYMENT[o.gateway],
    region: regionOf(o.customer),
    source: sourceName(o.source),
    delivery: o.delivery,
    courierFee: w.scenario === "bosta" && o.courierFee > 0 ? { kind: "courier-confirmed", value: o.courierFee } : w.scenario === "bosta" ? { kind: "unknown" } : { kind: "connect-courier" },
    customerKey: o.customer,
    shopifyUrl: `https://admin.shopify.com/store/metrico-demo/orders/${4_000_000 + Number(o.id.slice(1))}`,
  }));
}

export function buildOrderDetail(w: DemoWorld, id: string): OrderDetailData | null {
  const o = w.orders.find((x) => x.id === id);
  if (!o) return null;
  const bosta = w.scenario === "bosta";
  const lines = o.lines.map((l) => {
    const p = w.products.find((x) => x.id === l.productId)!;
    return { title: p.title, qty: l.qty, price: p.price, lineTotal: p.price * l.qty, unitCost: p.cost === null ? ({ kind: "unknown" } as Num) : num(p.cost, "shopify"), costKnown: p.cost !== null };
  });
  const allKnown = lines.every((l) => l.costKnown);
  const cogs = o.lines.reduce((s, l) => s + unitCostForTotals(w.products.find((p) => p.id === l.productId)!) * l.qty, 0);
  const shipCost = bosta ? o.courierFee : o.shippingCharged;
  const fee = o.gateway === "shopify_payments" ? Math.round(o.total * 0.025) : bosta ? 0 : Math.round(o.total * 0.01);
  const net = o.subtotal - o.discount - o.refund;
  const counts = !o.cancelled && (bosta ? o.delivery === "delivered" : true);
  const contribution = counts ? net - cogs - shipCost - fee : 0;
  const events = bosta ? shipmentEvents(w, o).map((e) => ({ ...e, source: "bosta" as const })) : [];
  const timeline = [
    { step: "Order placed", date: o.date, source: "shopify" as const },
    ...(o.cancelled ? [{ step: "Cancelled", date: o.date, source: "shopify" as const }] : [{ step: `Fulfilled after ${fulfilHours(o)} hours`, date: addDays(o.date, Math.floor(fulfilHours(o) / 24)), source: "shopify" as const }]),
    ...events,
    ...(o.refund > 0 ? [{ step: "Refund issued", date: addDays(o.date, 5), source: "shopify" as const }] : []),
  ].filter((e) => e.date <= w.today);
  return {
    id: o.id, date: o.date, status: shopifyStatus(w, o), payment: PAYMENT[o.gateway], region: regionOf(o.customer), source: sourceName(o.source),
    customerKey: o.customer,
    lines, discount: o.discount, refund: o.refund, shippingCharged: o.shippingCharged, total: o.total,
    costs: [
      { name: "Product cost", amount: allKnown ? num(cogs, "shopify") : { kind: "estimated", value: cogs }, source: allKnown ? "shopify" : "estimated" },
      { name: bosta ? "Bosta fee" : "Shopify shipping charge (as cost)", amount: num(shipCost, bosta ? "bosta" : "shopify"), source: bosta ? "bosta" : "shopify" },
      { name: o.gateway === "shopify_payments" ? "Shopify Payments fee" : bosta ? "COD fee (in the Bosta fee)" : "COD fee rule (1%)", amount: o.gateway === "cod" && !bosta ? { kind: "estimated", value: fee } : num(fee, o.gateway === "shopify_payments" ? "shopify" : "bosta"), source: o.gateway === "shopify_payments" ? "shopify" : bosta ? "bosta" : "estimated" },
    ],
    contribution: !counts ? { kind: "unknown" } : allKnown ? (bosta ? { kind: "courier-confirmed", value: contribution } : { kind: "assumed", value: contribution }) : { kind: "estimated", value: contribution },
    contributionNote: o.cancelled ? "Cancelled orders have no contribution." : bosta && o.delivery !== "delivered" ? "Not counted until Bosta confirms delivery." : allKnown ? null : "Estimated: one product has no cost.",
    shippingCostSource: bosta ? "Bosta courier fee" : "Shopify shipping charge",
    delivery: o.delivery,
    timeline,
    shopifyUrl: `https://admin.shopify.com/store/metrico-demo/orders/${4_000_000 + Number(o.id.slice(1))}`,
  };
}

export function buildDelivery(w: DemoWorld, range: Range): DeliveryData {
  const bosta = w.scenario === "bosta";
  const all = ordersIn(w, range);
  const live = all.filter((o) => !o.cancelled);
  const statusCounts = { unfulfilled: 0, fulfilled: 0, "partially fulfilled": 0, cancelled: 0, refunded: 0 } as Record<ShopifyStatus, number>;
  for (const o of all) statusCounts[shopifyStatus(w, o)] += 1;
  const fulfilled = live.filter((o) => shopifyStatus(w, o) !== "unfulfilled");
  const avgFulfilHours: Num = fulfilled.length ? num(Math.round((fulfilled.reduce((s, o) => s + fulfilHours(o), 0) / fulfilled.length) * 10) / 10, "shopify") : { kind: "unknown" };
  const connect: Num = { kind: "connect-courier" };
  if (!bosta) {
    return { courierConnected: false, statusCounts, avgFulfilHours, rates: { deliveryRate: connect, refusalRate: connect, returnRate: connect }, avgDeliveryDays: connect, feePerOrder: connect, funnel: null, byRegion: null, byProduct: null, timeline: null, unmatched: null };
  }
  const settled = dispatched(w, range);
  const rate = (n: number, d: number): Num => (d > 0 ? { kind: "courier-confirmed", value: n / d } : { kind: "unknown" });
  const delivered = settled.filter((o) => o.delivery === "delivered");
  const days = delivered.map((o) => { const e = shipmentEvents(w, o).find((x) => x.step === "Delivered"); return e ? (Date.parse(e.date) - Date.parse(o.date)) / 86_400_000 : null; }).filter((x): x is number => x !== null);
  const reached = (step: string) => live.filter((o) => shipmentEvents(w, o).some((e) => e.step === step || (step === "Out for delivery" && ["Delivered", "Refused", "Returned to origin"].includes(e.step)) || (step === "Picked up" && ["Out for delivery", "Delivered", "Refused", "Returned to origin"].includes(e.step)) || (step === "Created"))).length;
  const funnel = [
    { step: "Created", count: reached("Created") }, { step: "Picked up", count: reached("Picked up") }, { step: "Out for delivery", count: reached("Out for delivery") },
    { step: "Delivered", count: delivered.length }, { step: "Refused", count: settled.filter((o) => o.delivery === "refused").length }, { step: "Returned to origin", count: settled.filter((o) => o.delivery === "returned").length },
  ].map((f) => ({ step: f.step, count: { kind: "courier-confirmed", value: f.count } as Num }));
  const group = (key: (o: DemoOrder) => string[]) => {
    const map = new Map<string, DemoOrder[]>();
    for (const o of settled) for (const k of key(o)) map.set(k, [...(map.get(k) ?? []), o]);
    return [...map.entries()].map(([label, list]) => ({ label, shipments: list.length, deliveryRate: rate(list.filter((o) => o.delivery === "delivered").length, list.length), refusalRate: rate(list.filter((o) => o.delivery === "refused").length, list.length) })).sort((a, b) => b.shipments - a.shipments);
  };
  const timelineDays: { date: string; delivered: number; returned: number }[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    timelineDays.push({ date: d, delivered: settled.filter((o) => shipmentEvents(w, o).some((e) => e.step === "Delivered" && e.date === d)).length, returned: settled.filter((o) => shipmentEvents(w, o).some((e) => (e.step === "Returned to origin" || e.step === "Refused") && e.date === d)).length });
  }
  return {
    courierConnected: true, statusCounts, avgFulfilHours,
    rates: { deliveryRate: rate(delivered.length, settled.length), refusalRate: rate(settled.filter((o) => o.delivery === "refused").length, settled.length), returnRate: rate(settled.filter((o) => o.delivery === "returned").length, settled.length) },
    avgDeliveryDays: days.length ? { kind: "courier-confirmed", value: Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 } : { kind: "unknown" },
    feePerOrder: settled.length ? { kind: "courier-confirmed", value: Math.round(settled.reduce((s, o) => s + o.courierFee, 0) / settled.length) } : { kind: "unknown" },
    funnel,
    byRegion: group((o) => [regionOf(o.customer)]),
    byProduct: group((o) => [...new Set(o.lines.map((l) => w.products.find((p) => p.id === l.productId)!.title))]),
    timeline: timelineDays,
    // Shipments Bosta reports that no order matches yet; they will be linked by hand later.
    unmatched: [
      { tracking: "BST-DEMO-90412", createdAt: addDays(w.today, -4), region: REGIONS[1], cod: 1250 },
      { tracking: "BST-DEMO-90377", createdAt: addDays(w.today, -9), region: REGIONS[0], cod: 540 },
      { tracking: "BST-DEMO-90251", createdAt: addDays(w.today, -15), region: REGIONS[3], cod: 890 },
    ],
  };
}


/* The Delivery screen's numbers in the shared metric shape. The previous period is the same number of days before the range; a previous period with no shipments is null, never 0. */
export function buildDeliveryBoard(w: DemoWorld, range: Range): DeliveryBoard {
  const bosta = w.scenario === "bosta";
  const prevRange = previousRange(range);
  const orders = (r: Range) => ordersIn(w, r).filter((o) => !o.cancelled);
  const shipped = (r: Range) => dispatched(w, r);
  const delivered = (r: Range) => shipped(r).filter((o) => o.delivery === "delivered");
  const orNull = (n: number, basis: number) => (basis > 0 ? n : null);
  const days = (r: Range) => {
    const d = delivered(r).map((o) => { const e = shipmentEvents(w, o).find((x) => x.step === "Delivered"); return e ? (Date.parse(e.date) - Date.parse(o.date)) / 86_400_000 : null; }).filter((x): x is number => x !== null);
    return d.length ? Math.round((d.reduce((a, b) => a + b, 0) / d.length) * 10) / 10 : null;
  };
  const fulfilled = (r: Range) => orders(r).filter((o) => shopifyStatus(w, o) === "fulfilled").length;
  const cur = bosta ? delivered(range).length : fulfilled(range);
  const prev = bosta ? delivered(prevRange).length : fulfilled(prevRange);
  const paid = shippingChargedOf(w, range), paidPrev = shippingChargedOf(w, prevRange);
  const fees = courierFeesOf(w, range), feesPrev = courierFeesOf(w, prevRange);
  const covered = fees > 0 ? (paid / fees) * 100 : null, coveredPrev = feesPrev > 0 ? (paidPrev / feesPrev) * 100 : null;
  const round1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

  const all = ordersIn(w, range);
  const statusCounts = { unfulfilled: 0, fulfilled: 0, "partially fulfilled": 0, cancelled: 0, refunded: 0 } as Record<ShopifyStatus, number>;
  for (const o of all) statusCounts[shopifyStatus(w, o)] += 1;
  const settled = shipped(range);
  const refused = settled.filter((o) => o.delivery === "refused").length, returned = settled.filter((o) => o.delivery === "returned").length;
  const live = orders(range);
  const reached = (step: string) => live.filter((o) => shipmentEvents(w, o).some((e) => e.step === step)).length;
  const onTheWay = Math.max(0, live.filter((o) => o.delivery === "in-transit").length);
  const outcomes = bosta
    ? [{ key: "delivered", label: "Delivered", value: delivered(range).length }, { key: "returned", label: "Returned to you", value: returned }, { key: "refused", label: "Refused", value: refused }, { key: "on-the-way", label: "On the way", value: onTheWay }]
    : (["fulfilled", "unfulfilled", "partially fulfilled", "refunded", "cancelled"] as ShopifyStatus[]).map((k) => ({ key: k, label: k.charAt(0).toUpperCase() + k.slice(1), value: statusCounts[k] }));

  const pay = new Map<string, number>();
  for (const o of live) pay.set(PAYMENT[o.gateway], (pay.get(PAYMENT[o.gateway]) ?? 0) + 1);
  const payRows = [...pay.entries()].sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ key: label, label, orders: n, share: live.length ? Math.round((n / live.length) * 1000) / 10 : 0 }));

  const board: DeliveryBoard = {
    courierConnected: bosta,
    delivered: buildMetric({ value: cur, previous: orNull(prev, prev), goodWhen: "up", sources: bosta ? ["BOSTA"] : ["SHOPIFY"] }),
    avgDays: bosta ? buildMetric({ value: days(range), previous: days(prevRange), goodWhen: "down", sources: ["BOSTA"] }) : null,
    outcomes,
    shipping: {
      paid: buildMetric({ value: paid, previous: orNull(paidPrev, paidPrev), goodWhen: "up", sources: ["SHOPIFY"] }),
      fees: bosta ? buildMetric({ value: fees, previous: feesPrev > 0 ? feesPrev : null, goodWhen: "down", sources: ["BOSTA"] }) : null,
      covered: bosta ? buildMetric({ value: round1(covered), previous: round1(coveredPrev), goodWhen: "up", sources: ["SHOPIFY", "BOSTA"] }) : null,
    },
    rightNow: null, cash: null, pay: payRows, returns: null, areas: null,
  };
  if (!bosta) return board;

  const unmatched = buildDelivery(w, range).unmatched?.length ?? 0;
  board.rightNow = [
    { key: "not-picked-up", label: "Not picked up yet", value: Math.max(0, reached("Created") - reached("Picked up")), waitsOnYou: true },
    { key: "unmatched", label: "Not linked to an order", value: unmatched, waitsOnYou: true },
    { key: "on-the-way", label: "On the way", value: onTheWay, waitsOnYou: false },
    { key: "out-for-delivery", label: "Out for delivery", value: Math.max(0, reached("Out for delivery") - settled.length), waitsOnYou: false },
  ];
  // Cash on delivery: on the road, collected and not paid out yet (delivered in the last 3 days), and paid out. Sample figures from the same orders as the rest of the demo.
  const cod = live.filter((o) => o.gateway === "cod");
  const deliveredAt = (o: DemoOrder) => shipmentEvents(w, o).find((x) => x.step === "Delivered")?.date ?? null;
  const sum = (list: DemoOrder[]) => list.reduce((s, o) => s + o.total, 0);
  const road = sum(cod.filter((o) => o.delivery === "in-transit"));
  const collected = cod.filter((o) => o.delivery === "delivered");
  const unpaid = sum(collected.filter((o) => { const d = deliveredAt(o); return d !== null && d > addDays(w.today, -3); }));
  const paidOut = sum(collected) - unpaid;
  board.cash = {
    onTheRoad: buildMetric({ value: road, previous: null, goodWhen: "up", sources: ["BOSTA"] }),
    collectedNotPaid: buildMetric({ value: unpaid, previous: null, goodWhen: "up", sources: ["BOSTA"] }),
    paidOut: buildMetric({ value: paidOut, previous: null, goodWhen: "up", sources: ["BOSTA"] }),
  };
  const groupRate = (r: Range, key: (o: DemoOrder) => string[]) => {
    const map = new Map<string, DemoOrder[]>();
    for (const o of shipped(r)) for (const k of key(o)) map.set(k, [...(map.get(k) ?? []), o]);
    return map;
  };
  const rate = (list: DemoOrder[] | undefined) => (list && list.length > 0 ? Math.round((list.filter((o) => o.delivery !== "delivered").length / list.length) * 1000) / 10 : null);
  const byRegion = groupRate(range, (o) => [regionOf(o.customer)]), byRegionPrev = groupRate(prevRange, (o) => [regionOf(o.customer)]);
  const title = (o: DemoOrder) => [...new Set(o.lines.map((l) => w.products.find((p) => p.id === l.productId)!.title))];
  const byProduct = groupRate(range, title), byProductPrev = groupRate(prevRange, title);
  const rows = (now: Map<string, DemoOrder[]>, before: Map<string, DemoOrder[]>) => [...now.entries()]
    .map(([label, list]) => ({ key: label, label, rate: buildMetric({ value: rate(list), previous: rate(before.get(label)), goodWhen: "down", sources: ["BOSTA"] }), n: list.length }))
    .sort((a, b) => (b.rate.value ?? 0) - (a.rate.value ?? 0)).map(({ n: _n, ...r }) => r);
  const lost = refusedLossesOf(w, range);
  board.returns = {
    returned: buildMetric({ value: refused + returned, previous: null, goodWhen: "down", sources: ["BOSTA"] }),
    costPerReturn: buildMetric({ value: refused + returned > 0 ? Math.round(lost / (refused + returned)) : null, previous: null, goodWhen: "down", sources: ["BOSTA"] }),
    byProduct: rows(byProduct, byProductPrev),
  };
  board.areas = rows(byRegion, byRegionPrev);
  return board;
}
