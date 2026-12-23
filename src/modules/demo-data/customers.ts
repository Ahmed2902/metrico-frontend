/* Aggregate customer analytics. Customers are anonymous keys; nothing here names, locates or contacts a person. */
import { adSpendOf, contributionOf, inRange, netProfitOf, recognised } from "./aggregate";
import { build as buildMetric, previousRange } from "./home-metrics";
import { eachDay } from "./world";
import type { CustomersBoard, CustomersData, Num, Range } from "./types";
import type { DemoOrder, DemoWorld } from "./world";

const ratio = (n: number, d: number): Num => (d > 0 ? { kind: "number", value: n / d } : { kind: "unknown" });
const net = (o: DemoOrder) => o.subtotal - o.discount;
const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const CHANNEL_NAME: Record<string, string> = { meta: "Meta", tiktok: "TikTok", google: "Google Ads", organic: "Organic", direct: "Direct" };
export const COHORT_MONTHS = 13;

export function buildCustomers(w: DemoWorld, range: Range, revenueKind: "assumed" | "courier-confirmed"): CustomersData {
  const live = w.orders.filter((o) => !o.cancelled);
  const history = new Map<string, DemoOrder[]>();
  for (const o of live) { const list = history.get(o.customer) ?? []; list.push(o); history.set(o.customer, list); }
  const firstOf = (c: string) => history.get(c)![0]!;
  const orders = live.filter((o) => inRange(o.date, range));
  const customers = new Set(orders.map((o) => o.customer));
  const isNew = (c: string) => firstOf(c).date >= range.from;
  const newSet = new Set([...customers].filter(isNew));
  const returningCount = customers.size - newSet.size;
  const ordersFromNew = orders.filter((o) => newSet.has(o.customer)).length;
  const repeaters = [...customers].filter((c) => orders.filter((o) => o.customer === c).length > 1).length;

  // Revenue follows the courier rule (recognised orders), split by whether the customer's first order is in the period.
  const rec = recognised(w, range);
  const rev = (list: DemoOrder[]) => list.reduce((s, o) => s + net(o) - o.refund, 0);
  const revNew = rev(rec.filter((o) => newSet.has(o.customer)));
  const revReturning = rev(rec.filter((o) => !newSet.has(o.customer)));
  const aov = (list: DemoOrder[]) => (list.length ? Math.round(list.reduce((s, o) => s + net(o), 0) / list.length) : null);
  const aovNew = aov(orders.filter((o) => newSet.has(o.customer)));
  const aovReturning = aov(orders.filter((o) => !newSet.has(o.customer)));

  // Average days from first to second order, for customers whose second order falls in the period.
  const gaps: number[] = [];
  for (const [, list] of history) if (list.length > 1 && inRange(list[1]!.date, range)) gaps.push(dayNumber(list[1]!.date) - dayNumber(list[0]!.date));
  const daysToSecondOrder: Num = gaps.length ? { kind: "number", value: Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10 } : { kind: "unknown" };

  // Monthly cohorts, months 0 to 12. A month that has not happened yet is null, never 0.
  const now = monthIndex(w.today);
  const cohortMap = new Map<number, { customers: string[] }>();
  for (const [c, list] of history) { const idx = monthIndex(list[0]!.date); const e = cohortMap.get(idx) ?? { customers: [] }; e.customers.push(c); cohortMap.set(idx, e); }
  const countsRevenue = (o: DemoOrder) => (w.scenario === "bosta" ? o.delivery === "delivered" : true);
  const cohortTable = [...cohortMap.entries()].sort((a, b) => a[0] - b[0]).map(([idx, { customers: members }]) => {
    const months = Array.from({ length: COHORT_MONTHS }, (_, k) => {
      if (idx + k > now) return null;
      let active = 0;
      let revenue = 0;
      for (const c of members) {
        const mine = history.get(c)!;
        if (mine.some((o) => monthIndex(o.date) === idx + k)) active += 1;
        revenue += mine.filter((o) => monthIndex(o.date) <= idx + k && countsRevenue(o)).reduce((s, o) => s + net(o) - o.refund, 0);
      }
      return { retentionPct: active / members.length, ltv: Math.round(revenue / members.length) };
    });
    const year = Math.floor(idx / 12);
    return { cohort: `${year}-${String((idx % 12) + 1).padStart(2, "0")}`, size: members.length, months };
  });

  // Breakdowns of customers whose first order is in the period.
  type Group = { customers: Set<string>; orders: DemoOrder[] };
  const groupBy = (key: (first: DemoOrder) => string) => {
    const groups = new Map<string, Group>();
    for (const c of newSet) {
      const k = key(firstOf(c));
      const g = groups.get(k) ?? { customers: new Set<string>(), orders: [] };
      g.customers.add(c);
      g.orders.push(...orders.filter((o) => o.customer === c));
      groups.set(k, g);
    }
    return [...groups.entries()].map(([label, g]) => ({
      label,
      customers: g.customers.size,
      revenue: rev(g.orders.filter((o) => countsRevenue(o))),
      aov: aov(g.orders),
      repeatRatePct: ratio([...g.customers].filter((c) => g.orders.filter((o) => o.customer === c).length > 1).length, g.customers.size),
    })).sort((a, b) => b.customers - a.customers);
  };
  const productTitle = (id: string) => w.products.find((p) => p.id === id)?.title ?? id;

  return {
    newCustomers: newSet.size, returningCustomers: returningCount,
    ordersFromNew, ordersFromReturning: orders.length - ordersFromNew,
    repeatRatePct: ratio(returningCount + repeaters, customers.size),
    aov: orders.length ? Math.round(orders.reduce((s, o) => s + net(o), 0) / orders.length) : 0,
    cohorts: cohortTable.map((c) => ({ cohort: c.cohort, size: c.size, revenuePerCustomer: c.months.filter(Boolean).at(-1)?.ltv ?? 0 })),
    revenueNew: { kind: revenueKind, value: revNew },
    revenueReturning: { kind: revenueKind, value: revReturning },
    aovNew: aovNew === null ? { kind: "unknown" } : { kind: "number", value: aovNew, source: "shopify" },
    aovReturning: aovReturning === null ? { kind: "unknown" } : { kind: "number", value: aovReturning, source: "shopify" },
    daysToSecondOrder,
    revenueLabel: revenueKind === "assumed" ? "Assumed revenue (no courier connected)" : "Courier-confirmed revenue (Bosta)",
    cohortTable,
    byChannel: groupBy((o) => CHANNEL_NAME[o.source] ?? o.source).map((g) => ({ ...g, attributed: g.label !== "Organic" && g.label !== "Direct" })),
    byProduct: groupBy((o) => productTitle(o.lines[0]!.productId)),
  };
}


