import { adSpendOf, ordersIn, recognised } from "./aggregate";
import type { Num, ProductDetailData, ProductRow, Range, Scenario } from "./types";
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

  return w.products.map((p) => {
    let units = 0;
    let netRevenue = 0;
    for (const o of rec) for (const l of lineWeights(w, o)) if (l.productId === p.id) { units += l.qty; netRevenue += l.share * (o.subtotal - o.discount - o.refund); }
    netRevenue = Math.round(netRevenue);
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
