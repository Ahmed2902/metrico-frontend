import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { monthName } from "@/modules/expenses/expenses.model";
import { amount, decimalsOf } from "@/modules/profit-and-loss/profit-and-loss.model";
import type { Figure, PaidItem, VatMonth } from "./vat.api";

/* Words of the VAT page. Pure functions: an amount is shown as it arrives, and one that is not known is never shown as 0. */

export function monthDecimals(d: VatMonth): 0 | 2 {
  const r = d.collected.byRate, items = [...d.paid.expenses.items, ...d.paid.purchases.items, ...d.paid.invoices.items];
  return decimalsOf([d.collected.knownAmount, d.paid.knownAmount, d.difference, ...items.flatMap((i) => [i.amount, i.vat]), ...(r ? [...r.rates.flatMap((x) => [x.sales, x.vat]), r.shipping?.vat ?? null, r.shipping?.sales ?? null, r.withoutVat.sales] : []), ...(d.paid.fees?.items ?? []).flatMap((i) => [i.amount, i.vat])]);
}
export const money = (n: number | null, currency: string, decimals: number) => (n === null ? "Unknown" : `${currency} ${amount(n, decimals)}`);
/** A sum with a part missing says what is known, as "at least". */
export const figure = (f: Figure, currency: string, decimals: number) => (f.amount !== null ? money(f.amount, currency, decimals) : f.knownAmount > 0 ? `At least ${money(f.knownAmount, currency, decimals)}` : "Unknown");

export const count = (n: number, one: string, more: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export const collectedWhy = (d: VatMonth) => (d.collected.amount !== null ? null : d.collected.unreadOrders > 0 ? `The tax of ${count(d.collected.unreadOrders, "order", "orders")} is not read yet.` : "The tax of some orders is not read yet.");
export function paidWhy(paid: VatMonth["paid"]): string[] {
  return paid.missing.map((m) =>
    m === "NOT_SAID" ? `${count(paid.notSaid, "item does", "items do")} not say ${paid.notSaid === 1 ? "its" : "their"} VAT.`
    : m === "NO_EXCHANGE_RATE" ? "Some amounts are in another currency without an exchange rate yet."
    : m === "NOTHING_RECORDED" ? "Nothing recorded yet."
    : m === "FEE_NOT_KNOWN" ? "Some fees are not reported by the company yet."
    : "Something this figure needs is missing.");
}
export function differenceWhy(d: VatMonth): string | null {
  if (d.difference !== null) return d.difference < 0 ? "You paid more VAT than you collected." : null;
  const parts = [d.collected.amount === null ? "the VAT collected" : null, d.paid.amount === null ? "the VAT paid" : null].filter(Boolean);
  return parts.length ? `Not known until ${parts.join(" and ")} ${parts.length === 1 ? "is" : "are"} known.` : null;
}
export const percent = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 3 })}%`;
export const itemName = (i: PaidItem) => i.name ?? (i.source === "PURCHASE" ? "Purchase with no supplier set" : "Unnamed cost");
export const itemDate = (i: PaidItem, near: string) => (/^\d{4}-\d{2}$/.test(i.date) ? monthName(i.date) : dayText(i.date, near));
/** What an item says about its VAT. */
export const saidText = (i: PaidItem, currency: string, decimals: number) =>
  i.missing === "FEE_NOT_KNOWN" ? "The company has not reported the fee yet" : i.missing === "NOT_SAID" ? "VAT not said" : i.vat === null ? "VAT Unknown: no exchange rate" : i.vatPercent === 0 || (i.vat === 0 && i.source !== "EXPENSE") ? "No VAT" : `${money(i.vat, currency, decimals)} VAT${i.vatPercent === null ? "" : ` (${percent(i.vatPercent)} ${i.vatOnTop ? "on top" : "inside"})`}`;
const OUTSIDE: Record<string, string> = { AD_PLATFORMS: "ad platforms", COURIER: "the courier", PAYMENT_COMPANIES: "payment companies", CUSTOMS: "customs" };
export function notSeenText(codes: string[]): string {
  const names = codes.map((c) => (Object.hasOwn(OUTSIDE, c) ? OUTSIDE[c]! : "others"));
  return names.length === 0 ? "" : `Metrico does not see the bills of ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`}. Their VAT counts only when you add it here.`;
}
export const COMPANY_NAME = { BOSTA: "Bosta", PAYMOB: "Paymob", KASHIER: "Kashier" } as const;
/** "3 of 120 not known" for a company's fees of a month. */
export const unknownBillsText = (i: PaidItem) => ((i.source === "COURIER" || i.source === "PAYMENT_COMPANY") && i.unknownBills ? `${i.unknownBills.toLocaleString("en-US")} of ${i.bills.toLocaleString("en-US")} not known` : null);
/** A number typed by a person: empty or not a number is null. */
export const typed = (text: string) => { const n = Number(text.trim()); return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null; };
