import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import type { AdvertisingAnalyticsRange } from "./ads-analytics.api";

type SearchParamsLike = { get(name: string): string | null };

export function advertisingRangeFromSearchParams(searchParams: SearchParamsLike): AdvertisingAnalyticsRange {
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  const rawDays = Number(searchParams.get("days"));
  const days = Number.isInteger(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : undefined;
  const canonicalAccountId = searchParams.get("metaAccountId") ? searchParams.get("accountId") || undefined : undefined;
  const accountId = searchParams.get("metaAccountId") || searchParams.get("accountId") || undefined;
  const currency = searchParams.get("currency") || undefined;

  if (from && to) return { from, to, days, accountId, canonicalAccountId, currency };
  return { days: days ?? 30, accountId, canonicalAccountId, currency };
}

export function advertisingDetailHref(path: string, range: AnalyticsRange & { canonicalAccountId?: string; currency?: string }, accountId?: string) {
  const params = new URLSearchParams();
  if (range.from && range.to) {
    params.set("from", range.from);
    params.set("to", range.to);
    if (range.days != null) params.set("days", String(range.days));
  } else if (range.days != null) {
    params.set("days", String(range.days));
  }
  if (range.canonicalAccountId) {
    params.set("provider", "META");
    params.set("accountId", range.canonicalAccountId);
    // Only Meta detail readers require the native selected account identifier.
    if (accountId && /\/app\/ads\/(campaigns|ad-sets|ads|creatives)\/[^/]+$/.test(path)) params.set("metaAccountId", accountId);
  } else if (accountId) params.set("accountId", accountId);
  if (range.currency) params.set("currency", range.currency);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
