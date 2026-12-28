import type { AdBill, ProductCostVat, VatMonth } from "./vat.api";

/* Words for the VAT answers. A rate is never guessed: not said stays "not said". */
export const percent = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 3 })}%`;
/** Every connected ad company, with what was said about the VAT on its bill. */
export const adBills = (d: Pick<VatMonth, "adBills">): AdBill[] => d.adBills ?? [];
/** What was said about the VAT of a rate that has no amount beside it. */
export const rateText = (vatPercent: number | null, where: "on top" | "inside") => (vatPercent === null ? "VAT not said" : vatPercent === 0 ? "No VAT" : `${percent(vatPercent)} ${where}`);
export const productCostText = (v: ProductCostVat) =>
  v.vatPercent === null ? "You have not said it yet, so product costs count as you entered them." : v.vatPercent === 0 ? "You said there is no VAT on your product costs." : `You said ${percent(v.vatPercent)} VAT ${v.vatOnTop ? "comes on top of" : "is inside"} your product costs.`;
/** A number typed by a person: empty or not a number is null. */
export const typed = (text: string) => { const n = Number(text.trim()); return text.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null; };
