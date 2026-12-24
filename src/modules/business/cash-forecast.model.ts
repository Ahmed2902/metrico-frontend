import { guardMoney } from "@/shared/lib/money-access";
import type { CashForecast, CashScenario, CashSettings, CashState, CashWeek, MissingItem } from "./cash-forecast.api";

/* Words, dates, form checks and the chart scale of the cash forecast. Pure functions. No money is worked out here. */
const digits = (n: number) => Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 });
/** An amount for a table that names the currency once. A negative amount keeps its minus. */
export const plainAmount = guardMoney((n: number) => `${n < 0 ? "-" : ""}${digits(n)}`);
export const cashAmount = guardMoney((n: number, currency: string) => `${n < 0 ? "-" : ""}${currency} ${digits(n)}`);
/** The same, to the cent: for a balance somebody typed. */
export const exactAmount = guardMoney((n: number, currency: string) => `${n < 0 ? "-" : ""}${currency} ${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`);

export const STATE_WORDS: Record<CashState, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  OK: { label: "OK", tone: "success" }, BELOW_LEVEL: { label: "Runs low", tone: "warning" }, BELOW_ZERO: { label: "Runs out", tone: "danger" }, UNKNOWN: { label: "Not known yet", tone: "neutral" },
};
/** UNKNOWN with weeks that are worked out: there are figures, but something may be missing from them, so it is never good news. */
export const isUncertain = (f: Pick<CashForecast, "warning" | "lowest">) => f.warning.state === "UNKNOWN" && f.lowest !== null;
export const stateWords = (f: Pick<CashForecast, "warning" | "lowest">) => (isUncertain(f) ? { label: "Not certain", tone: "warning" as const } : STATE_WORDS[f.warning.state]);
export const isLow = (state: CashState) => state === "BELOW_LEVEL" || state === "BELOW_ZERO";

export const day = (d: string, year = false) => { const t = Date.parse(`${d}T00:00:00Z`); return Number.isNaN(t) ? "Unknown date" : new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...(year ? { year: "numeric" as const } : {}) }); };
export const weekText = (w: Pick<CashWeek, "from" | "to">) => (w.from === w.to ? day(w.from) : `${day(w.from)} to ${day(w.to)}`);
/** The answer names a week by its first day. */
export const weekIndex = (weeks: Pick<CashWeek, "from">[], from: string | null) => weeks.findIndex((w) => w.from === from);

