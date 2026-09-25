import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import type { AdvertisingAnalyticsRange } from "./ads-analytics.api";

type SearchParamsLike = { get(name: string): string | null };

export function advertisingRangeFromSearchParams(searchParams: SearchParamsLike): AdvertisingAnalyticsRange {
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  const rawDays = Number(searchParams.get("days"));
  const days = Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : undefined;
  const accountId = searchParams.get("accountId") || undefined;

  if (from && to) return { from, to, days, accountId };
  return { days: days ?? 30, accountId };
}

export function advertisingDetailHref(path: string, range: AnalyticsRange, accountId?: string) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  if (accountId) params.set("accountId", accountId);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
