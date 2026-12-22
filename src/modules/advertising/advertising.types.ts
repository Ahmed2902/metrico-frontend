import type { ConnectionStatus } from "@/modules/shopify/shopify.types";

export type Paged<T> = { items: T[]; total: number; page?: number; limit?: number };

export type MetaStatus = {
  connected: boolean;
  status: ConnectionStatus;
  configured: boolean;
  connection: null | {
    id: string;
    metaUserId: string;
    metaBusinessId: string | null;
    scopes: string[];
    apiVersion: string;
    tokenExpiresAt: string | null;
    lastSyncedAt: string | null;
  };
  adAccounts: Array<{
    metaAccountId: string;
    name: string;
    status: string | null;
    currency: string;
  }>;
  catalogs: Array<{ metaCatalogId: string; name: string; productCount?: number | null }>;
};

export type MetaAssets = {
  businesses: Array<{ id: string; name?: string | null }>;
  adAccounts: Array<{
    id: string;
    accountId?: string | null;
    name: string;
    accountStatus?: string | null;
    currency?: string | null;
    timezoneName?: string | null;
  }>;
  catalogs: Array<{
    id: string;
    name: string;
    businessId?: string | null;
    ownerBusinessId?: string | null;
    productCount?: number | null;
  }>;
  permissions: { granted: string[] };
};

export type TikTokStatus = null | {
  id: string;
  status: ConnectionStatus;
  businessCenterId: string | null;
  selectedAdvertiserIds: string[];
  selectedCatalogIds: string[];
  scopes: string[];
  apiVersion: string;
  lastSyncedAt: string | null;
};

export type TikTokAssets = {
  businessCenters: Array<{ id: string; name: string; status?: string | null; currency?: string | null; timezone?: string | null }>;
  advertisers: Array<{ advertiserId: string; name: string; status?: string | null; currency?: string | null; timezone?: string | null }>;
  catalogs: Array<{
    tiktokCatalogId: string;
    name: string;
    businessCenterId?: string | null;
    catalogType?: string | null;
    vertical?: string | null;
    region?: string | null;
    currency?: string | null;
    productCount?: number | null;
  }>;
  permissions: { granted: string[] };
};

export type MetaCampaign = {
  metaCampaignId: string;
  name: string;
  status?: string | null;
  configuredStatus?: string | null;
  effectiveStatus: string | null;
  objective: string | null;
  buyingType?: string | null;
  bidStrategy: string | null;
  dailyBudgetMinor: string | null;
  lifetimeBudgetMinor: string | null;
  budgetRemainingMinor?: string | null;
  spendCapMinor?: string | null;
  startTime?: string | null;
  stopTime?: string | null;
  metaCreatedAt?: string | null;
  metaUpdatedAt: string | null;
  adAccount: { metaAccountId: string; name: string; currency: string };
};

export type MetaAdSet = {
  metaAdSetId: string;
  name: string;
  status?: string | null;
  configuredStatus?: string | null;
  effectiveStatus: string | null;
  dailyBudgetMinor: string | null;
  lifetimeBudgetMinor: string | null;
  budgetRemainingMinor?: string | null;
  dailySpendCapMinor?: string | null;
  lifetimeSpendCapMinor?: string | null;
  bidStrategy?: string | null;
  bidAmountMinor?: string | null;
  billingEvent?: string | null;
  optimizationGoal?: string | null;
  destinationType?: string | null;
  isDynamicCreative?: boolean | null;
  learningStageInfo?: unknown;
  startTime?: string | null;
  endTime?: string | null;
  metaCreatedAt?: string | null;
  metaUpdatedAt?: string | null;
  campaign: { metaCampaignId: string; name: string };
  adAccount: { metaAccountId: string; name: string; currency: string };
};

export type MetaAd = {
  metaAdId: string;
  name: string;
  configuredStatus?: string | null;
  effectiveStatus: string | null;
  conversionDomain?: string | null;
  targetScope: string;
  targetScopeConfidence: string | null;
  metaCreatedAt?: string | null;
  metaUpdatedAt?: string | null;
  campaign: { metaCampaignId: string; name: string };
  adSet: { metaAdSetId: string; name: string; learningStageInfo?: unknown };
  creative: null | {
    metaCreativeId?: string;
    name: string | null;
    title: string | null;
    body: string | null;
    callToActionType?: string | null;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    videoId: string | null;
    linkUrl: string | null;
    linkDeepLinkUrl?: string | null;
    objectUrl?: string | null;
    productSetId?: string | null;
  };
  adAccount: { metaAccountId: string; name: string; currency: string };
};

export type MetaInsight = {
  date: string;
  accountCurrency: string;
  spend: string;
  impressions: string;
  clicks: string;
  ctr: string | null;
  cpc: string | null;
  cpm: string | null;
  frequency: string | null;
  campaign: { metaCampaignId: string; name: string } | null;
  adSet: { metaAdSetId: string; name: string; learningStageInfo?: unknown } | null;
  ad: { metaAdId: string; name: string } | null;
  actions: Array<{ kind: string; actionType: string; value: string }>;
};

export type TikTokCampaign = {
  tiktokCampaignId: string;
  name: string;
  objectiveType: string | null;
  campaignType?: string | null;
  operationStatus: string | null;
  secondaryStatus?: string | null;
  budgetMode: string | null;
  budget: string | null;
  deepBidType?: string | null;
  roasBid?: string | null;
  isSmartPerformance?: boolean | null;
  tiktokCreatedAt?: string | null;
  tiktokUpdatedAt: string | null;
  advertiser: { advertiserId: string; name: string; currency: string | null; timezone: string | null };
};

