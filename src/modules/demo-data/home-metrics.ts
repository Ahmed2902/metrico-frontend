import type { Metric, MetricGoodWhen, MetricState } from "@/shared/design-system/kit";
import { adSpendOf, contributionOf, discountsOf, refusedLossesOf, costLines, courierFeesOf, dispatched, netProfitOf, ordersIn, recognised, refundsOf, revenueOf, grossSalesOf } from "./aggregate";
import type { AdsBoard, AdsBoardView, AdsPlatformKey, Channel, CostBoard, HomeChannels, HomeMetrics, Range } from "./types";
import { addDays, eachDay, type DemoOrder, type DemoWorld } from "./world";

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
    // The value of refused and returned cash-on-delivery parcels: money the store shipped for and will not collect.
    rto: sent.filter((o) => o.gateway === "cod" && o.delivery !== "delivered").reduce((s, o) => s + o.total, 0),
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
    fixedCosts: build({ ...common, value: cur.fixed, previous: prevOr(prev.fixed), goodWhen: "down", sources: ["MANUAL"], shareOf: cur.revenue, series: series((f) => f.fixed) }),
    oneOffExpenses: build({ ...common, value: cur.oneOff, previous: prevOr(prev.oneOff), goodWhen: "down", sources: ["MANUAL"], shareOf: cur.revenue, series: series((f) => f.oneOff) }),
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
  if (bosta) m.returnLoss = build({ ...common, value: cur.returnLoss, previous: prevOr(prev.returnLoss), goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"], shareOf: cur.revenue, series: series((f) => f.returnLoss) });
  if (bosta) {
    // Courier numbers: present only with a courier, with a previous period but no daily series.
    m.codCollected = build({ value: cur.cod, previous: prevOr(prev.cod), goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["BOSTA"] });
    m.rtoExposure = build({ ...common, value: cur.rto, previous: prevOr(prev.rto), goodWhen: "down", state: "COURIER_CONFIRMED", sources: ["BOSTA"], series: series((f) => f.rto) });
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
  const part = (key: string, label: string, value: number, previous: number, sources: string[]) => ({ key, label, metric: m(value, pv(previous), sources), share: pct(value, cur.revenue) });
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


/* Ads in the shared metric shape, one view per platform tab. Each platform reports what it reports: TikTok sends no order value and Google Ads no frequency, so those are
   Unknown metrics ("Not reported by this platform"), never 0. Platform-reported numbers stay apart from Shopify numbers. */
const CH_SOURCE: Record<Channel, string> = { meta: "META", tiktok: "TIKTOK", google: "GOOGLE_ADS" };
const REPORTS_ORDER_VALUE: Record<Channel, boolean> = { meta: true, tiktok: false, google: true };
const REPORTS_FREQUENCY: Record<Channel, boolean> = { meta: true, tiktok: true, google: false };

export function demoAdsBoard(w: DemoWorld, range: Range): AdsBoard {
  const prevRange = previousRange(range);
  const dates = eachDay(range.from, range.to);
  const previousDates = eachDay(prevRange.from, prevRange.to);
  const channelOf = new Map(w.campaigns.map((c) => [c.id, c.channel]));
  const bosta = w.scenario === "bosta";
  const sums = (r: Range, channels: Channel[]) => {
    const days = w.adDays.filter((d) => d.date >= r.from && d.date <= r.to && channels.includes(channelOf.get(d.campaignId)!));
    return { spend: days.reduce((s, d) => s + d.spend, 0), clicks: days.reduce((s, d) => s + d.clicks, 0), impressions: days.reduce((s, d) => s + d.impressions, 0), purchases: days.reduce((s, d) => s + d.purchases, 0), revenue: days.reduce((s, d) => s + d.reportedRevenue, 0) };
  };
  type S = ReturnType<typeof sums>;
  const ratio = (a: number, b: number, k = 1): number | null => (b > 0 ? round((a / b) * k, 4) : null);
  const view = (platform: AdsPlatformKey): AdsBoardView => {
    const channels: Channel[] = platform === "all" ? ["meta", "tiktok", "google"] : [platform];
    const cur = sums(range, channels), prev = sums(prevRange, channels);
    const hasPrev = prev.spend > 0;
    const daily = (pick: (s: S) => number | null): Series => ({ current: dates.map((d) => pick(sums({ from: d, to: d }, channels))), previous: previousDates.map((d) => pick(sums({ from: d, to: d }, channels))) });
    const sources = channels.map((c) => CH_SOURCE[c]);
    const metric = (value: number | null, previous: number | null, goodWhen: MetricGoodWhen, pick?: (s: S) => number | null, extra: string[] = []) =>
      build({ value, previous: hasPrev ? previous : null, goodWhen, sources: [...sources, ...extra], dates, previousDates, series: pick ? daily(pick) : null });
    const notReported = () => build({ value: null, previous: null, goodWhen: "up", sources });
    // Order value is reported by Meta and Google only; an All view uses the platforms that report it.
    const ovChannels = channels.filter((c) => REPORTS_ORDER_VALUE[c]);
    const ov = ovChannels.length ? sums(range, ovChannels) : null, ovPrev = ovChannels.length ? sums(prevRange, ovChannels) : null;
    const fatigued = w.creatives.filter((c) => channels.includes(c.channel) && c.frequency > 3.5).length;
    const freqChannels = channels.filter((c) => REPORTS_FREQUENCY[c]);
    const freqCreatives = w.creatives.filter((c) => freqChannels.includes(c.channel));
    const frequency = freqCreatives.length ? round(freqCreatives.reduce((s, c) => s + c.frequency, 0) / freqCreatives.length, 2) : null;
    // Shopify orders credited to the platform, shown apart from what the platform reports.
    const credited = (r: Range) => ordersIn(w, r).filter((o) => !o.cancelled && channels.includes(o.source as Channel));
    const units = (list: DemoOrder[]) => list.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.qty, 0), 0);
    const cc = credited(range), cp = credited(prevRange);
    const lineSubtotal = (list: DemoOrder[]) => list.reduce((s, o) => s + o.subtotal, 0);
    const perOrder = (list: DemoOrder[], f: (l: DemoOrder[]) => number) => (list.length > 0 ? round(f(list) / list.length, 2) : null);
    const rows = (["meta", "tiktok", "google"] as Channel[]).filter((c) => channels.includes(c)).map((channel) => {
      const a = sums(range, [channel]), b = sums(prevRange, [channel]);
      const reports = REPORTS_ORDER_VALUE[channel];
      const pv = (n: number | null) => (b.spend > 0 ? n : null);
      return {
        channel,
        spend: build({ value: a.spend, previous: b.spend > 0 ? b.spend : null, goodWhen: "down", sources: [CH_SOURCE[channel]] }),
        roas: build({ value: ratio(a.revenue, a.spend), previous: pv(ratio(b.revenue, b.spend)), goodWhen: "up", sources: [CH_SOURCE[channel]] }),
        costPerSale: build({ value: ratio(a.spend, a.purchases), previous: pv(ratio(b.spend, b.purchases)), goodWhen: "down", sources: [CH_SOURCE[channel]] }),
        clickToPurchase: build({ value: ratio(a.purchases, a.clicks, 100), previous: pv(ratio(b.purchases, b.clicks, 100)), goodWhen: "up", sources: [CH_SOURCE[channel]] }),
        orderValue: reports ? build({ value: ratio(a.revenue, a.purchases), previous: pv(ratio(b.revenue, b.purchases)), goodWhen: "up", sources: [CH_SOURCE[channel]] }) : build({ value: null, previous: null, goodWhen: "up", sources: [CH_SOURCE[channel]] }),
      };
    });
    return {
      spend: metric(cur.spend, prev.spend, "down", (s) => s.spend),
      roas: metric(ratio(cur.revenue, cur.spend), ratio(prev.revenue, prev.spend), "up", (s) => ratio(s.revenue, s.spend)),
      roasDelivered: platform === "all" && bosta && cur.spend > 0 ? build({ value: round(revenueOf(w, range) / cur.spend, 4), previous: hasPrev ? round(revenueOf(w, prevRange) / prev.spend, 4) : null, goodWhen: "up", state: "COURIER_CONFIRMED", sources: ["SHOPIFY", "BOSTA", ...sources] }) : null,
      drivers: null,
      tiles: {
        costPerSale: metric(ratio(cur.spend, cur.purchases), ratio(prev.spend, prev.purchases), "down", (s) => ratio(s.spend, s.purchases)),
        costPerClick: metric(ratio(cur.spend, cur.clicks), ratio(prev.spend, prev.clicks), "down", (s) => ratio(s.spend, s.clicks)),
        cpm: metric(ratio(cur.spend, cur.impressions, 1000), ratio(prev.spend, prev.impressions, 1000), "down", (s) => ratio(s.spend, s.impressions, 1000)),
        clickRate: metric(ratio(cur.clicks, cur.impressions, 100), ratio(prev.clicks, prev.impressions, 100), "up", (s) => ratio(s.clicks, s.impressions, 100)),
        clickToPurchase: metric(ratio(cur.purchases, cur.clicks, 100), ratio(prev.purchases, prev.clicks, 100), "up", (s) => ratio(s.purchases, s.clicks, 100)),
        orderValue: ov && ovPrev ? build({ value: ratio(ov.revenue, ov.purchases), previous: hasPrev ? ratio(ovPrev.revenue, ovPrev.purchases) : null, goodWhen: "up", sources: ovChannels.map((c) => CH_SOURCE[c]) }) : notReported(),
      },
      platforms: rows,
      drill: {
        frequency: frequency === null ? notReported() : build({ value: frequency, previous: null, goodWhen: "down", sources: freqChannels.map((c) => CH_SOURCE[c]) }),
        adsAboveFatigue: freqCreatives.length ? build({ value: fatigued, previous: null, goodWhen: "down", sources: freqChannels.map((c) => CH_SOURCE[c]) }) : notReported(),
        // Steps from click to purchase. A platform reports the clicks and the purchases; the steps in between it does not report.
        steps: [
          { key: "clicks", label: "Clicks", value: build({ value: cur.clicks, previous: hasPrev ? prev.clicks : null, goodWhen: "up", sources }) },
          { key: "landing", label: "Landing page views", value: notReported() },
          { key: "cart", label: "Added to cart", value: notReported() },
          { key: "purchases", label: "Purchases", value: build({ value: cur.purchases, previous: hasPrev ? prev.purchases : null, goodWhen: "up", sources }) },
        ],
        unitsPerOrder: cc.length ? build({ value: perOrder(cc, units), previous: cp.length ? perOrder(cp, units) : null, goodWhen: "up", sources: ["SHOPIFY"] }) : notReported(),
        averagePrice: cc.length && units(cc) > 0 ? build({ value: round(lineSubtotal(cc) / units(cc), 2), previous: cp.length && units(cp) > 0 ? round(lineSubtotal(cp) / units(cp), 2) : null, goodWhen: "up", sources: ["SHOPIFY"] }) : notReported(),
        averageDiscount: cc.length ? build({ value: perOrder(cc, (l) => l.reduce((s, o) => s + o.discount, 0)), previous: cp.length ? perOrder(cp, (l) => l.reduce((s, o) => s + o.discount, 0)) : null, goodWhen: "down", sources: ["SHOPIFY"] }) : notReported(),
      },
    };
  };
  return { all: view("all"), meta: view("meta"), tiktok: view("tiktok"), google: view("google") };
}
