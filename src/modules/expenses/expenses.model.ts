import { day, exactAmount, parseSigned } from "@/modules/business/cash-forecast.model";
import type { Expense, ExpenseInput, ExpenseKind, GroupCategory, LastPayment, Money, Payment, PaymentStatus, Repeat, Sum } from "./expenses.api";

/* Words, dates and form checks of the Expenses screen. Pure functions. No amount is worked out here. */

/* ---- Months, as YYYY-MM ---- */
const utc = (d: string) => new Date(`${d}T00:00:00Z`);
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && utc(v).toISOString().slice(0, 10) === v;
export const isMonth = (v: string | null): v is string => v !== null && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
export const monthOf = (d: string) => d.slice(0, 7);
export const addMonths = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y!, mo! - 1 + n, 1)).toISOString().slice(0, 7); };
export const lastDay = (m: string) => new Date(utc(`${addMonths(m, 1)}-01`).getTime() - 86_400_000).toISOString().slice(0, 10);
/** "January", with the year when it is not `now`'s year. */
export const monthName = (m: string, now?: string) => utc(`${m}-01`).toLocaleDateString("en-US", { month: "long", timeZone: "UTC", ...(now?.slice(0, 4) === m.slice(0, 4) ? {} : { year: "numeric" as const }) });
export const date = (d: string, today: string) => day(d, d.slice(0, 4) !== today.slice(0, 4));

/* ---- Amounts ---- */
export const NO_RATE = "No exchange rate yet";
/** The amount as entered. One in another currency adds the store's amount, or says it has none. */
export const moneyText = (m: Money, store: string) => (m.currency === store ? exactAmount(m.amount, store) : `${exactAmount(m.amount, m.currency)} (${m.storeAmount === null ? NO_RATE.toLowerCase() : exactAmount(m.storeAmount, store)})`);
/** How to type an amount that can have VAT in it. What was said about the VAT holds for every payment of the expense, so a new amount is typed the same way.
    `canSay`: the store has the VAT answers. Without them nothing can be said, so VAT that comes back is left out by hand. */
export function amountHint(e: Pick<Expense, "kind" | "vatPercent" | "vatOnTop"> | null, canSay: boolean): string | undefined {
  if (e?.kind === "CASH_ONLY" || e?.vatPercent === 0) return undefined;
  if (e?.vatPercent) return e.vatOnTop ? "Enter it without VAT, as before." : "Enter it with its VAT, as before.";
  if (!canSay) return "If you get VAT back, enter the amount without VAT.";
  return e ? "If this has VAT in it, say so under VAT, here in this panel." : "If this has VAT in it, say so below.";
}
type Amounts = Pick<Payment, "planned" | "paid" | "paidAssumed" | "toPay">;
/** The amount of a payment as typed: what was paid when someone said it, else the plan. */
const typed = (p: Amounts): Money => (p.paid !== null && !p.paidAssumed ? p.paid : p.planned);
/** What leaves the bank. */
export const paymentAmount = (p: Amounts): Money => p.toPay ?? typed(p);
/** VAT comes on top of what was typed. Such an amount is typed without it, and the server adds it. */
export const hasVatOnTop = (p: Amounts) => p.toPay !== undefined && p.toPay.amount !== typed(p).amount;
export const vatOnTopText = (p: Amounts, store: string) => (hasVatOnTop(p) ? `${moneyText(typed(p), store)} and the VAT on top` : null);
/** A total that leaves something out is never shown as the total. */
export const sumText = (s: Sum, currency: string) => (s.total !== null ? exactAmount(s.total, currency) : s.knownTotal > 0 ? `At least ${exactAmount(s.knownTotal, currency)}` : "Unknown");
export const missingRate = (s: Sum) => (s.notConverted > 0 ? `${s.notConverted} ${s.notConverted === 1 ? "amount" : "amounts"} in another currency left out: no exchange rate yet.` : null);

/** What removing an expense does to a past month. The server sends what leaves the cost; below 0 the older cost it brings back was higher. */
export const removalText = (amount: number | null, currency: string) => (amount === null ? "amount not known" : `${exactAmount(Math.abs(amount), currency)} ${amount < 0 ? "more" : "less"} cost`);

/* ---- Words ---- */
export const REPEATS: { id: Repeat; label: string }[] = [
  { id: "MONTHLY", label: "Every month" }, { id: "ONCE", label: "Once" }, { id: "WEEKLY", label: "Every week" }, { id: "BIWEEKLY", label: "Every 2 weeks" }, { id: "QUARTERLY", label: "Every 3 months" }, { id: "YEARLY", label: "Every year" },
];
export const CATEGORIES: { id: GroupCategory; label: string }[] = [{ id: "OPERATIONS", label: "Operations" }, { id: "MARKETING", label: "Marketing" }, { id: "OTHER", label: "Other" }];
export const byDayOfMonth = (r: Repeat) => r === "MONTHLY" || r === "QUARTERLY" || r === "YEARLY";
const weekday = (d: string) => utc(d).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
const dayWords = (n: number) => (n === 31 ? "the last day of the month" : n > 28 ? `day ${n}, or the last day of a shorter month` : `day ${n}`);