/* ---- The two controls, kept in the address ---- */
export const MIN_CHANGE = -100, MAX_CHANGE = 200;
export function readChange(text: string | null): number | null {
  if (text === null || !/^[+-]?\d{1,3}$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= MIN_CHANGE && n <= MAX_CHANGE ? n + 0 : null;
}
type Params = { get(name: string): string | null; toString(): string };
export const readScenario = (p: Pick<Params, "get">): CashScenario => ({ includeSuggested: p.get("suggested") === "1", adSpendChange: readChange(p.get("adSpend")) ?? 0 });
export function writeScenario(p: Params, s: CashScenario): string {
  const next = new URLSearchParams(p.toString());
  if (s.includeSuggested) next.set("suggested", "1"); else next.delete("suggested");
  if (s.adSpendChange) next.set("adSpend", String(s.adSpendChange)); else next.delete("adSpend");
  return next.toString();
}
export const sameScenario = (a: CashScenario, b: CashScenario) => a.includeSuggested === b.includeSuggested && a.adSpendChange === b.adSpendChange;
export const changeText = (n: number) => (n > 0 ? `+${n}%` : `${n}%`);
export const scenarioText = (s: CashScenario) => `${s.includeSuggested ? "With" : "Without"} suggested stock orders, ad spend ${s.adSpendChange === 0 ? "as it is now" : `${s.adSpendChange > 0 ? "up" : "down"} ${Math.abs(s.adSpendChange)}%`}`;
/** That sales stay the same: in the server's own words, which it sends once ad spend is changed. */
export const salesNote = (assumptions: CashForecast["assumptions"]) => assumptions.find((a) => a.key === "ad_spend_change")?.text ?? "Sales stay the same when you change ad spend here.";

/* ---- What to fill in ---- */
/** What can leave a supplier payment out of weeks that are otherwise known. */
const STOCK_GAPS = ["payment_date", "purchase_total", "supplier_terms", "suggested_cost"];
/** The one thing to do first: the balance while there is none, what makes known weeks uncertain, else the first thing the server misses. */
export const firstMissing = (f: Pick<CashForecast, "balance" | "missing" | "warning" | "lowest">): MissingItem | null =>
  (f.balance === null ? f.missing.find((m) => m.key === "balance") : (isUncertain(f) ? f.missing.find((m) => STOCK_GAPS.includes(m.key)) : undefined) ?? f.missing[0]) ?? null;
/** The box on this tab that fills in each missing item we know. */
export const FIELD_ID: Record<string, string> = { balance: "cash-balance-amount", balance_currency: "cash-balance-amount", payment_currency_paid: "cash-balance-amount", cod_payout_delay: "cash-codPayoutDelayDays", card_payout_delay: "cash-cardPayoutDelayDays", low_cash_level: "cash-lowCashLevel" };
/** Pages that fill in what the server sends without a path. */
const BUYING_PLAN = "/app/business?tab=products&view=buying-plan";
const PAGE: Record<string, string> = { purchases: BUYING_PLAN, payment_date: BUYING_PLAN, purchase_total: BUYING_PLAN, supplier_terms: BUYING_PLAN, payment_method: "/app/integrations#shopify-integration" };
/** Where a missing item is filled in: a box on this tab, another page of the app, or nowhere we can link to. */
export function fixTarget({ key, fixPath }: Pick<MissingItem, "key" | "fixPath">): null | { field: string } | { href: string } {
  if (Object.hasOwn(FIELD_ID, key)) return { field: FIELD_ID[key]! };
  if (!fixPath) return Object.hasOwn(PAGE, key) ? { href: PAGE[key]! } : null;
  if (!/^\/app\/[^/]/.test(fixPath)) return null;
  const [route, query = ""] = fixPath.split("#")[0]!.split("?");
  return route === "/app/finance" && new URLSearchParams(query).get("tab") === "cash" ? { field: "cash-setup" } : { href: fixPath };
}
const LABELS: Record<string, string> = { DEPOSIT: "Deposit", BALANCE: "Balance", OTHER: "Other payment" };
export const paymentLabel = (label: string) => LABELS[label] ?? (/^[A-Z][A-Z_]*$/.test(label) ? label.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : label);

/* ---- Forms: an empty box is never 0 ---- */
/** A comma counts only between thousands (1,250): in "1250,50" it could mean cents, so that is asked again, never guessed. Arabic digits and separators are read too. */
export function parseSigned(text: string): number | null {
  const t = text.replace(/[\u200e\u200f\u061c]/g, "").trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".").replace(/٬/g, ",").replace(/^[\u2212\u2013]/, "-");
  return /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(t) ? Number(t.replace(/,/g, "")) + 0 : null;
}
export type BalanceDraft = { amount: string; date: string; note: string };
export function buildBalance(d: BalanceDraft, today: string): { errors: string[] } | { value: { amount: number; asOfDate: string; note: string | null } } {
  const errors: string[] = [], amount = parseSigned(d.amount);
  if (amount === null) errors.push("Enter the amount as a number, like 1250.50. Put a minus first if the account is overdrawn.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errors.push("Choose the date of this balance.");
  else if (d.date > today) errors.push("The date cannot be after today.");
  return errors.length || amount === null ? { errors } : { value: { amount, asOfDate: d.date, note: d.note.trim() || null } };
}
export const SETTINGS: { key: keyof CashSettings; label: string; hint: string; days: boolean }[] = [
  { key: "codPayoutDelayDays", label: "Days until cash on delivery is paid out", hint: "From delivery until the courier pays you.", days: true },
  { key: "cardPayoutDelayDays", label: "Days until card payments are paid out", hint: "From the order until the money is in your bank.", days: true },
  { key: "lowCashLevel", label: "Lowest cash you are comfortable with", hint: "You are warned when a week ends below this.", days: false },
];
/** Only what changed. An emptied box clears the setting with null. */
export function settingsChange(draft: Partial<Record<keyof CashSettings, string>>, stored: CashSettings): { errors: string[]; change: Partial<CashSettings> } {
  const errors: string[] = [], change: Partial<CashSettings> = {};
  for (const { key, label, days } of SETTINGS) {
    const text = draft[key];
    if (text === undefined) continue;
    const n = text.trim() === "" ? null : parseSigned(text);
    if (text.trim() !== "" && (n === null || n < 0 || (days && !Number.isInteger(n)))) errors.push(`${label}: enter ${days ? "a whole number of days" : "an amount"}, 0 or more, or leave it empty.`);
    else if (n !== stored[key]) change[key] = n;
  }
  return { errors, change };
}

/** Round steps for one axis that holds the money in, the money out and the balance, below zero too. */
export function axis(values: number[]): { min: number; max: number; ticks: number[] } {
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values), span = hi - lo || 1, p = 10 ** Math.floor(Math.log10(span / 4));
  const step = ([1, 2, 2.5, 5].find((s) => span / 4 <= s * p) ?? 10) * p;
  const from = Math.floor(lo / step), to = Math.max(Math.ceil(hi / step), from + 1);
  return { min: from * step, max: to * step, ticks: Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step) };
}
