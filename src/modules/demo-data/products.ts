import { adSpendOf, discountsOf, grossSalesOf, ordersIn, recognised } from "./aggregate";
import { build as buildMetric, previousRange } from "./home-metrics";
import type { Num, ProductChipId, ProductDetailData, ProductRow, ProductsBoard, Range, Scenario } from "./types";
import { addDays, unitCostForTotals, type DemoOrder, type DemoWorld, type Product } from "./world";

const num = (value: number, source?: "shopify" | "bosta" | "manual" | "estimated"): Num => ({ kind: "number", value, source });

function lineWeights(w: DemoWorld, o: DemoOrder) {
  const total = o.lines.reduce((s, l) => s + (w.products.find((p) => p.id === l.productId)!.price * l.qty), 0) || 1;
  return o.lines.map((l) => ({ ...l, share: (w.products.find((p) => p.id === l.productId)!.price * l.qty) / total }));
}

/** Product performance and inventory rows. Net revenue adds up to the Home revenue because it splits each recognised order across its lines. */
export function buildProductRows(w: DemoWorld, scenario: Scenario, range: Range): ProductRow[] {
  const rec = recognised(w, range);
  const all = ordersIn(w, range).filter((o) => !o.cancelled);
  const paid = rec.filter((o) => o.source === "meta" || o.source === "tiktok" || o.source === "google");
  const spend = adSpendOf(w, range);
  const paidValue = (p: Product) => paid.reduce((s, o) => s + lineWeights(w, o).filter((l) => l.productId === p.id).reduce((t, l) => t + l.share * (o.subtotal - o.discount), 0), 0);
  const paidTotal = w.products.reduce((s, p) => s + paidValue(p), 0) || 1;
  const velocityWindow = { from: addDays(range.to, -29), to: range.to };
  const lastRec = recognised(w, velocityWindow);
  const length = Math.max(1, Math.round((Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / 86_400_000) + 1);
  const previous = { from: addDays(range.from, -length), to: addDays(range.from, -1) };
  const prevRec = recognised(w, previous);

  return w.products.map((p) => {
    let units = 0;
    let netRevenue = 0;
    for (const o of rec) for (const l of lineWeights(w, o)) if (l.productId === p.id) { units += l.qty; netRevenue += l.share * (o.subtotal - o.discount - o.refund); }
    netRevenue = Math.round(netRevenue);
    let prevNet = 0, returned = 0;
    for (const o of prevRec) for (const l of lineWeights(w, o)) if (l.productId === p.id) prevNet += l.share * (o.subtotal - o.discount - o.refund);
    for (const o of rec) for (const l of lineWeights(w, o)) if (l.productId === p.id) returned += l.share * o.refund;
    prevNet = Math.round(prevNet);
    const recent = lastRec.reduce((s, o) => s + o.lines.filter((l) => l.productId === p.id).reduce((t, l) => t + l.qty, 0), 0);
    const velocity = recent / 30;
    const known = p.stock !== null;
    const stock: Num = known ? num(p.stock!, "shopify") : { kind: "unknown" };
    const cogs: Num = p.cost === null ? { kind: "unknown" } : num(p.cost * units, "shopify");
    const mapped = Math.round((spend * paidValue(p)) / paidTotal);
    const containing = all.filter((o) => o.lines.some((l) => l.productId === p.id));
    let returnRate: Num;
    if (scenario === "bosta") {
      const settled = containing.filter((o) => ["delivered", "refused", "returned"].includes(o.delivery));
      returnRate = settled.length ? { kind: "courier-confirmed", value: settled.filter((o) => o.delivery === "refused" || o.delivery === "returned").length / settled.length } : { kind: "unknown" };
    } else {
      returnRate = containing.length ? { kind: "number", value: containing.filter((o) => o.refund > 0).length / containing.length, source: "shopify" } : { kind: "unknown" };
    }
    const daysOfCoverValue = known && velocity > 0 ? Math.round(p.stock! / velocity) : null;
    const stockOutDate = daysOfCoverValue === null ? ({ kind: "unknown" } as const) : ({ kind: "estimated", value: addDays(range.to, daysOfCoverValue) } as const);
    return {
      id: p.id, title: p.title, unitsSold: units, revenue: units * p.price,
      revenuePrevious: prevNet > 0 ? num(prevNet, "shopify") : { kind: "unknown" },
      returnsValue: num(Math.round(returned), "shopify"),
      breakEvenRoas: p.cost === null || netRevenue - p.cost * units <= 0 ? { kind: "unknown" } : { kind: "estimated", value: Number((netRevenue / (netRevenue - p.cost * units)).toFixed(2)) },
      netRevenue: num(netRevenue, "shopify"),
      unitCost: p.cost === null ? { kind: "unknown" } : num(p.cost, "shopify"),
      cogs,
      contribution: p.cost === null ? { kind: "unknown" } : num(netRevenue - (cogs.kind === "number" ? cogs.value! : 0) - mapped),
      mappedAdSpend: { kind: "estimated", value: mapped },
      returnRate,
      marginPct: p.cost === null ? { kind: "unknown" } : num((p.price - p.cost) / p.price),
      stock,
      daysOfCover: daysOfCoverValue === null ? { kind: "unknown" } : { kind: "estimated", value: daysOfCoverValue },
      stockOutDate,
      reorderPoint: velocity > 0 ? { kind: "estimated", value: Math.ceil(velocity * (p.leadTimeDays + p.safetyBufferDays)) } : { kind: "unknown" },
      stockValue: known && p.cost !== null ? num(p.stock! * p.cost, "shopify") : { kind: "unknown" },
      dailyUnits: velocity, leadTimeDays: p.leadTimeDays, safetyBufferDays: p.safetyBufferDays,
    };
  });
}

const VARIANT_SETS: Record<string, string[]> = {
  "p-linen-shirt": ["S", "M", "L", "XL"], "p-denim-jacket": ["S", "M", "L"], "p-cotton-tee": ["S", "M", "L", "XL"], "p-sneakers": ["40", "41", "42", "43", "44"],
};

export function buildProductDetail(w: DemoWorld, scenario: Scenario, id: string, range: Range, findingsFor: (id: string) => ProductDetailData["findings"]): ProductDetailData | null {
  const product = buildProductRows(w, scenario, range).find((p) => p.id === id);
  const source = w.products.find((p) => p.id === id);
  if (!product || !source) return null;
  const sizes = VARIANT_SETS[id] ?? ["Default"];
  const weights = sizes.map((_, i) => sizes.length - i + 1);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const variants = sizes.map((title, i) => {
    const share = weights[i]! / weightSum;
    return {
      id: `${id}-${i + 1}`, title, sku: `${id.replace("p-", "").toUpperCase().slice(0, 6)}-${title.toUpperCase()}`,
      stock: source.stock === null ? ({ kind: "unknown" } as Num) : num(Math.round(source.stock * share), "shopify"),
      unitsSold: Math.round(product.unitsSold * share),
    };
  });
  const unit = unitCostForTotals(source);
  const costBreakdown: ProductDetailData["costBreakdown"] = [
    { name: "Product cost", amount: source.cost === null ? { kind: "unknown" } : num(source.cost, "shopify"), source: "shopify" },
    { name: "Packaging", amount: num(Math.round(unit * 0.04), "manual"), source: "manual" },
    { name: "Inbound freight", amount: num(Math.round(unit * 0.06), "manual"), source: "manual" },
    { name: "Payment fee (COD rule)", amount: { kind: "estimated", value: Math.round(source.price * 0.01) }, source: "estimated" },
  ];
  return { product, variants, costBreakdown, findings: findingsFor(id) };
}


const numOf = (n: Num) => (typeof (n as { value?: number | null }).value === "number" ? ((n as { value: number }).value) : null);
const PAID = ["meta", "tiktok", "google"];

/* Summary cards and explorer tags. The previous period is the same number of days before the range. Sales with no campaign tag are not tracked yet. */
export function buildProductsBoard(w: DemoWorld, scenario: Scenario, range: Range, items: ProductRow[]): ProductsBoard {
  const prevRange = previousRange(range);
  const prevItems = buildProductRows(w, scenario, prevRange);
  const prevHas = prevItems.some((p) => p.unitsSold > 0);
  const prevOf = (id: string) => prevItems.find((p) => p.id === id);
  const sumNet = (rows: ProductRow[]) => rows.reduce((t, p) => t + (numOf(p.netRevenue) ?? 0), 0);
  const metric = (value: number | null, previous: number | null, goodWhen: "up" | "down" = "up", sources = ["SHOPIFY"]) => buildMetric({ value, previous: prevHas ? previous : null, goodWhen, sources });
  const ranked = [...items].filter((p) => numOf(p.netRevenue) !== null).sort((a, b) => numOf(b.netRevenue)! - numOf(a.netRevenue)!);

  // Sales from ads by product: paid-source orders whose products have an ad on that channel are matched; the rest do not match any campaign.
  const adProducts = (channel: string) => new Set(w.creatives.filter((c) => c.channel === channel).map((c) => c.productId));
  const paid = recognised(w, range).filter((o) => PAID.includes(o.source));
  const matchedOrders = paid.filter((o) => o.lines.some((l) => adProducts(o.source).has(l.productId)));
  const net = (o: DemoOrder) => o.subtotal - o.discount - o.refund;
  const prevPaid = recognised(w, prevRange).filter((o) => PAID.includes(o.source));
  const prevMatched = prevPaid.filter((o) => o.lines.some((l) => adProducts(o.source).has(l.productId)));
  const byProduct = new Map<string, number>();
  for (const o of matchedOrders) for (const l of o.lines) if (adProducts(o.source).has(l.productId)) byProduct.set(l.productId, (byProduct.get(l.productId) ?? 0) + (net(o) * l.qty) / Math.max(1, o.lines.reduce((s, x) => s + x.qty, 0)));
  const titleOf = (id: string) => w.products.find((p) => p.id === id)?.title ?? id;
  const sumOf = (list: DemoOrder[]) => list.reduce((t, o) => t + net(o), 0);

  const advertised = new Set(w.creatives.map((c) => c.productId));
  const stock = items.filter((p) => advertised.has(p.id) && numOf(p.daysOfCover) !== null).sort((a, b) => numOf(a.daysOfCover)! - numOf(b.daysOfCover)!).slice(0, 5);

  // Discounts: what they cost, and the margin of orders with a discount against those without.
  const margin = (orders: DemoOrder[]) => {
    const revenue = orders.reduce((t, o) => t + net(o), 0);
    const cost = orders.reduce((t, o) => t + o.lines.reduce((s, l) => s + unitCostForTotals(w.products.find((p) => p.id === l.productId)!) * l.qty, 0), 0);
    return revenue > 0 ? Math.round(((revenue - cost) / revenue) * 1000) / 10 : null;
  };
  const recCur = recognised(w, range), recPrev = recognised(w, prevRange);
  const given = discountsOf(w, range), givenPrev = discountsOf(w, prevRange);
  const share = (d: number, g: number) => (g > 0 ? Math.round((d / g) * 1000) / 10 : null);

  const tags: Record<string, ProductChipId[]> = {};
  const counts: Record<ProductChipId, number> = { all: items.length, selling: 0, stalled: 0, low: 0, "high-return": 0 };
  for (const p of items) {
    const t: ProductChipId[] = ["all"];
    if (p.unitsSold > 0 && p.dailyUnits >= 0.2) t.push("selling"); else t.push("stalled");
    const days = numOf(p.daysOfCover); if (days !== null && days < 21) t.push("low");
    const rr = numOf(p.returnRate); if (rr !== null && rr > 0.1) t.push("high-return");
    tags[p.id] = t;
    for (const c of t) if (c !== "all") counts[c] += 1;
  }
  const costKnown = items.filter((p) => p.cogs.kind !== "unknown").length;
  return {
    netSales: metric(sumNet(items), sumNet(prevItems)),
    coverage: { known: costKnown, total: items.length },
    top: ranked.slice(0, 5).map((p) => ({ id: p.id, title: p.title, metric: metric(numOf(p.netRevenue), prevOf(p.id) ? numOf(prevOf(p.id)!.netRevenue) : null) })),
    adSales: {
      matched: metric(sumOf(matchedOrders), sumOf(prevMatched), "up", ["SHOPIFY", "META", "TIKTOK", "GOOGLE_ADS"]),
      mismatched: metric(sumOf(paid) - sumOf(matchedOrders), sumOf(prevPaid) - sumOf(prevMatched), "down", ["SHOPIFY", "META", "TIKTOK", "GOOGLE_ADS"]),
      // Every sample ad link carries its campaign tag.
      noTag: buildMetric({ value: 0, previous: null, goodWhen: "down", sources: ["SHOPIFY"] }),
      byProduct: [...byProduct.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => ({ id, title: titleOf(id), metric: buildMetric({ value: Math.round(v), previous: null, goodWhen: "up", sources: ["SHOPIFY"] }) })),
    },
    advertisedStock: stock.map((p) => ({ id: p.id, title: p.title, daysOfCover: buildMetric({ value: Math.round(numOf(p.daysOfCover)!), previous: null, goodWhen: "up", sources: ["SHOPIFY"] }), adSpend: numOf(p.mappedAdSpend) === null ? buildMetric({ value: null, previous: null, goodWhen: "up", sources: [] }) : buildMetric({ value: Math.round(numOf(p.mappedAdSpend)!), previous: null, goodWhen: "up", sources: ["META", "TIKTOK", "GOOGLE_ADS"] }) })),
    discounts: {
      given: metric(given, givenPrev, "down"),
      shareOfGross: metric(share(given, grossSalesOf(w, range)), share(givenPrev, grossSalesOf(w, prevRange)), "down"),
      marginWith: metric(margin(recCur.filter((o) => o.discount > 0)), margin(recPrev.filter((o) => o.discount > 0)), "up"),
      marginWithout: metric(margin(recCur.filter((o) => o.discount === 0)), margin(recPrev.filter((o) => o.discount === 0)), "up"),
      buyers: null,
    },
    chips: [
      { id: "all", label: "All", count: counts.all }, { id: "selling", label: "Selling", count: counts.selling }, { id: "stalled", label: "Stalled", count: counts.stalled },
      { id: "low", label: "Low or out of stock", count: counts.low }, { id: "high-return", label: "High return rate", count: counts["high-return"] },
    ],
    tags,
  };
}
