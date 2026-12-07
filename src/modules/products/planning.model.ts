import type { PlanningHistoryItem, PlanningOverride, PlanningSource } from "./planning.api";

/* Words and checks for lead time, safety buffer and supplier. Pure functions. */

export const SOURCE_LABEL: Record<PlanningSource, string> = { VARIANT: "Set for this variant", PRODUCT: "From its product", STORE: "Store default", NONE: "Not set" };
export const daysText = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export type DaysCheck = { ok: true; value: number } | { ok: false; error: string };
/** Whole days from 0 to 365. */
export function parseDays(raw: string, label: string): DaysCheck {
  const t = raw.trim();
  if (!/^\d+$/.test(t)) return { ok: false, error: `${label} must be a whole number of days from 0 to 365.` };
  const n = Number(t);
  return n > 365 ? { ok: false, error: `${label} must be 365 days or fewer.` } : { ok: true, value: n };
}
/** A blank supplier is "none" (null). */
export function parseSupplier(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const t = raw.trim();
  if (t === "") return { ok: true, value: null };
  return t.length > 120 ? { ok: false, error: "Supplier must be 120 characters or fewer." } : { ok: true, value: t };
}
/** For an override form: a blank box means "follow the next level up" (null). */
export function parseOptionalDays(raw: string, label: string): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw.trim() === "") return { ok: true, value: null };
  const r = parseDays(raw, label);
  return r.ok ? { ok: true, value: r.value } : r;
}

/** What an override sets, in words: "Lead time 10 days · Supplier Acme" or null when it sets nothing. */
export function overrideSummary(o: Pick<PlanningOverride, "leadTimeDays" | "safetyBufferDays" | "supplierName">): string[] {
  return [o.leadTimeDays !== null ? `Lead time ${daysText(o.leadTimeDays)}` : null, o.safetyBufferDays !== null ? `Safety buffer ${daysText(o.safetyBufferDays)}` : null, o.supplierName !== null ? `Supplier ${o.supplierName}` : null].filter((x): x is string => x !== null);
}

const KEY_LABEL: Record<string, string> = { leadTimeDays: "Lead time", safetyBufferDays: "Safety buffer", supplierName: "Supplier", restockLeadTimeDays: "Lead time", lowStockThreshold: "Low-stock threshold", inventoryRestockLeadTimeDays: "Lead time", inventoryLowStockThreshold: "Low-stock threshold", inventorySafetyBufferDays: "Safety buffer", inventoryDefaultSupplier: "Supplier" };
/** A history value as text. Day fields get units, a missing value reads "follows the level above". */
export function describeValues(v: Record<string, unknown> | null): string {
  if (!v) return "nothing set";
  const parts = Object.entries(v).map(([k, val]) => {
    const label = KEY_LABEL[k] ?? k;
    if (val === null || val === undefined) return `${label}: follows the level above`;
    return `${label}: ${typeof val === "number" && /Days$/.test(k) ? daysText(val) : String(val)}`;
  });
  return parts.length ? parts.join(" · ") : "nothing set";
}
export const historyScope = (h: Pick<PlanningHistoryItem, "scope">) => (h.scope === "STORE" ? "Store default" : h.scope === "PRODUCT" ? "Product" : "Variant");

/** Days of cover after which stock counts as slow-moving: a whole number from 1 to 730. */
export function parseSlowDays(raw: string): DaysCheck {
  const t = raw.trim();
  if (!/^\d+$/.test(t) || Number(t) < 1) return { ok: false, error: "Slow-moving threshold must be a whole number of days from 1 to 730." };
  return Number(t) > 730 ? { ok: false, error: "Slow-moving threshold must be 730 days or fewer." } : { ok: true, value: Number(t) };
}
