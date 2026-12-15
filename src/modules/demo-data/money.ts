import { adSpendOf, costLines, courierFeesOf, discountsOf, grossSalesOf, inRange, ordersIn, recognised, refundsOf, refusedLossesOf, revenueOf, shippingChargedOf } from "./aggregate";
import type { CostLine, Granularity, MoneyRow, Num, Range, RevenueStateKey, WaterfallStep } from "./types";
import { addDays, eachDay, unitCostForTotals, type DemoWorld } from "./world";

const sumOf = (lines: CostLine[], category: CostLine["category"]) => lines.filter((l) => l.category === category).reduce((s, l) => s + l.amount, 0);
const asNum = (value: number, source?: "shopify" | "bosta" | "manual" | "estimated"): Num => ({ kind: "number", value, source });
const SOURCE_RANK = ["estimated", "manual", "bosta", "shopify"] as const;

/** One row of the day, week or month table. Built from the same functions as the waterfall, so every split adds up exactly. */
export function moneyRowFor(w: DemoWorld, range: Range, label: string): MoneyRow {
  const lines = costLines(w, range);
  const gross = grossSalesOf(w, range);
  const discounts = discountsOf(w, range);
  const refunds = refundsOf(w, range);
  const net = revenueOf(w, range);
  const cogs = sumOf(lines, "COGS");
  const adSpend = sumOf(lines, "Marketing");
  const shipping = sumOf(lines, "Shipping");
  const paymentFees = sumOf(lines, "Payment fees");
  const fixed = sumOf(lines, "Operations");
  const other = sumOf(lines, "Other");
  return { label, from: range.from, to: range.to, gross, discounts, refunds, net, cogs, adSpend, shipping, paymentFees, fixed, other, profit: net - cogs - adSpend - shipping - paymentFees - fixed - other };
}

export function buckets(range: Range, granularity: Granularity): { label: string; range: Range }[] {
  const days = eachDay(range.from, range.to);
  if (granularity === "day") return days.map((d) => ({ label: d, range: { from: d, to: d } }));
  const key = (d: string) => {
    if (granularity === "month") return d.slice(0, 7);
    const date = new Date(`${d}T00:00:00Z`);
    const monday = addDays(d, -((date.getUTCDay() + 6) % 7));
    return `Week of ${monday}`;
  };
  const out: { label: string; range: Range }[] = [];
  for (const d of days) {
    const k = key(d);
    const last = out[out.length - 1];
    if (last && last.label === k) last.range.to = d; else out.push({ label: k, range: { from: d, to: d } });
  }
  return out;
}

export function buildMoneyTable(w: DemoWorld, range: Range, granularity: Granularity): MoneyRow[] {
  return buckets(range, granularity).map((b) => moneyRowFor(w, b.range, b.label));
}