/* Value against cost, sales per customer, new against returning and the buy-again cohorts, in the shared metric shape. Aggregates only. The previous period is the same number
   of days before the range; a period with no customers is null, never 0. */
export function buildCustomersBoard(w: DemoWorld, range: Range, data: CustomersData): CustomersBoard {
  const live = w.orders.filter((o) => !o.cancelled);
  const firstDate = new Map<string, string>();
  for (const o of live) { const d = firstDate.get(o.customer); if (d === undefined || o.date < d) firstDate.set(o.customer, o.date); }
  const prevRange = previousRange(range);
  const stats = (r: Range) => {
    const orders = live.filter((o) => inRange(o.date, r));
    const customers = new Set(orders.map((o) => o.customer));
    const fresh = new Set([...customers].filter((c) => firstDate.get(c)! >= r.from));
    const rec = recognised(w, r);
    const sales = (list: DemoOrder[]) => list.reduce((t, o) => t + net(o) - o.refund, 0);
    const repeat = [...customers].filter((c) => orders.filter((o) => o.customer === c).length > 1).length;
    return { orders, customers, fresh, rec, sales, repeat, revenue: sales(rec), profit: netProfitOf(w, r), beforeAds: contributionOf(w, r) + adSpendOf(w, r), ads: adSpendOf(w, r) };
  };
  const cur = stats(range), prev = stats(prevRange);
  const hasPrev = prev.customers.size > 0;
  const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
  const val = (n: number | null) => (n === null ? null : round(n));
  const profitPer = (s: ReturnType<typeof stats>) => (s.customers.size > 0 ? s.profit / s.customers.size : null);
  const cacOf = (s: ReturnType<typeof stats>) => (s.fresh.size > 0 && s.ads > 0 ? s.ads / s.fresh.size : null);
  const contributionPer = (s: ReturnType<typeof stats>) => (s.customers.size > 0 ? s.beforeAds / s.customers.size : null);
  const ratioOf = (s: ReturnType<typeof stats>) => { const p = contributionPer(s), c = cacOf(s); return p !== null && c !== null && c > 0 ? p / c : null; };
  const m = (value: number | null, previous: number | null, goodWhen: "up" | "down" = "up", sources: string[] = ["SHOPIFY"], dates?: string[], series?: { current: (number | null)[]; previous: (number | null)[] }) =>
    buildMetric({ value: val(value), previous: hasPrev ? val(previous) : null, goodWhen, sources, ...(series ? { dates, previousDates: eachDay(prevRange.from, prevRange.to), series } : {}) });
  const dates = eachDay(range.from, range.to);
  const daily = (r: Range, wantNew: boolean) => eachDay(r.from, r.to).map((d) => {
    const day = recognised(w, { from: d, to: d }).filter((o) => (firstDate.get(o.customer)! >= r.from) === wantNew);
    return day.length ? day.reduce((t, o) => t + net(o) - o.refund, 0) : null;
  });
  const salesBy = (s: ReturnType<typeof stats>, wantNew: boolean) => s.sales(s.rec.filter((o) => s.fresh.has(o.customer) === wantNew));
  // By first-order month: the cohort size and the share who ordered again.
  const orderCount = new Map<string, number>();
  for (const o of live) orderCount.set(o.customer, (orderCount.get(o.customer) ?? 0) + 1);
  const byMonth = new Map<string, string[]>();
  for (const [c, d] of firstDate) { const key = d.slice(0, 7); byMonth.set(key, [...(byMonth.get(key) ?? []), c]); }
  const cohorts = [...byMonth.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([cohort, members]) => ({ cohort, size: members.length, boughtAgain: buildMetric({ value: round((members.filter((c) => (orderCount.get(c) ?? 0) > 1).length / members.length) * 100, 1), previous: null, goodWhen: "up" as const, sources: ["SHOPIFY"] }) }));
  const once = cur.customers.size - cur.repeat;
  const known = w.products.filter((p) => p.cost !== null).length;
  const countRows = [{ key: "once", label: "Ordered once", customers: once, share: cur.customers.size ? round((once / cur.customers.size) * 100, 1) : 0 }, { key: "twice", label: "Ordered 2 or more times", customers: cur.repeat, share: cur.customers.size ? round((cur.repeat / cur.customers.size) * 100, 1) : 0 }];
  return {
    value: {
      contributionPerCustomer: m(contributionPer(cur), contributionPer(prev), "up", ["SHOPIFY", "MANUAL"]),
      costedOrders: null,
      profitPerCustomer: m(profitPer(cur), profitPer(prev), "up", ["SHOPIFY", "META", "TIKTOK", "GOOGLE_ADS", "MANUAL"]),
      costPerNewCustomer: m(cacOf(cur), cacOf(prev), "down", ["META", "TIKTOK", "GOOGLE_ADS"]),
      ratio: m(ratioOf(cur), ratioOf(prev), "up", ["SHOPIFY", "META", "TIKTOK", "GOOGLE_ADS", "MANUAL"]),
      coverage: { known, total: w.products.length },
    },
    sales: {
      perCustomer: m(cur.customers.size ? cur.revenue / cur.customers.size : null, prev.customers.size ? prev.revenue / prev.customers.size : null),
      ordersPerCustomer: m(cur.customers.size ? cur.orders.length / cur.customers.size : null, prev.customers.size ? prev.orders.length / prev.customers.size : null),
      repeat: countRows,
    },
    newVsReturning: {
      firstTime: m(cur.fresh.size, prev.fresh.size),
      newSales: m(salesBy(cur, true), salesBy(prev, true), "up", ["SHOPIFY"], dates, { current: daily(range, true), previous: daily(prevRange, true) }),
      returningSales: m(salesBy(cur, false), salesBy(prev, false), "up", ["SHOPIFY"], dates, { current: daily(range, false), previous: daily(prevRange, false) }),
    },
    cohorts: cohorts,
  };
}
