/* A sheet is the one shape of every newer report section (backend: `sheet: 1`): figures, tables and notes, all worked out by the server. Pure functions: only the way a value is written is decided here.
   Null is Unknown, never 0. A text cell is shown as it came: "-" means that it does not apply, so an unknown cell says "Unknown" in words here and not the dash of the other pages. */
export type SheetUnit = "MONEY" | "COUNT" | "PERCENT" | "RATIO" | "DATE" | "TEXT";
export type SheetFigure = { key: string; label: string; unit: SheetUnit; value: number | null; /** Only a part is known. */ atLeast: boolean; changePct: number | null; goodWhen: "UP" | "DOWN" | "NONE" };
export type SheetCell = number | string | null;
export type SheetTable = { key: string; title: string; /** Said when there are no rows. */ empty: string; /** The most important first. */ columns: { label: string; unit: SheetUnit }[]; rows: { label: string; detail: string | null; values: SheetCell[] }[]; /** Rows that are left out. */ more: number; /** Small groups a shared link leaves out for privacy. */ rowsSuppressedRows?: number };
export type Sheet = {
  sheet: 1; title: string; currency: string | null; /** Of the moment it was made, not of a period. */ asOf: string | null;
  /** Null: nothing is compared at all. */ comparison: { from: string; to: string; complete: boolean; note: string | null } | null;
  figures: SheetFigure[]; tables: SheetTable[]; tablesSuppressedRows?: number; notes: string[];
};
export const isSheet = (x: unknown): x is Sheet => typeof x === "object" && x !== null && (x as { sheet?: unknown }).sheet === 1 && Array.isArray((x as Sheet).figures) && Array.isArray((x as Sheet).tables);

const number = (n: number, digits: number) => n.toLocaleString("en-US", { maximumFractionDigits: digits });
/** A value in words, or null when it is not known. */
export function cellText(value: SheetCell | undefined, unit: SheetUnit, currency: string | null, date: (iso: string) => string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return unit === "DATE" && /^\d{4}-\d{2}-\d{2}/.test(value) ? date(value) : value;
  if (!Number.isFinite(value)) return null;
  // Two decimals or none: 679.90, never 679.9.
  if (unit === "MONEY") { const digits = Math.abs(value) >= 1000 || Number.isInteger(value) ? 0 : 2; return `${currency ?? ""} ${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`.trim(); }
  if (unit === "PERCENT") return `${number(value, 1)}%`;
  if (unit === "RATIO") return `${value.toFixed(2)}x`;
  return number(value, 2);
}
/** A sentence of the server with its dates written as on the rest of the page. */
export const withDates = (text: string, date: (iso: string) => string) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, date);
/** Numbers stand at the end of their column, words at the start. */
export const atEnd = (unit: SheetUnit) => unit !== "TEXT" && unit !== "DATE";
export const hiddenText = (n: number) => `${n} small ${n === 1 ? "group is" : "groups are"} hidden for privacy.`;
/** The change beside a figure. Null: nothing is said about it. */
export function figureChange(f: SheetFigure, comparison: Sheet["comparison"]): { text: string; tone: "good" | "bad" | "flat" } | null {
  if (!comparison?.complete) return null;
  // A share has no change of its own.
  if (f.unit === "PERCENT") return null;
  if (f.changePct === null) return { text: "No comparison", tone: "flat" };
  const tone = f.changePct === 0 || f.goodWhen === "NONE" ? "flat" : (f.changePct > 0) === (f.goodWhen === "UP") ? "good" : "bad";
  return { text: `${f.changePct > 0 ? "+" : ""}${number(f.changePct, 1)}%`, tone };
}