export type TikTokAdGroup = {
  tiktokAdGroupId: string;
  name: string;
  operationStatus: string | null;
  secondaryStatus?: string | null;
  placementType?: string | null;
  promotionType?: string | null;
  optimizationGoal?: string | null;
  optimizationEvent?: string | null;
  billingEvent?: string | null;
  bidType?: string | null;
  bidPrice?: string | null;
  deepBidType?: string | null;
  roasBid?: string | null;
  budgetMode?: string | null;
  budget?: string | null;
  scheduleType?: string | null;
  scheduleStartTime?: string | null;
  scheduleEndTime?: string | null;
  catalogId?: string | null;
  productSetId?: string | null;
  tiktokCreatedAt?: string | null;
  tiktokUpdatedAt?: string | null;
  campaign: { tiktokCampaignId: string; name: string };
  advertiser: { advertiserId: string };
};

export type TikTokAd = {
  tiktokAdId: string;
  name: string;
  operationStatus: string | null;
  secondaryStatus: string | null;
  adFormat: string | null;
  creativeMaterialMode?: string | null;
  thumbnailUrl: string | null;
  adText: string | null;
  displayName?: string | null;
  callToAction?: string | null;
  landingPageUrl: string | null;
  targetScope: string;
  targetScopeConfidence: string | null;
  tiktokCreatedAt?: string | null;
  tiktokUpdatedAt?: string | null;
  campaign: { tiktokCampaignId: string; name: string };
  adGroup: { tiktokAdGroupId: string; name: string };
  advertiser: { advertiserId: string };
  productMappings?: Array<{
    confidence: string;
    isMerchantConfirmed: boolean;
    product: { id: string; title: string };
    variant?: { id: string; title: string } | null;
  }>;
};

export type TikTokInsight = {
  date: string;
  accountCurrency: string | null;
  spend: string;
  impressions: string;
  clicks: string;
  ctr: string | null;
  cpc: string | null;
  cpm: string | null;
  frequency: string | null;
  conversions: string | null;
  conversionValue: string | null;
  costPerConversion: string | null;
  roas: string | null;
  campaign: { tiktokCampaignId: string; name: string } | null;
  adGroup: { tiktokAdGroupId: string; name: string } | null;
  ad: { tiktokAdId: string; name: string } | null;
  advertiser: { advertiserId: string };
};

export type IntegrationSummary = {
  shopify: null | {
    id: string;
    status: ConnectionStatus;
    scopes: string[];
    apiVersion: string;
    installedAt: string;
    uninstalledAt: string | null;
    lastSyncedAt: string | null;
  };
  meta: null | {
    id: string;
    status: ConnectionStatus;
    scopes: string[];
    apiVersion: string;
    tokenExpiresAt: string | null;
    lastSyncedAt: string | null;
    adAccounts: Array<{ id: string; metaAccountId: string; name: string; status: string | null }>;
  };
  tiktok: null | {
    id: string;
    status: ConnectionStatus;
    scopes: string[];
    apiVersion: string;
    accessTokenExpiresAt: string | null;
    refreshTokenExpiresAt: string | null;
    lastSyncedAt: string | null;
    advertisers: Array<{ id: string; advertiserId: string; name: string; status: string | null }>;
  };
};

export type SyncRun = {
  id: string;
  provider: "SHOPIFY" | "META" | "TIKTOK";
  resourceType: string;
  mode: string | null;
  status: string;
  recordsRead: number;
  recordsWritten: number;
  /** Null for a run that is queued, or whose start was never recorded. */
  startedAt: string | null;
  finishedAt: string | null;
  lastError: string | null;
};

export type IntelligenceDecision = "SCALE" | "HOLD" | "REDUCE" | "PAUSE" | "TEST" | "MORE_DATA";

export type IntelligenceProviderSignal = {
  provider: "META" | "TIKTOK";
  currency: string | null;
  ads: number;
  activeAds: number;
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  roas: number | null;
};

export type IntelligenceRecommendation = {
  product: { id: string; title: string; status: string };
  decision: IntelligenceDecision;
  confidence: number;
  priority: number;
  headline: string;
  reasons: string[];
  evidence: {
    inventory: {
      tracked: boolean;
      available: number;
      incoming: number;
      runwayDays: number | null;
      nextRestockAt: string | null;
      restockDays: number | null;
    };
    commerce: { lookbackDays: number; unitsSold: number; orderCount: number; averageUnitsPerDay: number };
    mapping: { confidence: number | null; merchantConfirmed: boolean; sharedAdMapping: boolean };
    paid: {
      currency: string | null;
      currencyCompatible: boolean;
      spend: number | null;
      impressions: number;
      clicks: number;
      conversions: number;
      conversionValue: number | null;
      roas: number | null;
      ads: number;
      activeAds: number;
      providers: IntelligenceProviderSignal[];
    };
  };
};

export type IntelligenceResponse = {
  engine: { id: string; label: string; automaticMutations: boolean };
  generatedAt: string;
  window: { from: string; to: string; lookbackDays: number };
  readiness: {
    connections: { shopify: string | null; meta: string | null; tiktok: string | null };
    joinedProducts: number;
    recommendations: number;
  };
  counts: Record<IntelligenceDecision, number>;
  recommendations: IntelligenceRecommendation[];
};
