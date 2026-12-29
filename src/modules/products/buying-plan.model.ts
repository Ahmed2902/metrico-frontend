import { parseAmount } from "@/modules/settings/costs-live.model";
import { guardMoney } from "@/shared/lib/money-access";
import type { BalanceDue, BuyingPlan, Payment, PaymentInput, PaymentLabel, PlanItem, PlanSupplier, Purchase, PurchaseCosts, PurchaseEdit, PurchaseStatus, Supplier, SupplierTerms } from "./buying-plan.api";

/* Words, order and form checks for the buying plan. Pure functions. No amount is ever added up or multiplied here: totals come from the server. */

export const COVER_CHOICES = [14, 30, 45, 60, 90];
export const NO_SUPPLIER = "No supplier set";
const DAY = 86_400_000;
const at = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const daysBetween = (from: string, to: string) => Math.round((at(to) - at(from)) / DAY);
export const addDays = (date: string, n: number) => new Date(at(date) + n * DAY).toISOString().slice(0, 10);
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(at(d));
/** Two decimals or none: 743.40, never 743.4. */
export const money = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`);
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** "in 6 days", "today", "3 days ago". */
export function whenText(date: string, today: string): string {
  const n = daysBetween(today, date);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export const itemName = (i: { productTitle: string; variantTitle: string | null }) => (i.variantTitle && i.variantTitle !== "Default Title" ? `${i.productTitle} (${i.variantTitle})` : i.productTitle);

export const ITEM_STATUS = { REORDER_NOW: { text: "Order now", tone: "danger" }, REORDER_SOON: { text: "Order soon", tone: "warning" }, OK: { text: "Enough stock", tone: "neutral" } } as const;
/** Enough for now, but with units to buy by a later date, is not "enough stock". */
export const itemBadge = (i: Pick<PlanItem, "status" | "suggestedUnits">) => (isLater(i) ? { text: "Order later", tone: "neutral" as const } : ITEM_STATUS[i.status]);
const RANK = { REORDER_NOW: 0, REORDER_SOON: 1, OK: 2 };
/** Items to act on first, most urgent on top; items with enough stock and nothing to order are kept apart. */
export function splitItems(items: PlanItem[]): { act: PlanItem[]; calm: PlanItem[] } {
  const calm = items.filter((i) => i.status === "OK" && i.suggestedUnits === 0);
  const act = items.filter((i) => !calm.includes(i)).sort((a, b) => RANK[a.status] - RANK[b.status] || (a.orderBy ?? "9999").localeCompare(b.orderBy ?? "9999"));
  return { act, calm };
}

/** Supplier terms as one plain sentence. */
export function termsSentence(t: SupplierTerms): string {
  const when = t.balanceDue === "ON_ORDER" ? "when you order" : t.balanceDue === "ON_ARRIVAL" ? "when the stock arrives" : t.balanceDays === null ? "after the stock arrives" : `${count(t.balanceDays, "day")} after the stock arrives`;
  if (t.depositPercent >= 100) return "You pay everything when you order.";
  if (t.depositPercent <= 0 || t.balanceDue === "ON_ORDER") return `You pay everything ${when}.`;
  return `You pay a ${t.depositPercent}% deposit when you order and the rest ${when}.`;
}

export const STATUS: Record<PurchaseStatus, { text: string; tone: "neutral" | "info" | "success" }> = { PLANNED: { text: "Planned", tone: "neutral" }, ORDERED: { text: "Ordered", tone: "info" }, RECEIVED: { text: "Received", tone: "success" }, CANCELLED: { text: "Cancelled", tone: "neutral" } };
export const PAYMENT_LABEL: Record<PaymentLabel, string> = { DEPOSIT: "Deposit", BALANCE: "Balance", OTHER: "Other payment" };
/** Received and cancelled purchases are closed: only their payments can still change. */
export const isOpen = (p: Pick<Purchase, "status">) => p.status === "PLANNED" || p.status === "ORDERED";

/** A payment with no due date is never late, and neither is one on a cancelled purchase. */
export function paymentState(p: Payment, purchase: Pick<Purchase, "status">, today: string): "PAID" | "OVERDUE" | "UNPAID" {
  if (p.paidDate) return "PAID";
  return p.dueDate !== null && p.dueDate < today && purchase.status !== "CANCELLED" ? "OVERDUE" : "UNPAID";
}
export const noDueDateReason = (p: Pick<Purchase, "expectedArrivalDate">) => (p.expectedArrivalDate === null ? "No due date yet, because no arrival date is entered." : "No due date is entered.");
export function totalReason(p: Pick<Purchase, "lines">): string {
  const missing = p.lines.filter((l) => l.unitCost === null).map((l) => l.title);
  return missing.length ? `No cost is entered for ${missing.join(", ")}.` : "The total could not be worked out for this purchase.";
}

/* ---- The purchase form ---- */
export type LineDraft = { key: string; variantId: string | null; title: string; units: string; unitCost: string; /** The day the plan's units are for. Shown, never sent. */ orderBy?: string | null };
export type PaymentDraft = { key: string; id?: string; label: PaymentLabel; dueDate: string; amount: string; paidDate: string | null };
export type PurchaseDraft = {
  /** VAT, freight and customs as typed. Absent: not touched. */ vat?: string; freight?: string; customs?: string; supplierName: string; status: "PLANNED" | "ORDERED" | "RECEIVED"; /** The day it arrived, for one that is here already. */ receivedDate?: string; orderDate: string; expectedArrivalDate: string; notes: string; lines: LineDraft[]; /** Days from order to arrival that the arrival date follows until it is typed over. */ leadDays: number | null; /** Off: payments are left out of the request. */ ownPayments: boolean; payments: PaymentDraft[]; /** The person said so. Payments that are just empty are not known. */ nothingToPay: boolean };

let seq = 0;
const key = () => `k${++seq}`;
export const blankLine = (): LineDraft => ({ key: key(), variantId: null, title: "", units: "", unitCost: "" });
export const blankPayment = (): PaymentDraft => ({ key: key(), label: "OTHER", dueDate: "", amount: "", paidDate: null });
export const blankDraft = (today: string): PurchaseDraft => ({ supplierName: "", status: "PLANNED", orderDate: today, expectedArrivalDate: "", notes: "", lines: [], leadDays: null, ownPayments: false, payments: [], nothingToPay: false });

/** A product picked from the plan, with its suggested units and cost when the plan has them. */
export type Choice = { variantId: string; productTitle: string; variantTitle: string | null; sku?: string | null; suggestedUnits?: number; unitCost?: number | null; orderBy?: string | null };
export const chosenLine = (c: Choice): LineDraft => ({ key: key(), variantId: c.variantId, title: itemName(c), units: c.suggestedUnits ? String(c.suggestedUnits) : "", unitCost: c.unitCost === null || c.unitCost === undefined ? "" : String(c.unitCost), orderBy: c.suggestedUnits ? c.orderBy ?? null : null });
/** Every variant the plan knows, planned or not, by name. */
export const planChoices = (p: Pick<BuyingPlan, "suppliers" | "notPlanned">): Choice[] => [...new Map<string, Choice>([...p.notPlanned, ...p.suppliers.flatMap((g) => g.items)].map((c) => [c.variantId, c])).values()].sort((a, b) => itemName(a).localeCompare(itemName(b)));

/** A new order date moves the arrival with it, unless the arrival was typed over. */
export function withOrderDate(d: PurchaseDraft, orderDate: string): PurchaseDraft {
  const follows = d.leadDays !== null && isDate(d.orderDate) && isDate(orderDate) && d.expectedArrivalDate === addDays(d.orderDate, d.leadDays);
  return { ...d, orderDate, expectedArrivalDate: follows ? addDays(orderDate, d.leadDays!) : d.expectedArrivalDate };
}
/** Something already ordered was ordered today or earlier. */
export const withStatus = (d: PurchaseDraft, status: PurchaseDraft["status"], today: string): PurchaseDraft => ({ ...(status !== "PLANNED" && (!isDate(d.orderDate) || d.orderDate > today) ? withOrderDate(d, today) : d), status, receivedDate: status === "RECEIVED" ? d.receivedDate || today : undefined });
/** The date something was ordered, received or paid. */
export const pastDateError = (date: string, today: string) => (!isDate(date) ? "Choose a date." : date > today ? "The date must be today or earlier." : null);

/** Units to buy by a later date: not part of an order placed now. */
export const isLater = (i: Pick<PlanItem, "status" | "suggestedUnits">) => i.status === "OK" && i.suggestedUnits > 0;
/** Items to order later that a purchase from this supplier starts without. None when there is nothing more urgent. */
export const laterItems = (g: Pick<PlanSupplier, "items">): PlanItem[] => (g.items.some((i) => i.suggestedUnits > 0 && !isLater(i)) ? g.items.filter(isLater) : []);
/** What the plan suggests for one supplier now, ready to change. Items to order later are left out, and the form names them. Arrival is the order date plus the longest lead time of the lines, as the plan gives it. */
export function draftFromGroup(g: PlanSupplier, today: string): PurchaseDraft {
  const later = laterItems(g), items = splitItems(g.items).act.filter((i) => i.suggestedUnits > 0 && !later.includes(i));
  const orderDate = g.orderBy && g.orderBy > today ? g.orderBy : today;
  const leads = items.flatMap((i) => (i.orderBy && i.arrivesBy ? [daysBetween(i.orderBy, i.arrivesBy)] : []));
  const leadDays = leads.length ? Math.max(...leads) : null;
  return {
    ...blankDraft(today), supplierName: g.supplierName ?? "", orderDate, leadDays, expectedArrivalDate: leadDays === null ? "" : addDays(orderDate, leadDays),
    lines: items.map((i) => chosenLine(i)),
  };
}
export const draftFromPurchase = (p: Purchase): PurchaseDraft => ({
  supplierName: p.supplierName ?? "", status: p.status === "ORDERED" ? "ORDERED" : "PLANNED", orderDate: p.orderDate, expectedArrivalDate: p.expectedArrivalDate ?? "", notes: p.notes ?? "",
  lines: p.lines.map((l) => ({ key: key(), variantId: l.variantId, title: l.title, units: String(l.units), unitCost: l.unitCost === null ? "" : String(l.unitCost) })),
  leadDays: null, ownPayments: false, payments: p.payments.map((x) => ({ key: key(), id: x.id, label: x.label, dueDate: x.dueDate ?? "", amount: String(x.amount), paidDate: x.paidDate })), nothingToPay: false,
});

const wholeUnits = (raw: string) => { const n = parseAmount(raw); return n !== null && Number.isInteger(n) && n > 0 ? n : null; };

/** How far the saved payments are from the saved total, in words. The server works it out. Nothing when it is 0, not known or not sent, and nothing without payments: then the person said there is nothing to pay. */
export function gapText(p: Pick<Purchase, "paymentsDifference" | "payments" | "currency">): string | null {
  const gap = p.paymentsDifference;
  if (!gap || p.payments.length === 0) return null;
  return gap > 0 ? `${money(gap, p.currency)} of the total has no payment.` : `The payments are ${money(-gap, p.currency)} more than the total.`;
}
/** The payments as typed. An empty list is only good when the person said there is nothing to pay. */
function readPayments(d: Pick<PurchaseDraft, "payments" | "nothingToPay">, canBeNone: boolean, errors: string[], /** A new purchase: a payment may say it is paid already. */ paidBy: string | null = null): PaymentInput[] {
  if (d.payments.length === 0 && !(canBeNone && d.nothingToPay)) errors.push(canBeNone ? "Add a payment, or tick that there is nothing to pay." : "Add a payment, or turn off your own payments.");
  return d.payments.map((p, i) => {
    const amount = parseAmount(p.amount);
    if (amount === null || amount <= 0) errors.push(`Payment ${i + 1}: enter an amount above 0.`);
    if (p.dueDate && !isDate(p.dueDate)) errors.push(`Payment ${i + 1}: the due date is not a date.`);
    if (paidBy && p.paidDate && pastDateError(p.paidDate, paidBy)) errors.push(`Payment ${i + 1}: the day it was paid must be today or earlier.`);
    return { ...(p.id ? { id: p.id } : {}), label: p.label, dueDate: p.dueDate || null, amount: amount ?? 0, ...(paidBy && p.paidDate ? { paidDate: p.paidDate } : {}) };
  });
}
const samePayments = (sent: PaymentInput[], p: Purchase) => sent.length > 0 && JSON.stringify(sent) === JSON.stringify(p.payments.map(({ id, label, dueDate, amount }) => ({ id, label, dueDate, amount })));
/** The payments of a received purchase, on their own. */
export function checkPayments(d: Pick<PurchaseDraft, "payments" | "nothingToPay">, purchase: Purchase): { value: PaymentInput[]; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [], value = readPayments(d, true, errors);
  if (!errors.length && samePayments(value, purchase)) errors.push("Nothing has changed yet.");
  return errors.length ? { errors: [...new Set(errors)] } : { value };
}

/* ---- Freight, customs and prices ---- */
export const typedAmount = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
/** Only what was typed is sent, so an untouched field leaves what the server has. Empty is not said (null), never 0. */
function readExtras(d: { freight?: string; customs?: string }, errors: string[]): Pick<PurchaseEdit, "freightAmount" | "customsAmount"> {
  const read = (raw: string | undefined, what: string) => {
    if (raw === undefined) return undefined;
    const n = parseAmount(raw);
    if (raw.trim() && n === null) errors.push(`${what} must be a number. Leave it empty if you do not know it yet.`);
    return n;
  };
  const freightAmount = read(d.freight, "Freight"), customsAmount = read(d.customs, "Customs");
  return { ...(freightAmount === undefined ? {} : { freightAmount }), ...(customsAmount === undefined ? {} : { customsAmount }) };
}
export type CostsDraft = { freight: string; customs: string; /** One per line, in their order. */ prices: string[] };
export const costsDraft = (p: Purchase): CostsDraft => ({ freight: typedAmount(p.freightAmount), customs: typedAmount(p.customsAmount), prices: p.lines.map((l) => typedAmount(l.unitCost)) });
/** What changed of the costs of an order, or what is wrong with it. */
export function checkCosts(d: CostsDraft, p: Purchase): { value: PurchaseCosts; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [], { freightAmount, customsAmount } = readExtras(d, errors);
  const prices = p.lines.flatMap((l, line) => {
    const raw = d.prices[line] ?? "", unitCost = parseAmount(raw);
    if (raw.trim() && unitCost === null) errors.push(`${l.title}: the price must be a number. Leave it empty if you do not know it.`);
    return unitCost === l.unitCost ? [] : [{ line, unitCost }];
  });
  if (errors.length) return { errors: [...new Set(errors)] };
  const value: PurchaseCosts = { ...(freightAmount !== (p.freightAmount ?? null) ? { freightAmount } : {}), ...(customsAmount !== (p.customsAmount ?? null) ? { customsAmount } : {}), ...(prices.length ? { prices } : {}) };
  return Object.keys(value).length ? { value } : { errors: ["Nothing has changed yet."] };
}
const hasExtras = (p: Pick<Purchase, "freightAmount" | "customsAmount">) => Boolean(p.freightAmount || p.customsAmount);
/** What the cost of one unit includes. */
export const unitCostLabel = (p: Pick<Purchase, "freightAmount" | "customsAmount">) => (hasExtras(p) ? "Cost per unit with freight and customs" : "Cost per unit");
/** What an order that arrived does to the profit, in words. Nothing for one that is on its way, and nothing on an older server. */
export function profitUse(p: Pick<Purchase, "status" | "lines" | "receivedDate" | "setsProductCost" | "canSetProductCost" | "freightAmount" | "customsAmount">, day: (d: string) => string): string[] {
  if (p.status !== "RECEIVED" || p.setsProductCost === undefined) return [];
  // With freight or customs, one missing price leaves the share of every line unknown.
  const missing = p.canSetProductCost !== false && p.lines.some((l) => l.variantId) && p.lines.some((l) => l.unitCost === null && (l.variantId !== null || hasExtras(p)));
  return [...(p.setsProductCost && p.receivedDate ? [`Used in your profit since ${day(p.receivedDate)}, averaged with the stock you had left.`] : []), ...(missing ? ["Add the price so your profit can use it."] : [])];
}

/** The request to send, or everything that is wrong with what was typed. An empty cost is unknown (null), never 0. */
export function checkDraft(d: PurchaseDraft, today: string, purchase?: Purchase): { value: PurchaseEdit; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [];
  const supplier = d.supplierName.trim();
  if (supplier.length > 120) errors.push("The supplier name must be 120 characters or fewer.");
  if (!isDate(d.orderDate)) errors.push("Choose the order date.");
  else if (d.status !== "PLANNED" && d.orderDate > today) errors.push("This is already ordered, so the order date must be today or earlier.");
  if (d.expectedArrivalDate && !isDate(d.expectedArrivalDate)) errors.push("The expected arrival is not a date.");
  else if (d.expectedArrivalDate && isDate(d.orderDate) && d.expectedArrivalDate < d.orderDate) errors.push("The expected arrival cannot be before the order date.");
  if (!purchase && d.status === "RECEIVED") {
    const wrong = pastDateError(d.receivedDate ?? "", today);
    if (wrong) errors.push(d.receivedDate ? "The day it arrived must be today or earlier." : "Choose the day it arrived.");
    else if (isDate(d.orderDate) && d.receivedDate! < d.orderDate) errors.push("It cannot arrive before the order date.");
  }
  if (d.lines.length === 0) errors.push("Add at least one item.");
  const lines = d.lines.map((l, i) => {
    const name = l.title.trim() || `Item ${i + 1}`;
    const units = wholeUnits(l.units), cost = parseAmount(l.unitCost);
    if (!l.title.trim()) errors.push(`Item ${i + 1} needs a name.`);
    if (units === null) errors.push(`${name}: units must be a whole number, 1 or more.`);
    if (l.unitCost.trim() && cost === null) errors.push(`${name}: the unit cost must be a number. Leave it empty if you do not know it.`);
    return { variantId: l.variantId, title: l.title.trim(), units: units ?? 0, unitCost: cost };
  });
  const extras = readExtras(d, errors);
  let payments: PaymentInput[] | undefined;
  if (d.ownPayments) payments = readPayments(d, Boolean(purchase), errors, purchase ? null : today);
  if (errors.length) return { errors: [...new Set(errors)] };
  // Payments go back only when they really changed, so the ones made from the terms keep following the purchase.
  // An empty list tells the server there is nothing to pay. It is sent only when the person ticked that, never for a purchase that just has none.
  if (purchase && payments && samePayments(payments, purchase)) payments = undefined;
  return { value: { supplierName: supplier || null, orderDate: d.orderDate, expectedArrivalDate: (d.status === "RECEIVED" && !purchase ? "" : d.expectedArrivalDate) || null, notes: d.notes.trim() || null, ...extras, lines, ...(payments ? { payments } : {}) } };
}

/** What the server will do about payments when none are typed, in words. `suppliers` is null until they are read: not known is not "no terms". */
export function paymentsNote(d: Pick<PurchaseDraft, "supplierName" | "lines">, suppliers: Supplier[] | null, group?: Pick<PlanSupplier, "supplierName" | "terms">): string {
  const name = d.supplierName.trim();
  const own = name && group?.supplierName === name ? group.terms : null;
  if (name && !own && !suppliers) return "If this supplier has payment terms, the payments are added from them when you save.";
  const terms = own ?? suppliers?.find((s) => s.supplierName === name)?.terms ?? null;
  if (!terms) return name ? `No payment terms are set for ${name}, so no payments will be added. Set the terms first, or add the payments yourself.` : "Without a supplier there are no payment terms, so no payments will be added. You can add them yourself.";
  if (d.lines.some((l) => !l.unitCost.trim())) return "An item has no unit cost, so the total is not known and no payments will be added. Enter the cost, or add the payments yourself.";
  return `The payments are added from this supplier's terms when you save. ${termsSentence(terms)}`;
}

