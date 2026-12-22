/* Money for roles that may not see it. A Viewer sees no revenue, profit, cost, margin, fee, ad spend, return on ad spend or valuation. Where such a figure would
   be, the screen says "Not available for your role": never 0, never a blank. The server refuses the data too; this keeps the screen from showing an error or a
   misleading number.
   Every money formatter in the app is wrapped with `guardMoney`, so a figure is replaced wherever it appears. The flag is set once from the session. */

export const RESTRICTED_TEXT = "Not available for your role";
export const RESTRICTED_WHY = "Your role cannot see money figures such as revenue, costs, profit, ad spend and stock value. Ask an owner or admin to change your role if you need them.";

let allowed = true;
// The server says so itself (header X-Metrico-Money-Restricted: 1) even when the role is one this screen does not recognise. Once seen it stays until the page reloads.
let serverRestricted = false;
export const setMoneyAllowed = (value: boolean) => { allowed = value; };
export const markMoneyRestricted = () => { serverRestricted = true; };
export const moneyAllowed = () => allowed && !serverRestricted;

const DATE_KEY = /(?:At|On|Since|Until|Date)$/;
/** The server's money filter can send a date as an empty object. That is a date nobody can read, so it becomes null, which every screen already handles.
    A "last…" date (lastSuccessAt) becomes undefined instead: there null means "never happened", which would be untrue. */
export function withoutEmptyDates<T>(value: T, key = ""): T {
  if (Array.isArray(value)) return value.map((v) => withoutEmptyDates(v)) as T;
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value);
  if (entries.length === 0 && DATE_KEY.test(key)) return (key.startsWith("last") ? undefined : null) as T;
  if (entries.length === 0) return value;
  return Object.fromEntries(entries.map(([k, v]) => [k, withoutEmptyDates(v, k)])) as T;
}

/** Routes the server refuses outright (403) for a role that may not see money. */
export const MONEY_ROUTE = /\/v1\/stores\/[^/]+\/(?:business-performance|ads|creatives|geo|advertising\/reconciliation|costs|inventory\/valuation)(?:[/?]|$)/;
/** A table column or tile that holds money, recognised by its label. For a role that may not see money, null and zero alike read as not available, never as Unknown or 0. */
export const MONEY_LABEL = /\b(revenue|sales|profit|contribution|spend|cost|costs|margin|aov|fee|fees|value|valuation|roas|price|amount|refund|refunded|discount|tax|budget|cash|cod|cpc|cpa|cpm|ltv|total|income|payout|worth)\b/i;
export const isMoneyLabel = (label: string) => MONEY_LABEL.test(label);

/** Wraps a money formatter: it returns the restricted text instead of an amount while money is not allowed. */
export function guardMoney<F extends (...args: never[]) => string>(format: F): F {
  return ((...args: Parameters<F>) => (moneyAllowed() ? format(...args) : RESTRICTED_TEXT)) as F;
}
