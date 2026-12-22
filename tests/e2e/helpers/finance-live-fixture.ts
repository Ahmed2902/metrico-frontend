/* A store's money statement as the server sends it, for four weeks: everything known, two costs not fully known, or a loss. */
type Kind = "known" | "partial" | "loss";
const line = (amount: number | null, over: Record<string, unknown> = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? "UNKNOWN" : "KNOWN", coverage: { known: amount === null ? 0 : 5, total: 5 }, sources: [], notes: [], ...over });

function statement(kind: Kind, scale: number) {
  const n = (v: number) => Math.round(v * scale);
  const partial = kind === "partial", ads = kind === "loss" ? n(6200) : n(1900);
  const contribution = n(9200) + n(600) - n(3400) - n(700) - n(260) - n(180) - n(90);
  const profit = contribution - ads - n(900) - n(150);
  const after = (v: number) => (partial ? line(null, { knownAmount: v, state: "PARTIAL" }) : line(v));
  return {
    orders: n(40),
    revenue: { grossSales: line(n(10000)), discounts: line(n(500)), refunds: line(n(300)), netRevenue: line(n(9200)), shippingCharged: line(n(600)) },
    costs: {
      cogs: partial ? line(null, { knownAmount: n(3100), state: "PARTIAL", coverage: { known: 36, total: 40 }, components: { unit: line(n(3000)), custom: line(n(100)) } }) : line(n(3400), { components: { unit: line(n(3300)), custom: line(n(100)) } }),
      shippingCost: line(n(700), { sources: ["MERCHANT_RULE"] }), paymentFees: partial ? line(null) : line(n(260)), returnLoss: line(n(180)), otherCosts: line(n(90), { byCategory: {} }),
    },
    shippingProfitLoss: line(n(-100)), contributionBeforeAds: after(contribution),
    adSpend: { ...line(ads), byChannel: { META: line(ads), TIKTOK: line(0), GOOGLE_ADS: line(0) } }, contributionAfterAds: after(contribution - ads), fixedCosts: line(n(900)), oneOffExpenses: line(n(150)), netProfit: after(profit),
  };
}
const metric = (value: number | null, over: Record<string, unknown> = {}) => ({ value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous: value === null ? null : value * 0.9, change: value === null ? null : { absolute: value * 0.1, percent: 11.1 }, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null, ...over });

/** As the server adds it up: every cost but returned-parcel loss, and none when one is Unknown. */
const totalOf = (s: ReturnType<typeof statement>) => {
  const all = [s.costs.cogs, s.costs.shippingCost, s.costs.paymentFees, s.costs.otherCosts, s.adSpend, s.fixedCosts, s.oneOffExpenses].map((l) => l.amount);
  return all.some((x) => x === null) ? null : all.reduce<number>((t, x) => t + (x ?? 0), 0);
};

export function financeBody(kind: Kind, groupBy: string) {
  const weeks = [["2026-11-06", "2026-11-12", 0.8], ["2026-11-13", "2026-11-19", 1.1], ["2026-11-20", "2026-11-26", 0.9], ["2026-11-27", "2026-12-05", 1.2]] as const;
  const total = statement(kind, 4);
  const v = (l: { amount: number | null }) => l.amount;
  const down = (value: number | null, share: number | null) => metric(value, { goodWhen: "down", share });
  const pct = (value: number | null) => (value === null ? null : Number(((value / 36800) * 100).toFixed(1)));
  const cost = (l: { amount: number | null }) => down(v(l), pct(v(l)));
  const sum = totalOf(total);
  return {
    range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, groupBy, currency: "EGP",
    courier: { connected: false, mode: "NO_COURIER", refusedOrderLosses: { state: "UNKNOWN", message: "Connect a courier to see this." } },
    orders: { total: 164, cancelled: 4, otherCurrency: 0, counted: 160 },
    buckets: weeks.map(([from, to, s]) => { const b = statement(kind, s); return { from, to, statement: b, totalCosts: totalOf(b) }; }), total, comparison: null, dataQuality: [],
    metrics: {
      netRevenue: metric(36800), cogs: cost(total.costs.cogs), shippingCost: cost(total.costs.shippingCost), paymentFees: cost(total.costs.paymentFees), adSpend: cost(total.adSpend), fixedCosts: cost(total.fixedCosts), oneOffExpenses: cost(total.oneOffExpenses), otherCosts: cost(total.costs.otherCosts), returnLoss: cost(total.costs.returnLoss),
      totalCosts: down(sum, null), totalCostsShareOfSales: down(pct(sum), null), costPerOrder: down(sum === null ? null : sum / 160, null),
      netProfit: metric(v(total.netProfit), { share: pct(v(total.netProfit)) }), orders: metric(160), blendedRoas: metric(4.84), profitPerOrder: metric(null), aov: metric(230),
    },
  };
}