/* ---- The terms form ---- */
export type TermsDraft = { supplierName: string; depositPercent: string; balanceDue: BalanceDue; balanceDays: string };
export const BALANCE_CHOICES: { value: BalanceDue; label: string }[] = [{ value: "ON_ORDER", label: "When you order" }, { value: "ON_ARRIVAL", label: "When the stock arrives" }, { value: "DAYS_AFTER_ARRIVAL", label: "Some days after it arrives" }];
export const termsDraft = (supplierName: string, t: SupplierTerms | null): TermsDraft => ({ supplierName, depositPercent: t ? String(t.depositPercent) : "", balanceDue: t?.balanceDue ?? "ON_ARRIVAL", balanceDays: t?.balanceDays === null || t?.balanceDays === undefined ? "" : String(t.balanceDays) });
export function checkTerms(d: TermsDraft): { value: SupplierTerms; errors?: undefined } | { errors: string[]; value?: undefined } {
  const errors: string[] = [];
  const deposit = parseAmount(d.depositPercent);
  if (deposit === null || deposit > 100) errors.push("The deposit must be a number from 0 to 100. Enter 0 if there is none.");
  const days = d.balanceDue === "DAYS_AFTER_ARRIVAL" ? wholeUnits(d.balanceDays) : null;
  if (d.balanceDue === "DAYS_AFTER_ARRIVAL" && (days === null || days > 365)) errors.push("Enter how many days after arrival, from 1 to 365.");
  return errors.length ? { errors } : { value: { supplierName: d.supplierName, depositPercent: deposit!, balanceDue: d.balanceDue, balanceDays: days } };
}