export function repeatText(e: Pick<ExpenseInput, "repeat" | "payDay" | "startDate" | "coversMonth">, today: string): string {
  const { repeat, payDay, startDate } = e;
  if (repeat === "ONCE") return `Once, on ${date(startDate, today)}`;
  if (repeat === "WEEKLY") return `Every week on ${weekday(startDate)}`;
  if (repeat === "BIWEEKLY") return `Every 2 weeks on ${weekday(startDate)}`;
  const every = { MONTHLY: "Every month", QUARTERLY: "Every 3 months", YEARLY: "Every year" }[repeat], on = payDay === null ? "" : ` on ${dayWords(payDay)}`;
  return `${every}${on}${repeat === "MONTHLY" && e.coversMonth === "BEFORE" ? ", for the month before" : ""}`;
}
/** "for January", "for January to March", or the days. A single day adds nothing to its date. */
export function coversText(c: Payment["covers"], today: string): string {
  if (!c || c.from === c.to) return "";
  const from = monthOf(c.from), to = monthOf(c.to);
  if (c.from.endsWith("-01") && c.to === lastDay(to)) return from === to ? `for ${monthName(from, today)}` : `for ${monthName(from, today)} to ${monthName(to, today)}`;
  return `for ${date(c.from, today)} to ${date(c.to, today)}`;
}
export const lastPaymentText = (l: LastPayment | null, today: string) => (l ? `Last payment: ${date(l.date, today)}${l.lastCoveredMonth ? `, for ${monthName(monthOf(l.lastCoveredMonth), today)}` : ""}.` : "No payment is left.");
/** An unpaid payment whose day has passed is not a "next" one. */
export const nextLabel = (p: Pick<Payment, "status">) => (p.status === "LATE" ? "Late payment" : "Next payment");
/** What a payment of `first` is for, so the two choices cannot be mixed up. */
export const coversChoice = (first: string, before: boolean, today: string) => `The payment on ${date(first, today)} is for ${monthName(addMonths(monthOf(first), before ? -1 : 0), today)}.`;

export const STATUS: Record<PaymentStatus, { label: string; tone: "danger" | "warning" | "neutral" | "success" }> = {
  LATE: { label: "Late", tone: "danger" }, DUE_SOON: { label: "Due soon", tone: "warning" }, UPCOMING: { label: "Upcoming", tone: "neutral" }, PAID: { label: "Paid", tone: "success" }, SKIPPED: { label: "Skipped", tone: "neutral" },
};
export const statusLabel = (p: Pick<Payment, "status" | "paidAssumed">) => (p.status === "PAID" && p.paidAssumed ? "Taken as paid" : STATUS[p.status].label);
const HINTS: Record<string, string> = {
  ADS_ALREADY_COUNTED: "Is this ad spend? Metrico already counts the spend of your connected ad accounts, so adding it here would count it twice.",
  COURIER_ALREADY_COUNTED: "Is this a courier fee? Metrico already counts shipping costs on your orders, so adding it here would count it twice.",
  PAYMENT_FEES_ALREADY_COUNTED: "Is this a payment fee? Metrico already counts payment fees on your orders, so adding it here would count it twice.",
  STOCK_ALREADY_PLANNED: "Is this a stock purchase? Product costs already count it when a product sells. Add it as a stock order instead.",
  PACKAGING_ALREADY_COUNTED: "Packaging is already a cost of each order, so this would count it twice.",
  SAME_NAME_EXISTS: "You already have an expense with this name.",
};
/** Only warnings this app knows. A new key is not shown as a code. */
export const hintTexts = (keys: string[]) => keys.flatMap((k) => (Object.hasOwn(HINTS, k) ? [HINTS[k]!] : []));

/* ---- The payments of a month, by what needs doing ---- */
export const paymentKey = (p: Pick<Payment, "expenseId" | "periodStart">) => `${p.expenseId}/${p.periodStart}`;
export function sections(late: Payment[], month: Payment[]): { id: PaymentStatus; title: string; items: Payment[] }[] {
  const seen = new Set<string>(), all = [...late, ...month].filter((p) => !seen.has(paymentKey(p)) && seen.add(paymentKey(p))).sort((a, b) => a.date.localeCompare(b.date));
  const titles: [PaymentStatus, string][] = [["LATE", "Late"], ["DUE_SOON", "In the next 7 days"], ["UPCOMING", "Later"], ["PAID", "Paid"], ["SKIPPED", "Skipped"]];
  return titles.map(([id, title]) => ({ id, title, items: all.filter((p) => p.status === id) })).filter((s) => s.items.length > 0);
}

