import type {
  AnalyticsRange,
  CustomerAnalytics,
  OverviewAnalytics,
} from "@/modules/analytics/analytics.types";
import type { PerformanceAnalytics } from "@/modules/analytics/performance.types";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import type { PixelAttributionList } from "@/modules/pixel/pixel-attribution.types";
import { storeApi } from "@/shared/lib/store-api";

type DashboardSection<T> =
  | { available: true; data: T }
  | { available: false; data: null };

export type OverviewDashboardResponse = {
  overview: OverviewAnalytics;
  sections: {
    intelligence: DashboardSection<{
      evaluatedAt: string;
      recommendations: IntelligenceRecommendation[];
      highPriorityCount: number;
    }>;
    inventory: DashboardSection<{
      inventoryMode: string;
      items: Array<{
        inventoryItemId: string;
        product: { id: string; title: string };
        variant: { id: string; title: string; displayName: string | null };
        available: number;
        incoming: number;
        unitsSoldInWindow: number;
        unitsPerDay: number;
        daysCover: number | null;
      }>;
    }>;
    recentOrders: DashboardSection<Array<{
      id: string;
      name: string;
      shopifyCreatedAt: string;
      processedAt: string | null;
      currencyCode: string;
      currentTotalAmount: number;
      currentQuantity: number;
    }>>;
    topProducts?: DashboardSection<Array<{
      product: { id: string; title: string };
      orderCount: number;
      netUnits: number;
      netRevenue: number;
    }>>;
    performance: DashboardSection<PerformanceAnalytics>;
    customers?: DashboardSection<CustomerAnalytics>;
    acquisitionSources?: DashboardSection<PixelAttributionList>;
  };
};

export function getOverviewDashboard(
  storeId: string,
  options: AnalyticsRange & { fresh?: boolean } = {},
) {
  const query = new URLSearchParams();
  if (options.from && options.to) {
    query.set("from", options.from);
    query.set("to", options.to);
    if (options.days) query.set("days", String(options.days));
  } else {
    query.set("days", String(options.days ?? 30));
  }
  if (options.fresh) query.set("fresh", "true");
  return storeApi<OverviewDashboardResponse>(
    storeId,
    `/analytics/dashboard?${query.toString()}`,
  );
}
