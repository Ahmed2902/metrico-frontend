import { guardMoney } from "./money-access";

/* The currency money screens write in front of an amount. Sample data is in EGP, so it is EGP there; on real data it is the store's own currency, so a store that
   does not sell in EGP never sees "EGP". It is set once when the session or the data choice changes, like the money-access flag. */
let code = "EGP";
export const setDisplayCurrency = (next: string | null | undefined) => { code = next && /^[A-Z]{3}$/.test(next) ? next : "EGP"; };
export const displayCurrency = () => code;
/** A whole-number amount with the display currency, for a role that may see money. */
export const egp = guardMoney((n: number) => `${code} ${Math.round(n).toLocaleString("en-US")}`);
/** An amount with two decimals, for small figures such as a cost per order. */
export const egp2 = guardMoney((n: number) => `${code} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