/* ---- All expenses, in the merchant's groups or departments ---- */
export type GroupBy = "group" | "department";
export type ExpenseGroupView = { key: string; id: string | null; name: string; items: Expense[]; cashOnly: boolean };
export function groupExpenses(items: Expense[], by: GroupBy): ExpenseGroupView[] {
  const out = new Map<string, ExpenseGroupView>();
  for (const e of items) {
    const cashOnly = e.kind === "CASH_ONLY", id = cashOnly ? null : by === "group" ? e.groupId : e.departmentId, key = cashOnly ? "cash-only" : id ?? "none";
    const name = cashOnly ? "Not in profit" : (by === "group" ? e.groupName : e.departmentName) ?? (by === "group" ? "No group" : "No department");
    const g = out.get(key) ?? { key, id, name, items: [], cashOnly };
    g.items.push(e); out.set(key, g);
  }
  const rank = (g: ExpenseGroupView) => (g.cashOnly ? 2 : g.id === null ? 1 : 0);
  return [...out.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/* ---- Forms: an empty box is never 0 ---- */
/** The longest texts the server takes. */
export const MAX_TEXT = { name: 80, paidTo: 120, notes: 500, group: 60 };
export const MAX_AMOUNT = 1_000_000_000;
export const AMOUNT_ERROR = "Enter an amount above 0, like 5000 or 1,250.50.";
export function readAmount(text: string): number | null { const n = parseSigned(text); return n !== null && n > 0 && n <= MAX_AMOUNT ? n : null; }
export type ExpenseDraft = {
  name: string; amount: string; currency: string; kind: ExpenseKind; groupId: string; departmentId: string; repeat: Repeat; first: string; /** For a first date that is a month's last day. */ lastDayAlways: boolean;
  covers: "SAME" | "BEFORE"; paidTo: string; end: string; notes: string; track: boolean;
};
export const blankExpense = (today: string, currency: string): ExpenseDraft => ({ name: "", amount: "", currency, kind: "EXPENSE", groupId: "", departmentId: "", repeat: "MONTHLY", first: today, lastDayAlways: true, covers: "SAME", paidTo: "", end: "", notes: "", track: false });
/** A first date of Feb 28 or Apr 30 can mean that day or the month's last day. */
export const asksLastDay = (d: Pick<ExpenseDraft, "repeat" | "first">) => byDayOfMonth(d.repeat) && isDate(d.first) && d.first === lastDay(monthOf(d.first)) && !d.first.endsWith("-31");
export function payDayOf(d: Pick<ExpenseDraft, "repeat" | "first" | "lastDayAlways">): number | null { return !byDayOfMonth(d.repeat) ? null : asksLastDay(d) && d.lastDayAlways ? 31 : Number(d.first.slice(8)); }
export function buildExpense(d: ExpenseDraft): { value: ExpenseInput; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [], amount = readAmount(d.amount), currency = d.currency.trim().toUpperCase(), cash = d.kind === "CASH_ONLY";
  if (!d.name.trim()) errors.push("Enter a name.");
  if (amount === null) errors.push(AMOUNT_ERROR);
  if (!/^[A-Z]{3}$/.test(currency)) errors.push("Enter the currency as three letters, like EGP or USD.");
  if (!cash && !d.groupId) errors.push("Choose a group.");
  if (!isDate(d.first)) errors.push(d.repeat === "ONCE" ? "Choose the payment date." : "Choose the first payment date.");
  const end = d.repeat === "ONCE" ? "" : d.end;
  if (end && !isDate(end)) errors.push("Choose a valid last date, or leave it empty.");
  else if (end && isDate(d.first) && end < d.first) errors.push("The last date cannot be before the first payment.");
  if (errors.length || amount === null) return { errors };
  return { value: {
    name: d.name.trim(), kind: d.kind, amount, currencyCode: currency, groupId: cash ? null : d.groupId, departmentId: d.departmentId || null, paidTo: d.paidTo.trim() || null, notes: d.notes.trim() || null,
    repeat: d.repeat, payDay: payDayOf(d), coversMonth: d.repeat === "MONTHLY" && !cash ? d.covers : "SAME", startDate: d.first, endDate: end || null, trackPayments: d.track,
  } };
}
/** The day an expense ends when `month` is the last one it is for. A payment for the month before falls in the next month. */
export const endDateFor = (e: Pick<Expense, "coversMonth">, month: string) => lastDay(addMonths(month, e.coversMonth === "BEFORE" ? 1 : 0));