/** What is known of a cost that is not complete. */
export function knownCostText(x: { knownCost: number; unitsWithoutCost: number }, items: PlanItem[], currency: string): string {
  if (x.knownCost === 0 && !items.some((i) => i.suggestedUnits > 0 && i.unitCost !== null)) return "None of these items has a cost yet.";
  return `${money(x.knownCost, currency)} for the items with a cost, ${count(x.unitsWithoutCost, "unit has", "units have")} no cost.`;
}

/** A retry is answered with the purchase the first try saved. True when that is not what was sent now, so the later changes are not in it. */
export function savedDiffers(sent: PurchaseEdit & { status: Purchase["status"] }, p: Purchase): boolean {
  const same = (a: { supplierName: string | null; status: string; orderDate: string; expectedArrivalDate: string | null; notes: string | null; lines: { variantId: string | null; title: string; units: number; unitCost: number | null }[] }) => JSON.stringify([a.supplierName, a.status, a.orderDate, a.expectedArrivalDate, a.notes || null, a.lines.map((l) => [l.variantId, l.title, l.units, l.unitCost])]);
  const paid = (list: { label: string; dueDate: string | null; amount: number }[]) => JSON.stringify(list.map((x) => [x.label, x.dueDate, x.amount]).sort());
  const other = (["vatAmount", "freightAmount", "customsAmount"] as const).some((k) => sent[k] !== undefined && sent[k] !== (p[k] ?? null));
  return same(sent) !== same(p) || other || (sent.payments !== undefined && paid(sent.payments) !== paid(p.payments));
}
/** No clear answer came back, so the write may or may not have been saved. */
export const isUnsure = (e: unknown) => { const status = (e as { status?: number } | null)?.status; return status === undefined || status === 502 || status === 504; };
/** Why a write was refused, in words. The server's own sentence is kept, for example when a paid payment would change. */
export function refusedText(e: unknown): string {
  const err = e && typeof e === "object" ? (e as { status?: number; message?: string }) : {};
  if (isUnsure(e)) return "The connection failed, so this may or may not have been saved. Check the list of purchases before you save again.";
  return err.status === 403 ? "Only owners and admins can change purchases and payment terms." : err.message?.trim() || "Could not save this. Try again.";
}
