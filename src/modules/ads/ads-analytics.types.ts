import type { AnalyticsWindow, MetaMetrics, MetricChanges, Pagination } from "@/modules/analytics/analytics.types";

export type AdvertisingAnalyticsOverview = {
  window: AnalyticsWindow;
  selectedAdAccounts: number;
  lastInsightsSyncedAt: string | null;
  attributionSettings: string[];
  currencies: Array<{
    currency: string;
    current: MetaMetrics;
    comparison: MetaMetrics;
    change: MetricChanges<MetaMetrics>;
  }>;
};

export type MetaCampaignAnalyticsEntity = {
  id: string;
  metaCampaignId: string;
  name: string;
  effectiveStatus: string | null;
  configuredStatus: string | null;
  objective: string | null;
  buyingType: string | null;
  bidStrategy: string | null;
  dailyBudgetMinor: string | number | null;
  lifetimeBudgetMinor: string | number | null;
  budgetRemainingMinor: string | number | null;
  startTime: string | null;
  stopTime: string | null;
};

export type MetaAdSetAnalyticsEntity = {
  id: string;
  metaAdSetId: string;
  name: string;
  effectiveStatus: string | null;
  configuredStatus: string | null;
  optimizationGoal: string | null;
  billingEvent: string | null;
  bidStrategy: string | null;
  bidAmountMinor: string | number | null;
  dailyBudgetMinor: string | number | null;
  lifetimeBudgetMinor: string | number | null;
  budgetRemainingMinor: string | number | null;
  startTime: string | null;
  endTime: string | null;
  campaign: { id: string; name: string; metaCampaignId: string };
};

export type MetaAdAnalyticsEntity = {
  id: string;
  metaAdId: string;
  name: string;
  effectiveStatus: string | null;
  configuredStatus: string | null;
  conversionDomain?: string | null;
  targetScope?: string | null;
  targetScopeConfidence?: string | number | null;
  campaign: { id: string; name: string; metaCampaignId: string };
  adSet: { id: string; name: string; metaAdSetId: string };
  creative: {
    id: string;
    metaCreativeId: string;
    name: string | null;
    title: string | null;
    body?: string | null;
    callToActionType?: string | null;
    imageUrl?: string | null;
    thumbnailUrl: string | null;
    videoId?: string | null;
    linkUrl?: string | null;
    instagramPermalinkUrl?: string | null;
  } | null;
};

export type MetaCreativeAnalyticsEntity = {
  id: string;
  metaCreativeId: string;
  name: string | null;
  title: string | null;
  body: string | null;
  callToActionType: string | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  videoId: string | null;
  linkUrl: string | null;
  instagramPermalinkUrl?: string | null;
  urlTags?: string | null;
};

export type MetaAnalyticsList<TEntity> = {
  window: AnalyticsWindow;
  pagination: Pagination;
  items: Array<{
    entity: TEntity;
    currency: string | null;
    current: MetaMetrics;
    comparison: MetaMetrics;
    change: MetricChanges<MetaMetrics>;
  }>;
};

export type MetaAnalyticsDetail<TEntity> = {
  window: AnalyticsWindow;
  entity: TEntity;
  currency: string | null;
  current: MetaMetrics;
  comparison: MetaMetrics;
  change: MetricChanges<MetaMetrics>;
  daily: Array<{ date: string } & MetaMetrics>;
  attributionSettings: string[];
};

export type CampaignAnalyticsList = MetaAnalyticsList<MetaCampaignAnalyticsEntity>;
export type AdSetAnalyticsList = MetaAnalyticsList<MetaAdSetAnalyticsEntity>;
export type AdAnalyticsList = MetaAnalyticsList<MetaAdAnalyticsEntity>;
export type CreativeAnalyticsList = MetaAnalyticsList<MetaCreativeAnalyticsEntity>;

export type CampaignAnalyticsDetail = MetaAnalyticsDetail<MetaCampaignAnalyticsEntity>;
export type AdSetAnalyticsDetail = MetaAnalyticsDetail<MetaAdSetAnalyticsEntity>;
export type AdAnalyticsDetail = MetaAnalyticsDetail<MetaAdAnalyticsEntity>;
export type CreativeAnalyticsDetail = MetaAnalyticsDetail<MetaCreativeAnalyticsEntity>;
