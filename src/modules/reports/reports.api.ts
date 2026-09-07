import type { OverviewAnalytics } from "@/modules/analytics/analytics.types";
import type { IntelligenceSnapshot } from "@/modules/intelligence/intelligence.types";
import { storeApi } from "@/shared/lib/store-api";

export type HistoricalReportResponse = {
  overview: OverviewAnalytics;
  sections: {
    intelligence:
      | { available: true; data: IntelligenceSnapshot }
      | { available: false; data: null };
  };
};

export function getHistoricalReport(
  storeId: string,
  options: { fresh?: boolean } = {},
) {
  const query = new URLSearchParams({ days: "30" });
  if (options.fresh) query.set("fresh", "true");
  return storeApi<HistoricalReportResponse>(storeId, `/analytics/report?${query.toString()}`);
}
