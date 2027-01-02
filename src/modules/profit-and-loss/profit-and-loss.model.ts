import { guardMoney } from "@/shared/lib/money-access";
import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { lastDay, monthName, monthOf } from "@/modules/expenses/expenses.model";
import type { LineNote, Missing, PnlLine, ProfitAndLoss } from "./profit-and-loss.api";

/* Words of the profit and loss page. Pure functions. No amount is worked out here: a total, a change and a percentage are shown as they arrive. */

/** One number of decimals for the whole statement, so the columns line up and the lines visibly add up. */
export const decimalsOf = (amounts: (number | null)[]): 0 | 2 => (amounts.some((n) => n !== null && !Number.isInteger(n)) ? 2 : 0);
export const statementDecimals = (lines: Pick<PnlLine, "amount" | "knownAmount" | "previous">[]) => decimalsOf(lines.flatMap((l) => [l.amount, l.knownAmount, l.previous]));
export const amount = guardMoney((n: number, decimals: number) => `${n < 0 ? "-" : ""}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`);

/** A line that misses a part says so. A total never shows its known part: with a cost missing, that would be a profit that is too high. */
export const amountText = (l: Pick<PnlLine, "amount" | "knownAmount" | "state" | "kind">, decimals: number) =>
  l.amount !== null ? amount(l.amount, decimals) : l.kind !== "TOTAL" && l.state === "PARTIAL" && l.knownAmount > 0 ? `At least ${amount(l.knownAmount, decimals)}` : "Unknown";
export const previousText = (l: Pick<PnlLine, "previous" | "previousState">, decimals: number) => (l.previous !== null ? amount(l.previous, decimals) : l.previousState === "NONE" ? "None" : "Unknown");

const signed = (n: number, text: string) => (n > 0 ? `+${text}` : text);
export type Change = { text: string; percent: string | null; tone: "good" | "bad" | "same" };
/** A cost that rises is not good news; a total or a sale that rises is. A line outside the profit is neither. */
export function changeOf(l: Pick<PnlLine, "change" | "changePercent" | "sign" | "kind">, decimals: number): Change | null {
  if (l.change === null) return null;
  const good = l.kind === "INFO" || l.change === 0 ? "same" : (l.change > 0) === (l.sign !== -1) ? "good" : "bad";
  return { text: l.change === 0 ? "No change" : signed(l.change, amount(l.change, decimals)), percent: l.changePercent === null || l.change === 0 ? null : `${signed(l.changePercent, l.changePercent.toLocaleString("en-US", { maximumFractionDigits: 1 }))}%`, tone: good };
}

/* ---- The lines, in the server's order ---- */
const SECTIONS: Record<string, string> = { sales: "Sales", product: "Products", orders: "Orders", ads: "Ads", expenses: "Expenses", outside: "Outside the profit" };
export type Section = { id: string; title: string | null; lines: PnlLine[] };
/** Lines that stand together in the server's order. A section this app does not know keeps its lines, without a title. */
export function sectionsOf(lines: PnlLine[]): Section[] {
  const out: Section[] = [];
  for (const line of lines) {
    const id = line.kind === "INFO" ? "outside" : line.section.toLowerCase(), last = out.at(-1);
    if (last?.id === id) last.lines.push(line); else out.push({ id, title: Object.hasOwn(SECTIONS, id) ? SECTIONS[id]! : null, lines: [line] });
  }
  return out.map((s) => ({ ...s, lines: byCategory(s.lines) }));
}
/** The server sorts expenses by amount, so a category can start twice. Each is named once here, in the order they first appear; what has no category, such as a total, keeps its place. */
function byCategory(lines: PnlLine[]): PnlLine[] {
  const has = lines.filter((l) => l.category), order = [...new Set(has.map((l) => l.category))], sorted = order.flatMap((c) => has.filter((l) => l.category === c));
  return lines.map((l) => (l.category ? sorted.shift()! : l));
}
export const CATEGORY = { OPERATIONS: "Operations", MARKETING: "Marketing", OTHER: "Other" } as const;
/** The name above an expense line when its category starts there. */
export const categoryAbove = (lines: PnlLine[], i: number) => { const c = lines[i]!.category; return c && c !== lines[i - 1]?.category ? CATEGORY[c] : null; };

