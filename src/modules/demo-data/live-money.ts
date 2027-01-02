import type { MoneyLine, MoneyResponse, MoneyStatement } from "@/modules/business-performance/money-statement.api";
import { comparisonNoteOf } from "@/shared/filters/compare";
import { gapsOf, withKnownDays } from "@/modules/business-performance/known-days";
import { adFreshness } from "@/modules/business-performance/ad-freshness.model";
import type { MoneyData, MoneyRow, Num, ProfitWhy, WaterfallStep } from "./types";

/* Maps the backend Money in & out statement (AHM-184) onto the shapes the Money screen already renders.
   Rules: amount null means Unknown (never 0), the known part is kept as `atLeast`, coverage is carried through,
   and nothing is converted or invented. */

const known = (line: MoneyLine) => line.state === "KNOWN" && line.amount !== null;
const num = (line: MoneyLine): Num => (known(line) ? { kind: "number", value: line.amount as number } : { kind: "unknown" });
const SOURCE_LABEL: Record<string, string> = { SHOPIFY: "Shopify", META_ADS: "Meta", TIKTOK_ADS: "TikTok", GOOGLE_ADS_ADS: "Google Ads", MERCHANT_RULE: "Merchant rule", SHOPIFY_SHIPPING_CHARGE: "Shopify shipping charge", COURIER: "Courier", MANUAL: "Manual", ACTUAL: "Actual", ESTIMATED: "Estimated", PAYMENT_GATEWAYS: "Reported by Paymob and Kashier", GATEWAY: "Reported by Paymob and Kashier" };
const labelOf = (source: string) => SOURCE_LABEL[source] ?? source.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const sourceText = (line: MoneyLine) => (line.sources.length ? line.sources.map(labelOf).join(", ") : undefined);
const CHANNEL_NAME = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" } as const;

function step(id: string, label: string, kind: WaterfallStep["kind"], line: MoneyLine, children?: WaterfallStep["children"]): WaterfallStep {
  return {
    id, label, kind, amount: num(line), source: null, sourceLabel: sourceText(line),
    atLeast: known(line) ? undefined : line.knownAmount,
    coverage: line.coverage, notes: line.notes.length ? line.notes : undefined,
    children: children && children.length ? children : undefined,
  };
}
/** A line that is known and 0 says nothing, so it is left out. One that is not known stays. */
const says = (line: MoneyLine | undefined): line is MoneyLine => line !== undefined && !(known(line) && line.amount === 0);
const child = (name: string, line: MoneyLine) => ({ name, amount: num(line), source: null, sourceLabel: sourceText(line) });

function waterfallOf(s: MoneyStatement): WaterfallStep[] {
  const r = s.revenue;
  const c = s.costs;
  const ads = (Object.keys(CHANNEL_NAME) as (keyof typeof CHANNEL_NAME)[]).map((k) => child(CHANNEL_NAME[k], s.adSpend.byChannel[k]));
  const otherCategories = Object.entries(c.otherCosts.byCategory ?? {}).map(([name, amount]) => ({ name: labelOf(name), amount: { kind: "number", value: amount } as Num, source: null }));
  return [
    step("gross", "Gross sales", "plus", r.grossSales),
    step("discounts", "Discounts", "minus", r.discounts),
    step("refunds", "Refunds and returns", "minus", r.refunds),
    ...(r.taxInPrices ? [step("vat", "VAT collected from customers", "minus", r.taxInPrices)] : []),
    step("net", "Net revenue", "total", r.netRevenue),
    step("shipping-charged", "Shipping paid by customers", "plus", r.shippingCharged),
    step("cogs", "COGS", "minus", c.cogs, c.cogs.components ? [child("Unit cost", c.cogs.components.unit), child("Custom cost items", c.cogs.components.custom)] : undefined),
    step("ads", "Ad spend", "minus", s.adSpend, ads),
    ...(says(s.adVat) ? [{ ...step("ad-vat", "VAT on ad bills", "minus", s.adVat), sourceLabel: "The rate you gave under Cost settings" }] : []),
    step("shipping", "Shipping cost", "minus", c.shippingCost),
    step("fees", "Payment fees", "minus", c.paymentFees, c.paymentFees.components ? [child("Actual", c.paymentFees.components.actual), ...(c.paymentFees.components.gateway ? [child("Reported by Paymob and Kashier", c.paymentFees.components.gateway)] : []), child("Estimated", c.paymentFees.components.estimated)] : undefined),
    step("return-loss", "Return loss", "minus", c.returnLoss),
    step("other", "Other costs", "minus", c.otherCosts, otherCategories),
    step("fixed", "Fixed monthly costs", "minus", s.fixedCosts),
    step("one-offs", "One-off expenses", "minus", s.oneOffExpenses),
    step("profit", "Net profit", "total", s.netProfit),
  ];
}

