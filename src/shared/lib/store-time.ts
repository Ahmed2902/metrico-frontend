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

/** The instant (ISO, UTC) at which a store calendar day starts or ends in the store's timezone, so a day filter matches the store's own day. */
export function storeDayBound(date: string, edge: "start" | "end", timeZone: string): string {
  const zone = validTimezone(timeZone);
  const [y, m, d] = date.split("-").map(Number);
  const wall = edge === "start" ? Date.UTC(y!, m! - 1, d!, 0, 0, 0, 0) : Date.UTC(y!, m! - 1, d!, 23, 59, 59, 999);
  const offsetAt = (instant: number) => {
    const p = new Map(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(instant)).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(Number(p.get("year")), Number(p.get("month")) - 1, Number(p.get("day")), Number(p.get("hour")), Number(p.get("minute")), Number(p.get("second")));
    return asUtc - Math.floor(instant / 1000) * 1000;
  };
  // Two passes so a day that crosses a daylight-saving change still lands on the right instant.
  let instant = wall - offsetAt(wall);
  instant = wall - offsetAt(instant);
  return new Date(instant).toISOString();
}
