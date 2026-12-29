import type { AnalyticsRange } from "@/modules/analytics/analytics.types";
import type { AdvertisingProviderFilter } from "@/modules/ads/components/AdvertisingProviderScope";
import { getLaunchScopedAdvertisingRead } from "@/modules/analytics/analytics.api";

export type AdvertisingDailyPoint = {
  date: string;
  currency: string;
  spend: number;
  purchaseValue: number | null;
  purchases: number | null;
  impressions: number;
  clicks: number;
};

export type AdvertisingDailyResponse = {
  window: {
    days: number;
    current: { from: string; to: string };
    comparison: { from: string; to: string };
  };
  provider: AdvertisingProviderFilter;
  accounts: Array<{
    id: string;
    provider: string;
    providerEntityId: string;
    name: string;
    currency: string | null;
  }>;
  points: AdvertisingDailyPoint[];
  /** The same days in the store currency, at the rate of each day. Null when every day is in it already; absent on an older server.
      `leftOut` names the currencies that have spend with no rate, and UNKNOWN for spend without a currency: that spend is not in these points. */
  converted?: { currency: string; points: AdvertisingDailyPoint[]; leftOut: string[] } | null;
  methodology: "CANONICAL_PROVIDER_DAILY_FACTS_NO_CURRENCY_CONVERSION";
};

export function getAdvertisingDaily(
  storeId: string,
  query: AnalyticsRange & {
    provider: AdvertisingProviderFilter;
    accountId?: string;
    currency?: string;
    adId?: string;
    campaignId?: string;
    groupId?: string;
  },
) {
  const params = new URLSearchParams();
  if (query.from && query.to) {
    params.set("from", query.from);
    params.set("to", query.to);
  }
  if (query.days != null) params.set("days", String(query.days));
  params.set("provider", query.provider);
  if (query.adId) params.set("adId", query.adId);
  if (query.campaignId) params.set("campaignId", query.campaignId);
  if (query.groupId) params.set("groupId", query.groupId);
  if (query.accountId) params.set("accountId", query.accountId);
  if (query.currency) params.set("currency", query.currency);
  return getLaunchScopedAdvertisingRead<AdvertisingDailyResponse>(
    storeId,
    `/analytics/advertising/unified/daily?${params.toString()}`,
    query,
  );
}
