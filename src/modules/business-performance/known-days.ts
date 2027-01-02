import type { FixLine, Metric, MetricSeries } from "@/shared/design-system/kit";
import { missingView } from "@/modules/profit-and-loss/profit-and-loss.model";
import type { AdFreshness } from "./ad-freshness.model";
import { dayText } from "./ad-freshness.model";
import type { AdProviderKey, MoneyLine, MoneyResponse, MoneyStatement } from "./money-statement.api";

/* A day that is only partly known is drawn with its known part and marked, and the page lists what it lacks. The known part of every line is the server's (`knownAmount`); nothing is added up here. */

type Missing = NonNullable<Metric["missing"]>[number];
const LINE: Record<string, (s: MoneyStatement) => MoneyLine | undefined> = {
  grossSales: (s) => s.revenue.grossSales, refunds: (s) => s.revenue.refunds, discounts: (s) => s.revenue.discounts, taxInPrices: (s) => s.revenue.taxInPrices, netRevenue: (s) => s.revenue.netRevenue, shippingCharged: (s) => s.revenue.shippingCharged,
  cogs: (s) => s.costs.cogs, shippingCost: (s) => s.costs.shippingCost, paymentFees: (s) => s.costs.paymentFees, returnLoss: (s) => s.costs.returnLoss, otherCosts: (s) => s.costs.otherCosts,
  adSpend: (s) => s.adSpend, adVat: (s) => s.adVat, contributionAfterAds: (s) => s.contributionAfterAds, fixedCosts: (s) => s.fixedCosts, oneOffExpenses: (s) => s.oneOffExpenses, netProfit: (s) => s.netProfit,
};
/** Figures that ad spend is part of: a day whose spend is still to come in is not complete for them. */
const WITH_ADS = new Set(["adSpend", "adVat", "contributionAfterAds", "netProfit", "profitPerOrder", "roasOnDelivered", "blendedRoas"]);

/** The metrics with the known part of each day on the days that are not complete. A day nothing is known of stays empty. */
export function withKnownDays(metrics: Record<string, Metric> | undefined, res: Pick<MoneyResponse, "buckets" | "groupBy">, fresh?: Pick<AdFreshness, "knownThrough">): Record<string, Metric> | undefined {
  if (!metrics || res.groupBy !== "day") return metrics;
  const byDay = new Map(res.buckets.map((b) => [b.from, b.statement]));
  const late = (key: string, date: string) => !!fresh?.knownThrough && date > fresh.knownThrough && WITH_ADS.has(key);
  return Object.fromEntries(Object.entries(metrics).map(([key, metric]) => {
    if (!metric.series) return [key, metric];
    const current: MetricSeries["current"] = metric.series.current.map((p) => {
      const day = byDay.get(p.date), line = day && LINE[key]?.(day);
      const known = p.value !== null ? undefined : p.knownValue ?? (line && line.state !== "UNKNOWN" ? line.knownAmount : null);
      return { ...p, ...(known === undefined ? {} : { knownValue: known }), ...(late(key, p.date) ? { incomplete: true } : {}) };
    });
    return [key, { ...metric, series: { ...metric.series, current } }];
  }));
}

const NAME: Record<AdProviderKey, string> = { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" };
/** What each figure is made of, in the order it is listed. */
const SALES = ["netRevenue"], ORDER_COSTS = ["shippingCharged", "cogs", "shippingCost", "paymentFees", "returnLoss", "otherCosts"];
const PARTS: Record<string, string[]> = {
  netProfit: [...SALES, ...ORDER_COSTS, "adSpend", "fixedCosts", "oneOffExpenses"], contributionAfterAds: [...SALES, ...ORDER_COSTS, "adSpend"],
  roasOnDelivered: [...SALES, "adSpend"], blendedRoas: [...SALES, "adSpend"], netRevenue: SALES, adSpend: ["adSpend"],
};
PARTS.profitPerOrder = PARTS.netProfit!;
const CODE: Record<string, string> = { netRevenue: "LINE_NOT_READABLE", shippingCharged: "SHIPPING_CHARGE", cogs: "PRODUCT_COST", shippingCost: "SHIPPING_COST", paymentFees: "PAYMENT_FEE", returnLoss: "RETURN_NOT_CHECKED", otherCosts: "OTHER_COST", fixedCosts: "EXCHANGE_RATE", oneOffExpenses: "EXCHANGE_RATE" };
const LABEL: Record<string, string> = { netRevenue: "Sales", shippingCharged: "Shipping customers paid", cogs: "Product costs", shippingCost: "Shipping costs", paymentFees: "Payment fees", returnLoss: "Return losses", otherCosts: "Other order costs", fixedCosts: "Fixed costs", oneOffExpenses: "One-off expenses" };
const COUNTED: Record<string, string> = { cogs: "products in your orders", shippingCharged: "orders", shippingCost: "orders", paymentFees: "orders" };
const open = (l: MoneyLine | undefined) => !!l && l.state !== "KNOWN";

export type Gaps = { items: FixLine[]; /** Only costs are missing, so a profit drawn from the rest is too high. */ onlyCosts: boolean };

/** What a figure of this period lacks: the server's own list when it sends one, else the lines of its statement that are not fully known. */
export function gapsOf(key: string, total: MoneyStatement | undefined, sent?: Missing[]): Gaps {
  if (sent?.length) return { items: sent.map(missingView).map(({ id, text, fix }) => ({ id, text, fix })), onlyCosts: sent.every((m) => !["LINE_NOT_READABLE", "SHIPPING_CHARGE", "TOO_MANY_ORDERS", "TAX_NOT_READ", "REFUND_WITHOUT_PRODUCT"].includes(m.code)) };
  if (!total) return { items: [], onlyCosts: false };
  const lines = (PARTS[key] ?? [key]).filter((k) => open(LINE[k]?.(total)));
  const items = lines.flatMap((k): FixLine[] => {
    if (k === "adSpend") {
      const channels = (Object.keys(NAME) as AdProviderKey[]).filter((p) => open(total.adSpend.byChannel?.[p]) && total.adSpend.byChannel[p].connection !== "NOT_CONNECTED");
      const fix = { label: "Check your ad accounts", href: "/app/integrations" };
      return channels.length ? channels.map((p) => ({ id: `ads-${p}`, text: `${NAME[p]} ad spend: ${total.adSpend.byChannel[p].state === "UNKNOWN" ? "not known" : "some days are not known"}.`, fix })) : [{ id: "ads", text: "Ad spend: some of it is not known.", fix }];
    }
    // Product costs are counted for each product of an order, the other three for each order.
    const line = LINE[k]!(total)!, what = COUNTED[k], c = (k === "cogs" && total.costs.cogs.components?.unit.coverage) || line.coverage, left = c ? c.total - c.known : 0;
    return [{ id: k, text: `${LABEL[k] ?? k}: ${line.state === "UNKNOWN" ? "not known" : left > 0 && what ? `missing on ${left.toLocaleString("en-US")} of ${c!.total.toLocaleString("en-US")} ${what}` : "some are not known"}.`, fix: missingView({ code: CODE[k]!, count: null, fixPath: null }).fix }];
  });
  return { items, onlyCosts: lines.length > 0 && lines.every((k) => k !== "netRevenue" && k !== "shippingCharged") };
}

/** The days whose ad spend is still to come in, in one sentence. */
export const waitingText = (fresh: Pick<AdFreshness, "knownThrough"> | undefined, near: string) => (fresh?.knownThrough ? `Ad spend after ${dayText(fresh.knownThrough, near)} has not come in yet.` : null);
