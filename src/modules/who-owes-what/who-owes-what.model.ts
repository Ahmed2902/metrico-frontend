import { dayText } from "@/modules/business-performance/ad-freshness.model";
import { amount, decimalsOf } from "@/modules/profit-and-loss/profit-and-loss.model";
import type { Figure, Payout, WhoOwesWhat } from "./who-owes-what.api";

/* Words of the "Who owes what" page. Pure functions: an amount is shown as it arrives, and one that is not known is never shown as 0. */

/** One number of decimals for the whole page. */
export function pageDecimals(d: WhoOwesWhat): 0 | 2 {
  const figures = [d.totals.owedToYou, d.totals.youOwe, ...d.owedToYou.payouts, d.owedToYou.customers, ...d.youOwe.suppliers, d.youOwe.expenses];
  return decimalsOf([d.totals.net, ...figures.flatMap((f) => [f.amount, f.knownAmount]), ...d.youOwe.suppliers.flatMap((s) => s.bills.map((b) => b.amount)), ...d.youOwe.expenses.items.map((i) => i.amount)]);
}
export const money = (n: number | null, currency: string, decimals: number) => (n === null ? "Unknown" : `${currency} ${amount(n, decimals)}`);
/** A sum with a part missing says what is known, as "at least". */
export const figure = (f: Figure, currency: string, decimals: number) => (f.amount !== null ? money(f.amount, currency, decimals) : f.knownAmount > 0 ? `At least ${money(f.knownAmount, currency, decimals)}` : "Unknown");

export const count = (n: number, one: string, more: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const REASON: Record<string, string> = {
  ORDER_AMOUNT_UNKNOWN: "Some orders have no amount Metrico can read.",
  PAID_UP_TO_TOO_OLD: "The \"paid up to\" day is more than 180 days ago, so only the last 180 days are counted.",
  TOO_MANY_ORDERS: "There are too many orders to add up at once.",
};
/** Why an amount is not known. The missing payout days are asked for with an input, not with these words. */
export const reasonText = (reason: string | null) => (reason === null || reason === "PAYOUT_DAYS_NOT_SET" ? null : Object.hasOwn(REASON, reason) ? REASON[reason]! : "Something this amount needs is missing.");
/** What the amount counts, since Metrico does not see the bank. */
export function basisText(p: Payout, today: string): string | null {
  if (p.basis === "PAID_UP_TO" && p.paidUpTo) return `Everything after ${dayText(p.paidUpTo, today)}.`;
  if (p.basis === "PAYOUT_DAYS" && p.payoutDays !== null) return `Counted as paid ${count(p.payoutDays, "day", "days")} after ${p.key === "cod" ? "delivery" : "the order"}.`;
  return null;
}
const STATE: Record<string, string> = { LATE: "Late", EXPECTED: "Expected", OWED: "Owed", NOT_COLLECTED_YET: "Not collected yet", UNPAID: "Not paid", PAID_IN_PART: "Paid in part", AUTHORISED: "Authorised only" };
export const stateText = (state: string) => (Object.hasOwn(STATE, state) ? STATE[state]! : "Owed");
export const BILL_LABEL = { DEPOSIT: "Deposit", BALANCE: "Balance", OTHER: "Payment" } as const;
const OUTSIDE: Record<string, string> = { TAX: "tax", AD_PLATFORM_BILLS: "ad platform bills", REFUNDS_NOT_MADE_YET: "refunds not made yet", COURIER_FEES_FOR_RETURNS: "courier fees for returned parcels" };
export function notIncludedText(codes: string[]): string | null {
  const names = codes.map((c) => (Object.hasOwn(OUTSIDE, c) ? OUTSIDE[c]! : "other costs"));
  return names.length === 0 ? null : `Not in these figures: ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`}.`;
}
