import type { AnalyticsWindow, CommerceMetrics, MetaMetrics } from "./analytics.types";

export type PerformanceAnalyticsMetrics = {
  commerce: CommerceMetrics;
  advertising: MetaMetrics;
  blended: {
    mer: number | null;
  };
};

export type PerformanceAnalyticsPoint = PerformanceAnalyticsMetrics & {
  date: string;
};

export type PerformanceAnalytics = {
  window: AnalyticsWindow;
  methodology: {
    commerceDate: string;
    advertisingDate: string;
    currency: string;
    mer: string;
  };
  granularity: "DAY";
  currency: string;
  advertisingCurrencyScope: "STORE_CURRENCY_ONLY";
  excludedMetaCurrencies: string[];
  alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE";
  summary: PerformanceAnalyticsMetrics;
  points: PerformanceAnalyticsPoint[];
};
