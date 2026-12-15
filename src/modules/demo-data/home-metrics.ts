import type { Metric, MetricGoodWhen, MetricState } from "@/shared/design-system/kit";
import { adSpendOf, contributionOf, discountsOf, refusedLossesOf, costLines, courierFeesOf, dispatched, netProfitOf, ordersIn, recognised, refundsOf, revenueOf, grossSalesOf } from "./aggregate";
import type { CostBoard, HomeChannels, HomeMetrics, Range } from "./types";
import { addDays, eachDay, type DemoWorld } from "./world";

/* The Home numbers for the demo stores, in the shape the server sends them (backend AHM-315): value, previous, change, goodWhen, a daily series with the previous
   period lined up by day, share, sources and coverage. Built from the same helpers as the rest of the demo, so every figure agrees with Money. Without a courier the
   courier numbers are absent, exactly as the server leaves them out. A previous period with no orders is null, never 0. */

const round = (n: number, digits = 6) => Math.round(n * 10 ** digits) / 10 ** digits;
type Series = { current: (number | null)[]; previous: (number | null)[] } | null;

export function build(input: { value: number | null; previous: number | null; goodWhen: MetricGoodWhen; state?: MetricState; series?: Series; dates?: string[]; previousDates?: string[]; shareOf?: number | null; sources?: string[]; coverage?: { known: number; total: number } | null }): Metric {
  const { value, previous } = input;
  const absolute = value !== null && previous !== null ? round(value - previous) : null;
  return {
    value, knownValue: null, state: value === null ? "UNKNOWN" : (input.state ?? "MEASURED"), previous,
    change: absolute === null ? null : { absolute, percent: previous === 0 ? null : round((absolute / Math.abs(previous as number)) * 100) },
    goodWhen: input.goodWhen,
    series: input.series && input.dates && input.previousDates ? {
      current: input.dates.map((date, i) => ({ date, value: input.series!.current[i] ?? null })),
      previous: input.dates.map((date, i) => ({ date: input.previousDates![i] ?? date, value: input.series!.previous[i] ?? null })),
    } : null,
    share: value !== null && input.shareOf ? round((value / input.shareOf) * 100) : null,
    sources: input.sources ?? [], coverage: input.coverage ?? null,
  };
}

/** The previous period: the same number of days, ending the day before the range starts. */
export function previousRange(range: Range): Range {
  const days = eachDay(range.from, range.to).length;
  return { from: addDays(range.from, -days), to: addDays(range.from, -1) };
}

const sumCategory = (w: DemoWorld, r: Range, category: string) => costLines(w, r).filter((l) => l.category === category).reduce((s, l) => s + l.amount, 0);

/** Courier fees on refused and returned parcels are their own line (return losses), not part of shipping. Without a courier there are none. */
const returnLoss = (w: DemoWorld, r: Range) => (w.scenario === "bosta" ? refusedLossesOf(w, r) : 0);

/** One range's figures, before they are turned into metrics. */
function figures(w: DemoWorld, r: Range) {
  const rec = recognised(w, r);
  const revenue = revenueOf(w, r);
  const adSpend = adSpendOf(w, r);
  const orders = rec.length;
  const netProfit = netProfitOf(w, r);
  const delivered = dispatched(w, r).filter((o) => o.delivery === "delivered");
  const sent = dispatched(w, r);
  return {
    revenue, adSpend, orders, netProfit,
    gross: grossSalesOf(w, r), refunds: refundsOf(w, r),
    cogs: sumCategory(w, r, "COGS"), shipping: sumCategory(w, r, "Shipping") - returnLoss(w, r), fees: sumCategory(w, r, "Payment fees"),
    discounts: discountsOf(w, r), returnLoss: returnLoss(w, r), fixed: sumCategory(w, r, "Operations"), oneOff: sumCategory(w, r, "Other"),
    contribution: contributionOf(w, r),
    units: rec.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.qty, 0), 0),
    deliveredShare: sent.length > 0 ? (delivered.length / sent.length) * 100 : null,
    courierFees: courierFeesOf(w, r),
    cod: ordersIn(w, r).filter((o) => o.gateway === "cod" && o.delivery === "delivered").reduce((s, o) => s + o.total, 0),
  };
}

