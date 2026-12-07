/* Money for roles that may not see it. A Viewer sees no revenue, profit, cost, margin, fee, ad spend, return on ad spend or valuation. Where such a figure would
   be, the screen says "Not available for your role": never 0, never a blank. The server refuses the data too; this keeps the screen from showing an error or a
   misleading number.
   Every money formatter in the app is wrapped with `guardMoney`, so a figure is replaced wherever it appears. The flag is set once from the session. */

export const RESTRICTED_TEXT = "Not available for your role";
export const RESTRICTED_WHY = "Your role cannot see money figures such as revenue, costs, profit, ad spend and stock value. Ask an owner or admin to change your role if you need them.";

let allowed = true;
export const setMoneyAllowed = (value: boolean) => { allowed = value; };
export const moneyAllowed = () => allowed;

/** Wraps a money formatter: it returns the restricted text instead of an amount while money is not allowed. */
export function guardMoney<F extends (...args: never[]) => string>(format: F): F {
  return ((...args: Parameters<F>) => (allowed ? format(...args) : RESTRICTED_TEXT)) as F;
}
