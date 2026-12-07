/* Shared filter contract (AHM-153, AHM-53). Every screen reads these URL params through
   parseSharedFilters and writes them through applySharedFilters, so links keep filters.

     days      7 | 14 | 30 | 90        preset period ending today (store timezone); default 30
     from, to  YYYY-MM-DD              custom range, inclusive, store calendar dates (wins over days)
     compare   previous | year | none  comparison period; default previous
     currency  ISO 4217 code           display currency; absent = the store's currency
   The legacy keys provider and accountId are carried by navigation but owned by Ads screens. */
import { storeToday } from "../lib/store-time";

export const SHARED_FILTER_KEYS = ["days", "from", "to", "compare", "currency"] as const;
/** Keys the sidebar and in-app links forward from one area to another. */
export const FORWARDED_QUERY_KEYS = ["provider", "accountId", ...SHARED_FILTER_KEYS, "period"] as const;

export type ComparePeriod = "previous" | "year" | "none";
export const PRESET_DAYS = [7, 14, 30, 90] as const;
export type PresetDays = (typeof PRESET_DAYS)[number];

export type SharedFilters = {
  from: string;
  to: string;
  days: number;
  preset: PresetDays | null;
  compare: ComparePeriod;
  comparison: { from: string; to: string } | null;
  currency: string | null;
};

type ParamsLike = { get(name: string): string | null };

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const value = new Date(Date.UTC(y!, m! - 1, d! + days));
  return value.toISOString().slice(0, 10);
}

export function inclusiveDays(from: string, to: string): number {
  return Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

function validDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function comparisonRange(from: string, to: string, compare: ComparePeriod) {
  if (compare === "none") return null;
  if (compare === "year") {
    const shift = (date: string) => {
      const [y, m, d] = date.split("-").map(Number);
      const moved = new Date(Date.UTC(y! - 1, m! - 1, d!));
      // 29 Feb of a leap year has no equivalent last year: clamp to 28 Feb.
      return moved.getUTCMonth() !== m! - 1 ? new Date(Date.UTC(y! - 1, m! - 1, 28)).toISOString().slice(0, 10) : moved.toISOString().slice(0, 10);
    };
    return { from: shift(from), to: shift(to) };
  }
  const length = inclusiveDays(from, to);
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

export function parseSharedFilters(params: ParamsLike, timeZone: string, now = new Date()): SharedFilters {
  const today = storeToday(timeZone, now);
  const from = params.get("from");
  const to = params.get("to");
  let range: { from: string; to: string; preset: PresetDays | null } | null = null;
  if (validDate(from) && validDate(to)) {
    const length = inclusiveDays(from, to);
    if (length >= 1 && length <= 365) range = { from, to, preset: null };
  }
  if (!range) {
    const days = Number(params.get("days"));
    const preset = (PRESET_DAYS as readonly number[]).includes(days) ? (days as PresetDays) : 30;
    range = { from: addDays(today, -(preset - 1)), to: today, preset };
  }
  const raw = params.get("compare");
  const compare: ComparePeriod = raw === "year" || raw === "none" ? raw : "previous";
  const currencyRaw = params.get("currency")?.trim().toUpperCase();
  return {
    from: range.from,
    to: range.to,
    days: inclusiveDays(range.from, range.to),
    preset: range.preset,
    compare,
    comparison: comparisonRange(range.from, range.to, compare),
    currency: currencyRaw && /^[A-Z]{3}$/.test(currencyRaw) ? currencyRaw : null,
  };
}

export type FilterPatch = {
  preset?: PresetDays;
  range?: { from: string; to: string };
  compare?: ComparePeriod;
  currency?: string | null;
};

/** Write a change into a copy of the params. Other params are left alone; defaults are omitted. */
export function applySharedFilters(params: URLSearchParams, patch: FilterPatch): URLSearchParams {
  const next = new URLSearchParams(params);
  if (patch.preset) {
    next.delete("from");
    next.delete("to");
    if (patch.preset === 30) next.delete("days");
    else next.set("days", String(patch.preset));
  }
  if (patch.range) {
    next.set("from", patch.range.from);
    next.set("to", patch.range.to);
    next.set("days", String(inclusiveDays(patch.range.from, patch.range.to)));
  }
  if (patch.compare) {
    if (patch.compare === "previous") next.delete("compare");
    else next.set("compare", patch.compare);
  }
  if (patch.currency !== undefined) {
    if (patch.currency) next.set("currency", patch.currency.toUpperCase());
    else next.delete("currency");
  }
  return next;
}

/** Copy the forwarded keys from the current query onto another in-app path. */
export function carryFilters(href: string, source: ParamsLike): string {
  // A #section stays at the end of the link; it is not part of the query.
  const hashAt = href.indexOf("#");
  const hash = hashAt === -1 ? "" : href.slice(hashAt);
  const [path, existing = ""] = (hashAt === -1 ? href : href.slice(0, hashAt)).split("?");
  const next = new URLSearchParams(existing);
  for (const key of FORWARDED_QUERY_KEYS) {
    const value = source.get(key);
    if (value && !next.has(key)) next.set(key, value);
  }
  const query = next.toString();
  return `${query ? `${path}?${query}` : path!}${hash}`;
}

/** In-app paths whose pages read the shared filters. Settings, Connections and tools do not. */
export function pathReadsFilters(path: string): boolean {
  return path.startsWith("/app/") && !/^\/app\/(settings|integrations|developer|testing|design-system)(\/|$)/.test(path);
}