export function demoHomeMetrics(w: DemoWorld, range: Range): HomeMetrics {
  const prevRange = previousRange(range);
  const dates = eachDay(range.from, range.to);
  const previousDates = eachDay(prevRange.from, prevRange.to);
  const cur = figures(w, range);
  const prev = figures(w, prevRange);
  const daily = dates.map((d) => figures(w, { from: d, to: d }));
  const dailyPrev = previousDates.map((d) => figures(w, { from: d, to: d }));
  const series = (pick: (f: ReturnType<typeof figures>) => number | null): Series => ({ current: daily.map(pick), previous: dailyPrev.map(pick) });
  const bosta = w.scenario === "bosta";
  const hasPrev = prev.orders > 0;
  const prevOr = <T,>(v: T): T | null => (hasPrev ? v : null);
  const common = { dates, previousDates };
  const profitState: MetricState = costLines(w, range).some((l) => l.source === "estimated") ? "ESTIMATED" : "MEASURED";
  const revenueState: MetricState = bosta ? "COURIER_CONFIRMED" : "ASSUMED";
  const ads = ["META", "TIKTOK", "GOOGLE_ADS"];

  const m: HomeMetrics = {
    grossSales: build({ ...common, value: cur.gross, previous: prevOr(prev.gross), goodWhen: "up", sources: ["SHOPIFY"], series: series((f) => f.gross) }),
    discounts: build({ ...common, value: cur.discounts, previous: prevOr(prev.discounts), goodWhen: "down", sources: ["SHOPIFY"], series: series((f) => f.discounts) }),
    refunds: build({ ...common, value: cur.refunds, previous: prevOr(prev.refunds), goodWhen: "down", sources: ["SHOPIFY"], series: series((f) => f.refunds) }),
    netRevenue: build({ ...common, value: cur.revenue, previous: prevOr(prev.revenue), goodWhen: "up", state: revenueState, sources: bosta ? ["SHOPIFY", "BOSTA"] : ["SHOPIFY"], series: series((f) => f.revenue) }),
    cogs: build({ ...common, value: cur.cogs, previous: prevOr(prev.cogs), goodWhen: "down", sources: ["SHOPIFY", "MANUAL"], shareOf: cur.revenue, series: series((f) => f.cogs) }),
    adSpend: build({ ...common, value: cur.adSpend, previous: prevOr(prev.adSpend), goodWhen: "down", sources: ads, shareOf: cur.revenue, series: series((f) => f.adSpend) }),
    shippingCost: build({ ...common, value: cur.shipping, previous: prevOr(prev.shipping), goodWhen: "down", sources: bosta ? ["BOSTA"] : ["SHOPIFY"], shareOf: cur.revenue, series: series((f) => f.shipping) }),
    paymentFees: build({ ...common, value: cur.fees, previous: prevOr(prev.fees), goodWhen: "down", sources: ["SHOPIFY", "MANUAL"], shareOf: cur.revenue, series: series((f) => f.fees) }),
    contributionAfterAds: build({ ...common, value: cur.contribution, previous: prevOr(prev.contribution), goodWhen: "up", state: profitState, sources: ["SHOPIFY", ...ads, ...(bosta ? ["BOSTA"] : []), "MANUAL"], shareOf: cur.revenue, series: series((f) => f.contribution) }),
    fixedCosts: build({ ...common, value: cur.fixed, previous: prevOr(prev.fixed), goodWhen: "down", sources: ["MANUAL"], series: series((f) => f.fixed) }),
    oneOffExpenses: build({ ...common, value: cur.oneOff, previous: prevOr(prev.oneOff), goodWhen: "down", sources: ["MANUAL"], series: series((f) => f.oneOff) }),
    netProfit: build({ ...common, value: cur.netProfit, previous: prevOr(prev.netProfit), goodWhen: "up", state: profitState, sources: ["SHOPIFY", ...ads, "MANUAL"], shareOf: cur.revenue, series: series((f) => f.netProfit) }),
    orders: build({ ...common, value: cur.orders, previous: prevOr(prev.orders), goodWhen: "up", sources: ["SHOPIFY"], series: series((f) => f.orders) }),
    aov: build({ ...common, value: cur.orders > 0 ? cur.revenue / cur.orders : null, previous: hasPrev ? prev.revenue / prev.orders : null, goodWhen: "up", sources: ["SHOPIFY"], series: series((f) => (f.orders > 0 ? f.revenue / f.orders : null)) }),
    profitPerOrder: build({ ...common, value: cur.orders > 0 ? cur.netProfit / cur.orders : null, previous: hasPrev ? prev.netProfit / prev.orders : null, goodWhen: "up", state: profitState, sources: ["SHOPIFY", ...ads, "MANUAL"], series: series((f) => (f.orders > 0 ? f.netProfit / f.orders : null)) }),
    // MER: all sales over all ad spend, whatever the platforms claim.
    blendedRoas: build({ ...common, value: cur.adSpend > 0 ? cur.revenue / cur.adSpend : null, previous: prev.adSpend > 0 ? prev.revenue / prev.adSpend : null, goodWhen: "up", sources: ["SHOPIFY", ...ads], series: series((f) => (f.adSpend > 0 ? f.revenue / f.adSpend : null)) }),
    // ROAS on delivered orders is Unknown unless revenue is counted on delivery, which only a courier can confirm.
    roasOnDelivered: bosta && cur.adSpend > 0
      ? build({ ...common, value: cur.revenue / cur.adSpend, previous: prev.adSpend > 0 ? prev.revenue / prev.adSpend : null, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["SHOPIFY", "BOSTA", ...ads], series: series((f) => (f.adSpend > 0 ? f.revenue / f.adSpend : null)) })
      : build({ value: null, previous: null, goodWhen: "up" }),
  };
  // Return losses are the courier fees on refused and returned parcels, so they exist only with a courier.
  if (bosta) m.returnLoss = build({ ...common, value: cur.returnLoss, previous: prevOr(prev.returnLoss), goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: series((f) => f.returnLoss) });
  if (bosta) {
    // Courier numbers: present only with a courier, with a previous period but no daily series.
    m.codCollected = build({ value: cur.cod, previous: prevOr(prev.cod), goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"] });
    m.deliveredShare = build({ value: cur.deliveredShare === null ? null : round(cur.deliveredShare, 4), previous: prev.deliveredShare === null ? null : round(prev.deliveredShare, 4), goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"], coverage: { known: dispatched(w, range).length, total: ordersIn(w, range).filter((o) => !o.cancelled).length } });
    m.courierFees = build({ value: cur.courierFees, previous: prevOr(prev.courierFees), goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"] });
  }
  return m;
}

/** Sales by channel from the first-party attribution: orders per source, with the orders that have no touch kept apart as Not attributed. The shares are the server's. */
export function demoHomeChannels(w: DemoWorld, range: Range): HomeChannels {
  const orders = ordersIn(w, range).filter((o) => !o.cancelled);
  const NAME: Record<string, string> = { meta: "Facebook", tiktok: "TikTok", google: "Google", organic: "Organic", direct: "Direct" };
  const by = new Map<string, number>();
  for (const o of orders) by.set(o.source, (by.get(o.source) ?? 0) + 1);
  const total = orders.length;
  const items = [...by.entries()].sort((a, b) => b[1] - a[1]).map(([key, n]) => ({ key, label: NAME[key] ?? key, orders: n, share: total ? round((n / total) * 100, 1) : null }));
  return { items, notAttributed: 0 };
}


/** Costs as a share of sales, each part against the previous period, and per order. The parts add up to total costs. */
export function demoCostBoard(w: DemoWorld, range: Range): CostBoard {
  const prevRange = previousRange(range);
  const bosta = w.scenario === "bosta";
  const parts = (r: Range) => {
    const lines = costLines(w, r);
    const sum = (f: (l: (typeof lines)[number]) => boolean) => lines.filter(f).reduce((s, l) => s + l.amount, 0);
    const returnFees = bosta ? refusedLossesOf(w, r) : 0;
    return {
      cogs: sum((l) => l.category === "COGS"), ads: sum((l) => l.category === "Marketing"),
      shipping: sum((l) => l.category === "Shipping") - returnFees, fees: sum((l) => l.category === "Payment fees"),
      other: sum((l) => l.category === "Operations" || l.category === "Other"), returnFees,
      total: lines.reduce((s, l) => s + l.amount, 0), revenue: revenueOf(w, r), orders: recognised(w, r).length,
    };
  };
  const cur = parts(range), prev = parts(prevRange);
  const hasPrev = prev.orders > 0;
  const pv = (n: number) => (hasPrev ? n : null);
  const pct = (n: number, of: number) => (of > 0 ? round((n / of) * 100, 1) : null);
  const per = (n: number, orders: number) => (orders > 0 ? round(n / orders, 2) : null);
  const m = (value: number | null, previous: number | null, sources: string[] = ["SHOPIFY"]) => build({ value, previous, goodWhen: "down", sources });
  const part = (key: string, label: string, value: number, previous: number, sources: string[]) => ({ key, label, metric: m(value, pv(previous), sources), share: pct(value, cur.total) });
  return {
    total: m(cur.total, pv(prev.total), ["SHOPIFY", "MANUAL", ...(bosta ? ["BOSTA"] : [])]),
    shareOfSales: m(pct(cur.total, cur.revenue), hasPrev ? pct(prev.total, prev.revenue) : null),
    parts: [
      part("cogs", "Product cost", cur.cogs, prev.cogs, ["SHOPIFY", "MANUAL"]),
      part("ads", "Ads", cur.ads, prev.ads, ["META", "TIKTOK", "GOOGLE_ADS"]),
      part("shipping", "Shipping", cur.shipping, prev.shipping, bosta ? ["BOSTA"] : ["SHOPIFY"]),
      part("fees", "Payment fees", cur.fees, prev.fees, ["SHOPIFY", "MANUAL"]),
      part("other", "Fixed and one-off", cur.other, prev.other, ["MANUAL"]),
    ],
    returnFees: bosta ? m(cur.returnFees, pv(prev.returnFees), ["BOSTA"]) : null,
    perOrder: {
      total: m(per(cur.total, cur.orders), hasPrev ? per(prev.total, prev.orders) : null),
      parts: [
        { key: "cogs", label: "Product cost", metric: m(per(cur.cogs, cur.orders), hasPrev ? per(prev.cogs, prev.orders) : null) },
        { key: "ads", label: "Ads", metric: m(per(cur.ads, cur.orders), hasPrev ? per(prev.ads, prev.orders) : null) },
        { key: "shipping", label: "Shipping", metric: m(per(cur.shipping + cur.returnFees, cur.orders), hasPrev ? per(prev.shipping + prev.returnFees, prev.orders) : null) },
        { key: "other", label: "Other", metric: m(per(cur.fees + cur.other, cur.orders), hasPrev ? per(prev.fees + prev.other, prev.orders) : null) },
      ],
    },
  };
}
