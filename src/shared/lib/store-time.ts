/* Store-local time helpers (timezone authority: the store's IANA timezone, AHM-87).
   Dates are never shown in the viewer's browser timezone. */

export const FALLBACK_TIMEZONE = "UTC";

export function validTimezone(timeZone: string | null | undefined): string {
  if (!timeZone) return FALLBACK_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return FALLBACK_TIMEZONE;
  }
}

/** YYYY-MM-DD of `now` in the store's timezone. */
export function storeToday(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: validTimezone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const v = new Map(parts.map((p) => [p.type, p.value]));
  return `${v.get("year")}-${v.get("month")}-${v.get("day")}`;
}

/** "Africa/Cairo (UTC+02:00)" — the label shown next to every date filter. */
export function timezoneLabel(timeZone: string, now = new Date()): string {
  const zone = validTimezone(timeZone);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(now)
    .find((p) => p.type === "timeZoneName")?.value.replace("GMT", "UTC");
  return `${zone} (${!offset || offset === "UTC" ? "UTC+00:00" : offset})`;
}

/** Format an ISO instant or a YYYY-MM-DD store date in the store timezone, e.g. "Oct 24, 2026". */
export function formatStoreDate(value: string | Date, timeZone: string, options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }): string {
  const plainDate = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = plainDate ? new Date(`${value}T12:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  // A plain store date has no time: format it in UTC so it can't shift a day.
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: plainDate ? "UTC" : validTimezone(timeZone) }).format(date);
}