/* ---- What is missing ---- */
const many = (n: number | null, one: string, more: string, unknown: string) => (n === null ? unknown : `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`);
const MISSING: Record<string, { text: (n: number | null) => string; short: string; fix: string; path: string | null }> = {
  PRODUCT_COST: { text: (n) => `${many(n, "sold unit has", "sold units have", "Some sold units have")} no product cost.`, short: "product costs", fix: "Add product costs", path: "/app/finance?tab=expenses&view=settings" },
  SHIPPING_COST: { text: (n) => `${many(n, "order has", "orders have", "Some orders have")} no shipping cost.`, short: "shipping costs", fix: "Set your shipping cost", path: "/app/settings?tab=shipping" },
  PAYMENT_FEE: { text: (n) => `${many(n, "order has", "orders have", "Some orders have")} no payment fee.`, short: "payment fees", fix: "Set your payment fees", path: "/app/finance?tab=expenses&view=settings" },
  RETURN_NOT_CHECKED: { text: (n) => `${many(n, "returned order has", "returned orders have", "Some returned orders have")} no result yet, so what ${n === 1 ? "it" : "they"} cost you is not known.`, short: "return results", fix: "Check these returns", path: "/app/finance?tab=expenses&view=settings&part=returns" },
  SHIPPING_CHARGE: { text: (n) => `Shopify gave no shipping amount for ${many(n, "order", "orders", "some orders")}.`, short: "shipping customers paid", fix: "Check your Shopify connection", path: "/app/integrations#shopify-integration" },
  OTHER_COST: { text: (n) => `${many(n, "order has", "orders have", "Some orders have")} an extra cost that cannot be worked out.`, short: "other order costs", fix: "Open your costs", path: "/app/finance?tab=expenses&view=settings" },
  REFUND_WITHOUT_PRODUCT: { text: (n) => `${many(n, "refund does", "refunds do", "Some refunds do")} not say which product ${n === 1 ? "it was" : "they were"} for.`, short: "refund details", fix: "Open your orders", path: "/app/orders" },
  LINE_NOT_READABLE: { text: (n) => `${many(n, "order line", "order lines", "Some order lines")} could not be read from Shopify.`, short: "order details", fix: "Check your Shopify connection", path: "/app/integrations#shopify-integration" },
  TAX_NOT_READ: { text: (n) => `The VAT of ${many(n, "order", "orders", "some orders")} is not read yet.`, short: "VAT", fix: "Check your Shopify connection", path: "/app/integrations#shopify-integration" },
  EXCHANGE_RATE: { text: (n) => `${many(n, "expense is", "expenses are", "Some expenses are")} in another currency without an exchange rate yet.`, short: "an exchange rate", fix: "Open your expenses", path: "/app/finance?tab=expenses" },
  ADS_STOPPED: { text: () => "Ad spend has not been read for several days.", short: "ad spend", fix: "Check your ad accounts", path: "/app/integrations" },
  ADS_BEFORE_FIRST_READ: { text: () => "Ad spend of the first days was never read by Metrico.", short: "ad spend", fix: "", path: null },
  ADS_NOT_AVAILABLE: { text: () => "Your plan needs you to choose an ad channel first.", short: "ad spend", fix: "Open your plan", path: "/app/settings?tab=billing" },
  ADS_OTHER_CURRENCY: { text: (n) => `${many(n, "ad account is", "ad accounts are", "Some ad accounts are")} in another currency, and some days have no exchange rate.`, short: "ad spend", fix: "Check your ad accounts", path: "/app/integrations" },
  COURIER_AMOUNT: { text: (n) => `The courier gave no cash amount for ${many(n, "parcel", "parcels", "some parcels")}.`, short: "courier amounts", fix: "", path: null },
  TOO_MANY_ORDERS: { text: () => "This month has more orders than Metrico can add up at once, so no line from your orders is shown.", short: "your orders", fix: "", path: null },
};
/** The ad codes can come once per channel. The server's path says which one. */
const CHANNEL: Record<string, string> = { "#meta-integration": "Meta", "#tiktok-integration": "TikTok", "#google-ads-integration": "Google Ads" };
export type MissingView = { code: string; /** One per code and place to fix it. */ id: string; text: string; short: string; fix: { label: string; href: string } | null };
/** The server's path when it is one of the app's own, else the page we know. A code this app does not know is never shown as a code. */
export function missingView({ code, count, fixPath }: Missing): MissingView {
  const m = Object.hasOwn(MISSING, code) ? MISSING[code]! : { text: () => "Something this line needs is missing.", short: "some details", fix: "See what to do", path: null };
  const href = fixPath && /^\/app\/[^/]/.test(fixPath) ? fixPath : m.path;
  const channel = code.startsWith("ADS_") && href?.includes("#") ? CHANNEL[href.slice(href.indexOf("#"))] : undefined;
  const text = channel ? (code === "ADS_OTHER_CURRENCY" ? `The ${channel} ad account is in another currency, and some days have no exchange rate.` : code === "ADS_BEFORE_FIRST_READ" ? `${channel} spend of the first days was never read by Metrico.` : `${channel} spend has not been read for several days.`) : m.text(count);
  // Days from before a channel was connected cannot be read any more: the path only says which channel it is.
  const canFix = href !== null && code !== "ADS_BEFORE_FIRST_READ";
  return { code, id: `${code} ${fixPath ?? ""}`, text, short: channel ? `${channel} spend` : m.short, fix: canFix ? { label: channel ? `Check ${channel}` : m.fix || "See what to do", href } : null };
}
/** "Missing: product costs and ad spend". */
export function missingWords(missing: Missing[]): string | null {
  const names = [...new Set(missing.map((m) => missingView(m).short))];
  return names.length === 0 ? null : `Missing: ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`}`;
}

/* ---- Notes: true, and the line is still known ---- */
export function noteTexts(l: Pick<PnlLine, "notes">, currency: string, near: string): string[] {
  // A total carries the note of every ad channel: the same sentence is said once.
  return [...new Set(l.notes.flatMap((n) => {
    if (n.code === "RETURNS_NOT_CONFIRMED") return [n.amount == null ? "Some return costs are not confirmed yet, so they are not counted." : `${currency} ${amount(n.amount, decimalsOf([n.amount]))} of return costs is not confirmed yet, so it is not counted.`];
    if (n.code === "ADS_KNOWN_UP_TO" && n.date) return [`Ad spend known up to ${dayText(n.date, near)}.`];
    if (n.code === "RETURNS_BY_SETTING" && n.count) return [`${n.count.toLocaleString("en-US")} returned ${n.count === 1 ? "order counts" : "orders count"} as back in stock because of your setting, not because anyone checked.`];
    if (n.code === "VAT_IN_SALES") return [`${n.amount == null ? "VAT" : `VAT of ${n.atLeast ? "at least " : ""}${currency} ${amount(n.amount, decimalsOf([n.amount]))}`} is still inside sales and profit${n.count ? `, on ${n.count.toLocaleString("en-US")} ${n.count === 1 ? "order" : "orders"}` : ""}, because your prices include it.`];
    if (n.code === "ADS_DISCONNECTED" && n.date) return [`This channel was disconnected. Spend after ${dayText(n.date, near)} is not counted.`];
    return [];
  }))];
}

/* ---- Closing a month ---- */
export const closedDay = (iso: string, timeZone: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone });
/** One line of the checklist: the statement's own words for what is missing and for its notes. */
export function itemView(item: { code: string; count: number | null; fixPath: string | null; amount?: number; date?: string }, currency: string, near: string): { text: string; fix: { label: string; href: string } | null } {
  const href = item.fixPath && /^\/app\/[^/]/.test(item.fixPath) ? item.fixPath : null;
  const link = (label: string) => (href ? { label, href } : null);
  if (item.code === "SHOPIFY_NOT_READ") return { text: item.date ? `Shopify has not been read since the month ended. The last day read is ${dayText(item.date, near)}.` : "Shopify has not been read yet.", fix: link("Check your Shopify connection") };
  if (item.code === "PENDING_DELIVERY") {
    const n = item.count, one = n === 1, known = item.amount === undefined ? "" : `, ${currency} ${amount(item.amount, decimalsOf([item.amount]))}`;
    return { text: `${n === null ? "Some" : n.toLocaleString("en-US")} ${one ? "order was" : "orders were"} still on ${one ? "its" : "their"} way${known}. ${one ? "It counts in the month it is" : "They count in the month they are"} delivered.`, fix: null };
  }
  if (item.code === "NO_EXPENSES") return { text: "No expenses are recorded for this month.", fix: link("Add expenses") };
  const note = noteTexts({ notes: [item as LineNote] }, currency, near)[0];
  if (note) return { text: note, fix: link(item.code.startsWith("RETURNS_") ? "See these returns" : "See what to do") };
  const missing = missingView({ code: item.code, count: item.count, fixPath: item.fixPath });
  return { text: missing.text, fix: missing.fix };
}

/* ---- Months ---- */
/** "February 2026" for a whole month, else its days: "Feb 1 to 15, 2026". */
export function rangeText({ from, to }: { from: string; to: string }): string {
  if (from.endsWith("-01") && to === lastDay(monthOf(from))) return monthName(monthOf(from));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return from === to ? `${day(from)}, ${to.slice(0, 4)}` : `${day(from)} to ${monthOf(from) === monthOf(to) ? Number(to.slice(8)) : day(to)}, ${to.slice(0, 4)}`;
}
export const ordersText = ({ counted, cancelled, otherCurrency, notDelivered = 0 }: ProfitAndLoss["orders"] & { notDelivered?: number }) => {
  const n = (v: number, what: string) => `${v.toLocaleString("en-US")} ${what}`;
  const out = [cancelled > 0 ? n(cancelled, "cancelled") : "", otherCurrency > 0 ? n(otherCurrency, "in another currency") : ""].filter(Boolean);
  return `${n(counted, counted === 1 ? "order" : "orders")} counted.${out.length ? ` Left out: ${out.join(" and ")}.` : ""}${notDelivered > 0 ? ` ${n(notDelivered, notDelivered === 1 ? "order was" : "orders were")} not delivered, so only what ${notDelivered === 1 ? "it" : "they"} cost counts.` : ""}`;
};
/** How the sales of several months were counted. */
export const countedText = (revenue: { basis?: string; assumed: boolean }) =>
  revenue.basis === "DELIVERED" ? ` Sales count on the day the courier delivers the order.${revenue.assumed ? " Orders from before the courier was connected are assumed on the day they were placed." : ""}` : revenue.assumed ? " Sales are assumed at order creation." : "";
export const DELIVERY = { DELIVERED: { label: "Delivered", tone: "success" }, ASSUMED: { label: "Assumed", tone: "neutral" }, NOT_DELIVERED: { label: "Not delivered", tone: "warning" } } as const;
/** "Feb 2026", for a column. */
export const shortMonth = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
export const shareText = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
export const ORDER_AMOUNT_LABEL = { grossSales: "Gross sales", discounts: "Discounts", refunds: "Refunds", taxInPrices: "VAT in prices", netSales: "Net sales", productCosts: "Product costs", shippingCharged: "Shipping paid", shippingCost: "Shipping cost", paymentFees: "Payment fees", otherOrderCosts: "Other costs", profit: "Profit of the order" } as const;
/** Lines that are added up order by order, so the orders behind them can be listed. */
export const FROM_ORDERS = new Set(["grossSales", "discounts", "refunds", "taxInPrices", "netSales", "productCosts", "shippingCharged", "shippingCost", "paymentFees", "otherOrderCosts"]);
/** What a detail is split by. Unknown splits get a plain heading. */
const BY: Record<string, string> = { day: "Day", source: "Where it comes from", category: "Category", expense: "Expense", cost: "What it is", kind: "Kind of fee" };
export const byText = (by: string) => (Object.hasOwn(BY, by.toLowerCase()) ? BY[by.toLowerCase()]! : "Part");
export const rowLabel = (label: string, near: string) => (/^\d{4}-\d{2}-\d{2}$/.test(label) ? dayText(label, near) : label);
