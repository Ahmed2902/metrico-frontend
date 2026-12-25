import type { Request } from "@playwright/test";

/* A profit and loss as the server sends it (contract docs/PROFIT_AND_LOSS.md). The totals are added up here, so the page is checked against a statement that is right. */
type Row = Record<string, unknown>;
const at = "/v1/stores/store_test_1", base = `${at}/business-performance/profit-and-loss`;
export const pnlOn = { [`GET ${at}/feature-flags`]: { json: { flags: { "profit-and-loss": true, expenses: true } } } };
type Part = [key: string, label: string, section: string, sign: 1 | -1, now: number, before: number, over?: Row];
const PARTS: Part[] = [
  ["grossSales", "Gross sales", "SALES", 1, 100_000, 92_000], ["discounts", "Discounts", "SALES", -1, 8000, 9500], ["refunds", "Refunds", "SALES", -1, 6000, 4000],
  ["productCosts", "Product costs", "PRODUCT", -1, 34_000, 31_000],
  ["shippingCharged", "Shipping customers paid", "ORDERS", 1, 5000, 4600], ["shippingCost", "Shipping cost", "ORDERS", -1, 7500, 6900], ["paymentFees", "Payment fees", "ORDERS", -1, 1200, 1100], ["returnLosses", "Return losses", "ORDERS", -1, 800, 0], ["otherOrderCosts", "Other order costs", "ORDERS", -1, 500, 500],
  ["ads:META", "Meta", "ADS", -1, 15_000, 18_000, { id: "META" }], ["ads:TIKTOK", "TikTok", "ADS", -1, 4000, 0, { id: "TIKTOK" }],
  ["expense:g-sal", "Salaries", "EXPENSES", -1, 10_000, 10_000, { id: "g-sal", category: "OPERATIONS" }], ["expense:g-rent", "Rent", "EXPENSES", -1, 5000, 5000, { id: "g-rent", category: "OPERATIONS" }], ["expense:g-soft", "Software", "EXPENSES", -1, 1000, 1000, { id: "g-soft", category: "MARKETING" }],
];
const TOTALS: [after: string, key: string, label: string][] = [["refunds", "netSales", "Net sales"], ["productCosts", "grossProfit", "Gross profit"], ["otherOrderCosts", "profitBeforeAds", "Profit before ads"], ["ads:TIKTOK", "profitAfterAds", "Profit after ads"], ["expense:g-soft", "netProfit", "Net profit"]];
const change = (now: number | null, before: number | null) => ({ change: now === null || before === null ? null : now - before, changePercent: now === null || before === null || before <= 0 ? null : Math.round(((now - before) / before) * 1000) / 10 });

/** `miss` makes a line not fully known; every total under it is then null and names it. */
export function statement({ month = "2026-03", miss = {}, scale = 1, noBefore = false }: { month?: string; miss?: Record<string, { known: number; missing: Row[] }>; scale?: number; noBefore?: boolean } = {}, over: Row = {}) {
  const lines: Row[] = [], missing: Row[] = [];
  let now: number | null = 0, before: number | null = 0;
  for (const [key, label, section, sign, a, b, extra] of PARTS) {
    const m = miss[key], amount = m ? null : a * scale, previous = noBefore ? null : b;
    now = now === null || amount === null ? null : now + sign * amount; before = previous === null ? null : before! + sign * previous;
    if (m) missing.push(...m.missing);
    lines.push({ key, label, section, kind: "LINE", sign, id: null, amount, knownAmount: m ? m.known : amount, state: m ? (m.known ? "PARTIAL" : "UNKNOWN") : "KNOWN", previous, previousState: noBefore ? "NONE" : "KNOWN", ...change(amount, previous), missing: m?.missing ?? [], notes: [], category: null, hasDetail: true, ...extra });
    const total = TOTALS.find(([after]) => after === key);
    if (total) lines.push({ key: total[1], label: total[2], section, kind: "TOTAL", sign: 0, id: null, amount: now, knownAmount: now ?? 99_999, state: now === null ? "PARTIAL" : "KNOWN", previous: before, previousState: noBefore ? "NONE" : "KNOWN", ...change(now, before), missing: [...missing], notes: [], category: null, hasDetail: false });
  }
  lines.push({ key: "taxCollected", label: "VAT collected from customers", section: "OUTSIDE", kind: "INFO", sign: 0, id: null, amount: null, knownAmount: 0, state: "UNKNOWN", previous: null, previousState: "UNKNOWN", ...change(null, null), missing: [{ code: "TAX_NOT_READ", count: null, fixPath: null }], notes: [], category: null, hasDetail: false });
  lines.push({ key: "cashOnly", label: "Loans and owner withdrawals", section: "OUTSIDE", kind: "INFO", sign: 0, id: null, amount: 3000, knownAmount: 3000, state: "KNOWN", previous: 3000, previousState: "KNOWN", ...change(3000, 3000), missing: [], notes: [], category: null, hasDetail: false });
  const last = (m: string) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).toISOString().slice(0, 10), prev = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 2, 1)).toISOString().slice(0, 7);
  const open = month === "2026-04", to = open ? "2026-04-15" : last(month);
  return {
    month, currency: "EGP", timezone: "Africa/Cairo", firstMonth: "2026-01", currentMonth: "2026-04", range: { from: `${month}-01`, to }, complete: !open, previousRange: { from: `${prev}-01`, to: open ? `${prev}-15` : last(prev) },
    revenue: { basis: "ORDER_PLACED", assumed: true, note: "Sales are assumed at order creation, because no courier is connected." }, orders: { counted: 412, cancelled: 9, otherCurrency: 0 },
    versions: { contract: 1 }, lines, dataQuality: [], ...over,
  };
}
const DETAIL: Record<string, Row> = {
  "expense:g-sal": { by: "expense", rows: [{ id: "e1", label: "Mona, packing", amount: 6000, state: "KNOWN", days: 31 }, { id: "e2", label: "Omar, photos", amount: 4000, state: "KNOWN", days: 20 }], total: 10_000 },
  refunds: { by: "day", rows: [{ id: "2026-03-09", label: "2026-03-09", amount: 4500.5, state: "KNOWN" }, { id: "2026-03-02", label: "2026-03-02", amount: 1499.5, state: "KNOWN" }], total: 6000 },
};
export function pnlServer({ of = (month: string) => statement({ month }) as Row, label = {} as Row } = {}) {
  const asked: string[] = [], routes: Record<string, unknown> = {
    ...pnlOn,
    [`GET ${base}`]: (r: Request) => {
      const month = new URL(r.url()).searchParams.get("month"); asked.push(month ?? "now");
      return month && (month < "2026-01" || month > "2026-04") ? { status: 400, json: { error: { code: "PROFIT_AND_LOSS_BAD_MONTH", message: "Choose another month." } } } : { json: { ...of(month ?? "2026-04"), ...label } };
    },
    [`GET ${at}/exports/profit-and-loss`]: { headers: { "content-disposition": 'attachment; filename="profit-and-loss-2026-03.csv"', "access-control-expose-headers": "content-disposition" }, json: "key,label" },
  };
  for (const [key, d] of Object.entries(DETAIL)) for (const k of [key, encodeURIComponent(key)]) routes[`GET ${base}/lines/${k}`] = (r: Request) => ({ json: { key, month: new URL(r.url()).searchParams.get("month"), currency: "EGP", ...d, ...label } });
  return { routes, asked };
}