export function buildWaterfall(w: DemoWorld, range: Range, revenue: Num, basis: "ORDER_PLACED" | "DELIVERED" = w.scenario === "bosta" ? "DELIVERED" : "ORDER_PLACED"): WaterfallStep[] {
  const lines = costLines(w, range);
  const bosta = w.scenario === "bosta";
  const cogsLines = lines.filter((l) => l.category === "COGS");
  const LABEL = { shopify: "Shopify", bosta: "Bosta", manual: "Manual", estimated: "Estimated" } as const;
  /** One source when every line shares it; otherwise the list of sources, so a mixed line never claims a single one. */
  const sourceOf = (cat: CostLine["category"]): { source: WaterfallStep["source"]; sourceLabel?: string } => {
    const sources = [...new Set(lines.filter((l) => l.category === cat).map((l) => l.source))];
    const reported = cat === "Payment fees" ? lines.find((l) => l.category === cat && l.sourceLabel)?.sourceLabel : undefined;
    if (reported && sources.length === 1) return { source: null, sourceLabel: reported };
    return sources.length === 1 ? { source: sources[0] ?? null } : { source: null, sourceLabel: sources.map((x) => (x ? LABEL[x] : "")).filter(Boolean).join(", ") };
  };
  const known = (cat: CostLine["category"], skip?: (l: CostLine) => boolean) => lines.filter((l) => l.category === cat && !skip?.(l));
  const net = revenueOf(w, range);
  const shippingLines = known("Shipping", (l) => l.name.includes("refused and returned"));
  const steps: WaterfallStep[] = [
    { id: "gross", label: "Gross sales", kind: "plus", amount: asNum(grossSalesOf(w, range), "shopify"), source: "shopify" },
    { id: "discounts", label: "Discounts", kind: "minus", amount: asNum(discountsOf(w, range), "shopify"), source: "shopify" },
    { id: "refunds", label: "Refunds and returns", kind: "minus", amount: asNum(refundsOf(w, range), "shopify"), source: "shopify" },
    { id: "net", label: bosta ? (basis === "DELIVERED" ? "Net revenue (delivered)" : "Net revenue (ordered)") : "Net revenue (assumed delivered)", kind: "total", amount: { ...revenue, value: net } as Num, source: null },
    {
      id: "cogs", label: "COGS", kind: "minus", amount: asNum(sumOf(lines, "COGS")), ...sourceOf("COGS"),
      children: cogsLines.map((l) => ({ name: l.name, amount: asNum(l.amount, l.source ?? undefined), source: l.source })),
    },
    { id: "ads", label: "Ad spend", kind: "minus", amount: asNum(sumOf(lines, "Marketing")), source: null, sourceLabel: "Meta, TikTok, Google Ads", children: lines.filter((l) => l.category === "Marketing").map((l) => ({ name: l.name, amount: asNum(l.amount), source: null, sourceLabel: l.sourceLabel })) },
    { id: "shipping", label: bosta ? "Shipping (Bosta fees)" : "Shipping (Shopify charge as cost)", kind: "minus", amount: asNum(shippingLines.reduce((s, l) => s + l.amount, 0)), source: bosta ? "bosta" : "shopify" },
    {
      id: "fees", label: "Payment fees", kind: "minus", amount: asNum(sumOf(lines, "Payment fees")), ...sourceOf("Payment fees"),
      children: lines.filter((l) => l.category === "Payment fees").map((l) => ({ name: l.name, amount: asNum(l.amount, l.source ?? undefined), source: l.source })),
    },
    bosta
      ? { id: "refused", label: "Refused and returned orders: lost courier fees", kind: "minus", amount: { kind: "courier-confirmed", value: refusedLossesOf(w, range) }, source: "bosta" }
      : { id: "refused", label: "Refused and returned orders", kind: "info", amount: { kind: "connect-courier" }, source: null },
    { id: "fixed", label: "Fixed monthly costs", kind: "minus", amount: asNum(sumOf(lines, "Operations"), "manual"), source: "manual" },
    { id: "other", label: "One-off expenses", kind: "minus", amount: asNum(sumOf(lines, "Other"), "manual"), source: "manual" },
  ];
  const profit = net - lines.reduce((s, l) => s + l.amount, 0);
  const estimated = lines.some((l) => l.source === "estimated");
  steps.push({ id: "profit", label: "Net profit", kind: "total", amount: { kind: estimated ? "estimated" : "number", value: profit } as Num, source: null });
  return steps;
}

/** Share of recognised orders whose products all have a known Shopify cost. */
export function costCoverage(w: DemoWorld, range: Range): Num {
  const rec = recognised(w, range);
  if (rec.length === 0) return { kind: "unknown" };
  const unknown = new Set(w.products.filter((p) => p.cost === null).map((p) => p.id));
  const covered = rec.filter((o) => !o.lines.some((l) => unknown.has(l.productId))).length;
  return { kind: "number", value: covered / rec.length, source: "shopify" };
}

export function revenueStates(w: DemoWorld, range: Range, revenueKind: "assumed" | "courier-confirmed"): { state: RevenueStateKey; orders: number; amount: Num }[] {
  const all = ordersIn(w, range);
  const net = (o: { subtotal: number; discount: number; refund: number }) => o.subtotal - o.discount - o.refund;
  const sum = (list: typeof all) => list.reduce((s, o) => s + net(o), 0);
  if (w.scenario === "bosta") {
    const delivered = all.filter((o) => o.delivery === "delivered");
    const pending = all.filter((o) => o.delivery === "in-transit");
    const excluded = all.filter((o) => o.delivery === "cancelled" || o.delivery === "refused" || o.delivery === "returned");
    return [
      { state: "DELIVERED", orders: delivered.length, amount: { kind: revenueKind, value: sum(delivered) } },
      { state: "PENDING_UNVERIFIED", orders: pending.length, amount: { kind: "estimated", value: sum(pending) } },
      { state: "EXCLUDED", orders: excluded.length, amount: { kind: "number", value: sum(excluded.filter((o) => o.delivery !== "cancelled")) + 0 } },
    ];
  }
  const assumed = all.filter((o) => !o.cancelled);
  return [
    { state: "ASSUMED", orders: assumed.length, amount: { kind: revenueKind, value: sum(assumed) } },
    { state: "EXCLUDED", orders: all.length - assumed.length, amount: { kind: "number", value: 0 } },
  ];
}

export function expectedByDay(w: DemoWorld, range: Range): { date: string; amount: number }[] {
  return eachDay(range.from, range.to).map((date) => ({ date, amount: ordersIn(w, { from: date, to: date }).filter((o) => !o.cancelled).reduce((s, o) => s + o.subtotal - o.discount - o.refund, 0) }));
}
export { inRange, courierFeesOf, shippingChargedOf, adSpendOf, unitCostForTotals, SOURCE_RANK };
