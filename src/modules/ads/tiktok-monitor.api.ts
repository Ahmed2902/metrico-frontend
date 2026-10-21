import { storeApi } from "@/shared/lib/store-api";

export type TikTokMonitorLevel = "campaigns" | "groups" | "ads";

export type TikTokMonitorMetric = {
  currency: string | null;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  roas: number | null;
  ctr: number | null;
  cpc: number | null;
};

export type TikTokMonitorResponse = {
  connection: {
    status: string;
    configured: boolean;
    selectedAdvertisers: number;
    lastSyncedAt: string | null;
  };
  window: { days: number; from: string; to: string };
  counts: { campaigns: number; groups: number; ads: number };
  summary: {
    rowCount: number;
    currencies: Array<TikTokMonitorMetric & { rowCount: number; frequency: number | null }>;
  };
  hierarchy: {
    level: TikTokMonitorLevel;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    items: Array<{
      id: string;
      externalId: string;
      name: string;
      status: string | null;
      secondaryStatus: string | null;
      parentName: string | null;
      objective: string | null;
      thumbnailUrl: string | null;
      targetScope: string | null;
      metric: TikTokMonitorMetric | null;
    }>;
  };
};

export function getTikTokMonitor(
  storeId: string,
  input: {
    days: number;
    from?: string;
    to?: string;
    level: TikTokMonitorLevel;
    page: number;
    limit?: number;
    fresh?: boolean;
  },
) {
  const query = new URLSearchParams({
    days: String(input.days),
    level: input.level,
    page: String(input.page),
    limit: String(input.limit ?? 50),
  });
  if (input.fresh) query.set("fresh", "true");
  if (input.from && input.to) { query.set("from", input.from); query.set("to", input.to); }
  return storeApi<TikTokMonitorResponse>(storeId, `/analytics/tiktok-monitor?${query.toString()}`);
}
