import type { AnalyticsWindow, MetaMetrics, MetricChanges, Pagination } from "@/modules/analytics/analytics.types";

export type AdvertisingAnalyticsOverview = {
  window: AnalyticsWindow;
  connection: {
    connected: boolean;
    status: string;
    configured: boolean;
  };
  selectedAdAccounts: number;
  entityCounts: {
    campaigns: number;
    ads: number;
  };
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

export type AdExposureScopeType =
  | "PRODUCT"
  | "PRODUCT_OPTION"
  | "VARIANT"
  | "MULTI_PRODUCT"
  | "COLLECTION"
  | "STORE"
  | "UNKNOWN";

export type AdExposureAttributionPrecision =
  | "EXACT_PRODUCT"
  | "SHARED_MULTI_PRODUCT"
  | "COLLECTION"
  | "STORE"
  | "UNKNOWN";

export type AdExposureTargetProduct = {
  product: {
    id: string;
    shopifyProductId: string;
    title: string;
    handle: string | null;
    status: string;
    imageUrl?: string | null;
  };
  variants: Array<{
    id: string;
    shopifyVariantId: string;
    title: string;
    displayName?: string | null;
    sku?: string | null;
  }>;
  optionSelectors: unknown[];
  relationship: "DIRECT" | "COLLECTION_MEMBER";
  collectionPosition: number | null;
  allocatedAdSpend: number | null;
  inventory: {
    available: number;
    incoming: number;
    committed: number;
    onHand: number;
  } | null;
  recentObservedUnitsPerDay: number | null;
  daysCover: number | null;
};

export type AdExposureTargetCollection = {
  id: string;
  shopifyCollectionId: string;
  title: string;
  handle: string | null;
  confidence: number;
  merchantConfirmed: boolean;
  source: string;
  landingUrl: string | null;
  productCount: number;
  membersReturned: number;
  membersTruncated: boolean;
};

export type AdExposureItem = {
  ad: MetaAdAnalyticsEntity;
  currency: string;
  scope: {
    type: AdExposureScopeType;
    confidence: number;
    evidence: unknown;
    merchantConfirmed: boolean;
    evidenceQuality: "HIGH" | "MEDIUM" | "LOW";
    attributionPrecision: AdExposureAttributionPrecision;
  };
  current: MetaMetrics;
  comparison: MetaMetrics;
  change: MetricChanges<MetaMetrics>;
  targets: {
    products: AdExposureTargetProduct[];
    collections: AdExposureTargetCollection[];
  };
  limitations: Array<{ code: string; message: string }>;
};

export type AdExposureMethodology = {
  advertising: string;
  mapping: string;
  sharedExposure: string;
  collectionMembership: string;
  inventory: string;
  prediction: "NONE" | string;
};

export type AdExposureList = {
  window: AnalyticsWindow;
  methodology: AdExposureMethodology;
  items: AdExposureItem[];
  pagination: Pagination;
};

export type AdExposureDetail = {
  window: AnalyticsWindow;
  methodology: AdExposureMethodology;
} & AdExposureItem;
