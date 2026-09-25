import type { AnalyticsWindow } from "./analytics.types";

export type CollectionPerformanceMetrics = {
  orderCount: number;
  soldUnits: number;
  refundedUnits: number;
  netUnits: number;
  productRevenue: number;
  refunds: number;
  netProductRevenue: number;
};

export type CollectionPerformanceDetail = {
  window: AnalyticsWindow;
  currency: string;
  methodology: string;
  membershipSnapshot: "CURRENT";
  collection: { id: string; title: string };
  current: CollectionPerformanceMetrics;
  comparison: CollectionPerformanceMetrics;
  change: Partial<Record<keyof CollectionPerformanceMetrics, number | null>>;
  daily: Array<CollectionPerformanceMetrics & { date: string }>;
  topProducts: Array<{
    product: { id: string; title: string };
    orderCount: number;
    netUnits: number;
    netRevenue: number;
  }>;
};
