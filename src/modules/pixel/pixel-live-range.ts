import type { AnalyticsRange } from "@/modules/analytics/analytics.types";

function storeDate(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day!));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Pixel rollups update continuously, so dedicated storefront analytics include the current store day. */
export function pixelLiveRange(timeZone: string, days = 30, now = new Date()): AnalyticsRange {
  const to = storeDate(now, timeZone);
  return {
    days,
    from: addDays(to, -(days - 1)),
    to,
  };
}

/** Dashboard comparisons use completed store days so Pixel and commerce share the same window. */
export function pixelCompletedRange(timeZone: string, days = 30, now = new Date()): AnalyticsRange {
  const to = addDays(storeDate(now, timeZone), -1);
  return {
    days,
    from: addDays(to, -(days - 1)),
    to,
  };
}