export function moneyDataFromResponse(res: MoneyResponse): MoneyData {
  const s = res.total;
  const cov = s.costs.cogs.coverage;
  return {
    revenue: num(s.revenue.netRevenue),
    refunds: s.revenue.refunds.knownAmount,
    vatCollected: s.taxCollected ? { amount: num(s.taxCollected), atLeast: known(s.taxCollected) ? undefined : s.taxCollected.knownAmount } : undefined,
    costs: [],
    netProfit: num(s.netProfit),
    shippingProfitLoss: num(s.shippingProfitLoss),
    shippingSource: s.costs.shippingCost.sources.length ? s.costs.shippingCost.sources.map(labelOf).join(", ") : "Shopify shipping charge",
    waterfall: waterfallOf(s),
    costCoverage: cov && cov.total > 0 ? { kind: "number", value: cov.known / cov.total } : { kind: "unknown" },
    revenueStates: [],
    expectedByDay: [],
    dataQuality: res.dataQuality,
    adFreshness: adFreshness(res),
    to: res.range.to,
    refusedOrdersMessage: res.courier.refusedOrderLosses.message,
    revenueBasis: res.revenueBasis ? { ...res.revenueBasis, orderDate: res.basis?.orderDate ?? "" } : undefined,
    moneyFlow: res.moneyFlow,
    metrics: withKnownDays(res.metrics, res, adFreshness(res)),
    gaps: gapsOf("netProfit", s, res.metrics?.netProfit?.missing),
    currency: res.currency,
    live: true,
  };
}

/** Null from a server that does not say why, or has nothing to say. */
export const whyOf = (res: Pick<MoneyResponse, "comparison"> | null | undefined): ProfitWhy | null => {
  const c = res?.comparison;
  return c?.why?.length ? { from: c.range.from, to: c.range.to, lines: c.why } : null;
};

/** The dates an answer's changes are against, and why there are none. */
export const comparedOf = (res: Pick<MoneyResponse, "comparison" | "dataQuality"> | null | undefined) => ({ comparedWith: res?.comparison?.range ?? null, comparisonNote: comparisonNoteOf(res?.dataQuality) });

const ROW_KEYS = [
  ["gross", (s: MoneyStatement) => s.revenue.grossSales], ["discounts", (s: MoneyStatement) => s.revenue.discounts], ["refunds", (s: MoneyStatement) => s.revenue.refunds],
  ["net", (s: MoneyStatement) => s.revenue.netRevenue], ["cogs", (s: MoneyStatement) => s.costs.cogs], ["adSpend", (s: MoneyStatement) => s.adSpend],
  ["shipping", (s: MoneyStatement) => s.costs.shippingCost], ["paymentFees", (s: MoneyStatement) => s.costs.paymentFees], ["fixed", (s: MoneyStatement) => s.fixedCosts],
  ["other", (s: MoneyStatement) => s.costs.otherCosts], ["oneOff", (s: MoneyStatement) => s.oneOffExpenses], ["profit", (s: MoneyStatement) => s.netProfit],
] as const;

/** The known part of a period's costs, for the graph only, from a server that does not send it yet: the known part of each line of its own total. */
const knownCostsOf = (s: MoneyStatement) => [s.costs.cogs, s.costs.shippingCost, s.costs.paymentFees, s.costs.otherCosts, s.adSpend, s.adVat, s.fixedCosts, s.oneOffExpenses].reduce((sum, l) => sum + (l?.knownAmount ?? 0), 0);

/** Table rows per bucket. A value that is not fully known keeps its known part and is listed in `partial` so the table can say "at least". */
export function moneyRowsFromResponse(res: MoneyResponse): MoneyRow[] {
  const label = (from: string, to: string) => (res.groupBy === "day" ? from : res.groupBy === "week" ? `Week of ${from}` : res.groupBy === "month" ? from.slice(0, 7) : `${from} to ${to}`);
  const none: MoneyLine = { amount: 0, knownAmount: 0, state: "KNOWN", coverage: null, sources: [], notes: [] };
  const keys = [...ROW_KEYS, ...(res.total.revenue.taxInPrices ? [["vat", (x: MoneyStatement) => x.revenue.taxInPrices!] as const] : []), ...(says(res.total.adVat) ? [["adVat", (x: MoneyStatement) => x.adVat ?? none] as const] : [])];
  return res.buckets.map((b) => {
    const row = { label: label(b.from, b.to), from: b.from, to: b.to } as MoneyRow;
    const partial: NonNullable<MoneyRow["partial"]> = [];
    for (const [key, pick] of keys) {
      const line = pick(b.statement);
      (row as unknown as Record<string, number>)[key] = line.knownAmount;
      if (!known(line)) partial.push(key);
    }
    // The server's own total for the period. None when a cost is Unknown, and none from a server that does not send it: never added up here.
    row.costs = b.totalCosts ?? null;
    if (row.costs === null) row.knownCosts = b.knownTotalCosts ?? knownCostsOf(b.statement);
    if (partial.length) row.partial = partial;
    return row;
  });
}
