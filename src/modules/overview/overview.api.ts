import type { OverviewAnalytics } from "@/modules/analytics/analytics.types";
import type { PerformanceAnalytics } from "@/modules/analytics/performance.types";
import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import { storeApi } from "@/shared/lib/store-api";

export type OverviewDashboardResponse = {
  overview: OverviewAnalytics;
  sections: {
    intelligence:
      | {
          available: true;
          data: {
            evaluatedAt: string;
            recommendations: IntelligenceRecommendation[];
            highPriorityCount: number;
          };
        }
      | { available: false; data: null };
    inventory:
      | {
          available: true;
          data: {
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
          };
        }
      | { available: false; data: null };
    recentOrders:
      | {
          available: true;
          data: Array<{
            id: string;
            name: string;
            shopifyCreatedAt: string;
            processedAt: string | null;
            currencyCode: string;
            currentTotalAmount: number;
            currentQuantity: number;
          }>;
        }
      | { available: false; data: null };
    topProducts?:
      | {
          available: true;
          data: Array<{
            product: { id: string; title: string };
            orderCount: number;
            netUnits: number;
            netRevenue: number;
          }>;
        }
      | { available: false; data: null };
    performance:
      | { available: true; data: PerformanceAnalytics }
      | { available: false; data: null };
  };
};

export function getOverviewDashboard(
  storeId: string,
  options: { fresh?: boolean; days?: number } = {},
) {
  const query = new URLSearchParams({ days: String(options.days ?? 30) });
  if (options.fresh) query.set("fresh", "true");
  return storeApi<OverviewDashboardResponse>(
    storeId,
    `/analytics/dashboard?${query.toString()}`,
  );
}
