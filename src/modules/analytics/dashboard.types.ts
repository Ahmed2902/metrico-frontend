import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";
import type { OverviewAnalytics } from "./analytics.types";

export type DashboardSection<T> =
  | { available: true; data: T }
  | { available: false; data: null };

export type DashboardInventoryPreview = {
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

export type DashboardRecentOrder = {
  id: string;
  name: string;
  shopifyCreatedAt: string;
  processedAt: string | null;
  currencyCode: string;
  currentTotalAmount: number;
  currentQuantity: number;
};

export type DashboardIntelligencePreview = {
  evaluatedAt: string;
  recommendations: IntelligenceRecommendation[];
  highPriorityCount: number;
};

export type DashboardAnalytics = {
  overview: OverviewAnalytics;
  sections: {
    inventory: DashboardSection<DashboardInventoryPreview>;
    intelligence: DashboardSection<DashboardIntelligencePreview>;
    recentOrders: DashboardSection<DashboardRecentOrder[]>;
  };
};
