import { storeDayBound } from "@/shared/lib/store-time";
import { guardMoney } from "@/shared/lib/money-access";
import type { CostBasis, CostCategory, CostItem, CostItemInput, CostItemScope, CogsOverrideInput } from "@/modules/costs/costs.api";
import type { FeeRuleInput } from "@/modules/costs/payment-fees.api";
import type { FixedCostInput, OneOffInput } from "@/modules/costs/operating-costs.api";
import type { ShippingSettingInput, ShippingSource } from "./shipping-cost.api";

/* The live Costs and Shipping editors: turns what a person typed into the exact request the backend takes, or says what is wrong.
   Pure functions. A cost nobody typed is never sent as 0, and a date means the start of that day in the store's own timezone. */

export type Built<T> = { value: T; errors?: undefined } | { errors: string[]; value?: undefined };
const fail = <T,>(errors: string[]): Built<T> => ({ errors });

export const money = guardMoney((n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const isDate = (v: string) => DATE.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

/** "12", "12.5", "٣٠" are not all numbers: only plain decimals are. An empty box is not 0. */
export function parseAmount(text: string): number | null {
  const t = text.trim();
  // A comma only separates thousands. "12,50" is refused, not read as 1250.
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(t)) return null;
  const n = Number(t.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** The first moment of a store day, as the instant the server wants. */
export const startOfDay = (date: string, timeZone: string) => storeDayBound(date, "start", timeZone);

/** The sentence under every dated form. A date in the past is allowed: the server decides which reports it reaches. */
export function appliesFrom(date: string, today: string): string {
  if (!isDate(date)) return "Choose the date this applies from. Reports for earlier dates keep the values they were saved with.";
  return date > today ? `Applies from ${date}. Today's numbers and past reports keep their old values until then.` : `Applies from ${date}. Reports for dates before that keep the values they were saved with.`;
}

function dateErrors(date: string, today: string): string[] {
  if (!isDate(date)) return ["Choose a valid date."];
  const limit = new Date(Date.parse(`${today}T00:00:00Z`) + 366 * 86_400_000).toISOString().slice(0, 10);
  return date > limit ? ["The date cannot be more than a year ahead."] : [];
}

export const CATEGORY_LABEL: Record<CostCategory, string> = { COGS: "Cost of goods", SHIPPING: "Shipping", PAYMENT_FEES: "Payment fees", MARKETING: "Marketing", OPERATIONS: "Operations", OTHER: "Other" };
export const BASIS_LABEL: Record<CostBasis, string> = { PER_UNIT: "per unit", PER_ORDER: "per order", PERCENT_OF_REVENUE: "% of revenue" };
export const SCOPE_LABEL: Record<CostItemScope, string> = { ALL_PRODUCTS: "All products", COLLECTION: "A collection", PRODUCT: "One product", VARIANT: "One variant" };
/** A collection cannot be chosen yet: the store has no collection list to pick from. Existing collection costs are still shown. */
export const CHOOSABLE_SCOPES: CostItemScope[] = ["ALL_PRODUCTS", "PRODUCT", "VARIANT"];

/* ---- COGS override ---- */

export type OverrideDraft = { productId: string; variantId: string; cost: string; effective: string; note: string };
export function buildOverride(d: OverrideDraft, currency: string, today: string, timeZone: string): Built<CogsOverrideInput> {
  const errors: string[] = [];
  if (!d.productId) errors.push("Choose a product.");
  const cost = parseAmount(d.cost);
  if (cost === null) errors.push("Enter a cost of 0 or more. An empty box is not a cost of 0. Use a point for decimals, like 12.50.");
  errors.push(...dateErrors(d.effective, today));
  if (d.note.trim().length > 500) errors.push("The note can be up to 500 characters.");
  if (errors.length) return fail(errors);
  return { value: { scopeType: d.variantId ? "VARIANT" : "PRODUCT", scopeId: d.variantId || d.productId, amount: cost!, currencyCode: currency, effectiveFrom: startOfDay(d.effective, timeZone), ...(d.note.trim() ? { note: d.note.trim() } : {}) } };
}

/* ---- Custom cost item ---- */

export type ItemDraft = { name: string; category: CostCategory; basis: CostBasis; amount: string; scopeType: CostItemScope; productId: string; variantId: string; effective: string; notes: string };
export const blankItem = (today: string): ItemDraft => ({ name: "", category: "OTHER", basis: "PER_ORDER", amount: "", scopeType: "ALL_PRODUCTS", productId: "", variantId: "", effective: today, notes: "" });
export function buildCostItem(d: ItemDraft, currency: string, today: string, timeZone: string): Built<CostItemInput> {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push("Give the cost a name.");
  else if (d.name.trim().length > 80) errors.push("The name can be up to 80 characters.");
  const amount = parseAmount(d.amount);
  if (amount === null) errors.push("Enter an amount of 0 or more. Use a point for decimals, like 12.50.");
  else if (d.basis === "PERCENT_OF_REVENUE" && amount > 100) errors.push("A percentage cannot be more than 100.");
  const scopeId = d.scopeType === "PRODUCT" ? d.productId : d.scopeType === "VARIANT" ? d.variantId : "";
  if (d.scopeType === "PRODUCT" && !scopeId) errors.push("Choose the product it applies to.");
  if (d.scopeType === "VARIANT" && !scopeId) errors.push("Choose the product and variant it applies to.");
  errors.push(...dateErrors(d.effective, today));
  if (errors.length) return fail(errors);
  return { value: { name: d.name.trim(), category: d.category, basis: d.basis, amount: amount!, currencyCode: d.basis === "PERCENT_OF_REVENUE" ? undefined : currency, scopeType: d.scopeType, ...(scopeId ? { scopeId } : {}), effectiveFrom: startOfDay(d.effective, timeZone), ...(d.notes.trim() ? { notes: d.notes.trim() } : {}) } };
}

/** How a cost item reads in the list. */
export function itemAmountText(i: Pick<CostItem, "basis" | "amount" | "currencyCode">, fallbackCurrency: string): string {
  return i.basis === "PERCENT_OF_REVENUE" ? `${i.amount}% of revenue` : `${money(i.amount, i.currencyCode ?? fallbackCurrency)} ${BASIS_LABEL[i.basis]}`;
}

/* ---- Payment fee rule ---- */

export type FeeDraft = { gatewayName: string; percent: string; fixedAmount: string; effective: string };
export function buildFeeRule(d: FeeDraft, currency: string, today: string, timeZone: string): Built<FeeRuleInput> {
  const errors: string[] = [];
  if (!d.gatewayName.trim()) errors.push("Name the payment method, such as Cash on delivery or Paymob.");
  else if (d.gatewayName.trim().length > 80) errors.push("The name can be up to 80 characters.");
  const percent = parseAmount(d.percent);
  if (percent === null || percent > 100) errors.push("Enter a percentage from 0 to 100.");
  const fixed = d.fixedAmount.trim() === "" ? 0 : parseAmount(d.fixedAmount);
  if (fixed === null) errors.push("Enter a fixed fee of 0 or more, or leave it empty for none. Use a point for decimals, like 12.50.");
  errors.push(...dateErrors(d.effective, today));
  if (errors.length) return fail(errors);
  return { value: { gatewayName: d.gatewayName.trim(), percent: percent!, fixedAmount: fixed!, currencyCode: currency, effectiveFrom: startOfDay(d.effective, timeZone) } };
}

/* ---- Fixed monthly cost and one-off expense ---- */

export type FixedDraft = { name: string; amount: string; startMonth: string; endMonth: string };
export function buildFixedCost(d: FixedDraft, currency: string): Built<FixedCostInput> {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push("Give the cost a name.");
  else if (d.name.trim().length > 80) errors.push("The name can be up to 80 characters.");
  const amount = parseAmount(d.amount);
  if (amount === null) errors.push("Enter an amount of 0 or more. Use a point for decimals, like 12.50.");
  if (!MONTH.test(d.startMonth)) errors.push("Use a start month such as 2026-03.");
  if (d.endMonth && !MONTH.test(d.endMonth)) errors.push("Use an end month such as 2026-12, or leave it empty.");
  else if (d.endMonth && MONTH.test(d.startMonth) && d.endMonth < d.startMonth) errors.push("The end month must not be before the start month.");
  if (errors.length) return fail(errors);
  return { value: { name: d.name.trim(), amount: amount!, currencyCode: currency, startMonth: d.startMonth, ...(d.endMonth ? { endMonth: d.endMonth } : {}) } };
}

export type OneOffDraft = { name: string; amount: string; date: string };
export function buildOneOff(d: OneOffDraft, currency: string): Built<OneOffInput> {
  const errors: string[] = [];
  if (!d.name.trim()) errors.push("Give the expense a name.");
  else if (d.name.trim().length > 80) errors.push("The name can be up to 80 characters.");
  const amount = parseAmount(d.amount);
  if (amount === null) errors.push("Enter an amount of 0 or more. Use a point for decimals, like 12.50.");
  if (!isDate(d.date)) errors.push("Choose a valid date.");
  if (errors.length) return fail(errors);
  return { value: { name: d.name.trim(), amount: amount!, currencyCode: currency, expenseDate: d.date } };
}

/** The month of a store date, for the fixed-cost forms. */
export const monthOf = (date: string) => date.slice(0, 7);

/* ---- Shipping cost source ---- */

/** Egypt's governorates by their ISO 3166-2 region key: the keys the backend rates are stored under. */
export const EG_REGIONS: { key: string; name: string }[] = [
  ["EG-C", "Cairo"], ["EG-GZ", "Giza"], ["EG-ALX", "Alexandria"], ["EG-KB", "Qalyubia"], ["EG-SHR", "Sharqia"], ["EG-DK", "Dakahlia"], ["EG-GH", "Gharbia"], ["EG-MNF", "Monufia"], ["EG-BH", "Beheira"],
  ["EG-KFS", "Kafr el-Sheikh"], ["EG-DT", "Damietta"], ["EG-PTS", "Port Said"], ["EG-IS", "Ismailia"], ["EG-SUZ", "Suez"], ["EG-FYM", "Faiyum"], ["EG-BNS", "Beni Suef"], ["EG-MN", "Minya"],
  ["EG-AST", "Asyut"], ["EG-SHG", "Sohag"], ["EG-KN", "Qena"], ["EG-LX", "Luxor"], ["EG-ASN", "Aswan"], ["EG-BA", "Red Sea"], ["EG-WAD", "New Valley"], ["EG-MT", "Matruh"], ["EG-SIN", "North Sinai"], ["EG-JS", "South Sinai"],
].map(([key, name]) => ({ key: key!, name: name! }));
export const regionName = (key: string) => EG_REGIONS.find((r) => r.key === key)?.name ?? key;

export type ShippingDraft = { source: ShippingSource; mode: "flat" | "region"; flat: string; rates: Record<string, string>; effective: string };
export function buildShippingSetting(d: ShippingDraft, available: Record<ShippingSource, boolean>, currency: string, today: string, timeZone: string): Built<ShippingSettingInput> {
  const errors: string[] = [];
  if (!available[d.source]) errors.push(d.source === "COURIER" ? "Connect Bosta before choosing courier fees." : "That source is not available for this store.");
  const effectiveFrom = dateErrors(d.effective, today);
  errors.push(...effectiveFrom);
  if (d.source !== "MERCHANT_RULE") return errors.length ? fail(errors) : { value: { source: d.source, effectiveFrom: startOfDay(d.effective, timeZone) } };
  const flat = parseAmount(d.flat);
  if (flat === null) errors.push(d.mode === "region" ? "Enter the cost for any governorate you do not set below." : "Enter a flat shipping cost of 0 or more. Use a point for decimals, like 12.50.");
  const rates: { regionKey: string; amount: number }[] = [];
  if (d.mode === "region") {
    for (const [key, text] of Object.entries(d.rates)) {
      if (text.trim() === "") continue;
      const amount = parseAmount(text);
      if (amount === null) errors.push(`Enter a cost of 0 or more for ${regionName(key)}. Use a point for decimals, like 12.50.`);
      else rates.push({ regionKey: key, amount });
    }
    // The same order every time, whatever order the boxes were filled in.
    const rank = (key: string) => { const i = EG_REGIONS.findIndex((r) => r.key === key); return i < 0 ? EG_REGIONS.length : i; };
    rates.sort((a, b) => rank(a.regionKey) - rank(b.regionKey) || a.regionKey.localeCompare(b.regionKey));
    if (rates.length === 0 && flat !== null) errors.push("Set a cost for at least one governorate, or choose a flat cost.");
  }
  if (errors.length) return fail(errors);
  return { value: { source: "MERCHANT_RULE", defaultAmount: flat!, currencyCode: currency, ...(d.mode === "region" ? { rates } : {}), effectiveFrom: startOfDay(d.effective, timeZone) } };
}

/** Rates as the server returns them (a map or a list) → a list. */
export function ratesOf(rates: Record<string, number> | { regionKey: string; amount: number }[] | undefined): { regionKey: string; amount: number }[] {
  if (!rates) return [];
  return Array.isArray(rates) ? rates : Object.entries(rates).map(([regionKey, amount]) => ({ regionKey, amount }));
}

/** A server refusal in words: the message names the field. A 403 means this role cannot change costs. */
export function failureText(e: unknown): string {
  const err = e && typeof e === "object" ? (e as { status?: number; message?: string }) : {};
  if (err.status === 403) return "Only owners and admins can change costs.";
  return err.message?.trim() || "Could not save. Try again.";
}
