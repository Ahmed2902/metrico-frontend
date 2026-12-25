import type { IntelligenceRecommendation } from "@/modules/intelligence/intelligence.types";

export type UnifiedAdvertisingProvider =
  "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";
export type UnifiedProvider = Exclude<UnifiedAdvertisingProvider, "ALL">;
export type UnifiedConfidence = "LOW" | "MEDIUM" | "HIGH";
export type UnifiedQualityStatus = "HEALTHY" | "WARNING" | "BLOCKED";

export type UnifiedAnalyticsRange = {
  days?: number;
  from?: string;
  to?: string;
  provider?: UnifiedAdvertisingProvider;
  accountId?: string;
  currency?: string;
};

export type UnifiedAnalyticsListQuery = UnifiedAnalyticsRange & {
  entityId?: string;
  page?: number;
  limit?: number;
  campaignId?: string;
  groupId?: string;
  search?: string;
  linkState?: "ALL" | "NEEDS_REVIEW" | "LINKED";
};

export type UnifiedQualityItem = {
  code: string;
  status: UnifiedQualityStatus;
  surface: string;
  message: string;
  provider?: UnifiedProvider;
  accountId?: string;
  metrics?: Record<string, unknown>;
};

export type UnifiedAdvertisingAccount = {
  id: string;
  provider: UnifiedProvider;
  providerEntityId: string;
  name: string;
  currency: string | null;
};

export type UnifiedMetrics = {
  evidenceAvailable: boolean;
  sourceRows: number;
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
  providerConversions: number | null;
  providerConversionValue: number | null;
  providerRoas: number | null;
  reach?: null;
  latestSyncedAt?: string | null;
};

export type UnifiedMetricChange = {
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
  providerConversions: number | null;
  providerConversionValue: number | null;
  providerRoas: number | null;
  reach?: null;
};

export type UnifiedEvidenceRow = {
  provider?: UnifiedProvider;
  currency?: string | null;
  accountIds?: string[];
  account?: UnifiedAdvertisingAccount;
  current: UnifiedMetrics;
  comparison: UnifiedMetrics;
  change: UnifiedMetricChange;
  absoluteChange?: UnifiedMetricChange;
};

export type UnifiedOverview = {
  schemaVersion: string;
  truthModel: {
    commerce: "SHOPIFY";
    paidMedia: string;
    storefront: string;
    intelligence: string;
  };
  filters: {
    provider: UnifiedAdvertisingProvider;
    accountId: string | null;
    currency: string | null;
  };
  window: {
    current: { from: string; to: string };
    comparison: { from: string; to: string };
    days: number;
  };
  accounts: UnifiedAdvertisingAccount[];
  counts: Record<string, number>;
  providerEvidence: Array<
    UnifiedEvidenceRow & {
      provider: UnifiedProvider;
      currency: string | null;
      accountIds: string[];
    }
  >;
  accountEvidence: Array<
    UnifiedEvidenceRow & { account: UnifiedAdvertisingAccount }
  >;
  commerce: {
    current: Record<string, number | null>;
    comparison: Record<string, number | null>;
    change: Record<string, number | null>;
  };
  blendedEconomics: {
    currency: string;
    current: {
      compatiblePaidSpend: number | null;
      mer: number | null;
      adSpendRatio: number | null;
      contributionBeforeAdvertising: number | null;
      contributionAfterAdvertising: number | null;
      evidenceAvailable: boolean;
      missingAccountIds: string[];
      unknownCurrencyAccountIds?: string[];
      excludedCurrencyAccountIds?: string[];
    };
    comparison: {
      compatiblePaidSpend: number | null;
      mer: number | null;
      adSpendRatio: number | null;
      contributionBeforeAdvertising: number | null;
      contributionAfterAdvertising: number | null;
      evidenceAvailable: boolean;
      missingAccountIds: string[];
      unknownCurrencyAccountIds?: string[];
      excludedCurrencyAccountIds?: string[];
    };
    change: Record<string, number | null>;
    absoluteChange?: Record<string, number | null>;
    limitations?: string[];
  };
  dataQuality: {
    confidence: UnifiedConfidence;
    items: UnifiedQualityItem[];
    confidenceMethodology?: string;
  };
  capabilities: {
    reach: { available: false; reason: string };
    providerAttribution: { canSumAsUniqueRevenue: false; reason: string };
  };
  methodology: Record<string, string>;
};

export type UnifiedPaidEntityIdentity = {
  id: string;
  providerEntityId: string;
  kind: "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE";
  name: string;
  status: string | null;
  effectiveStatus: string | null;
  account: UnifiedAdvertisingAccount;
  campaign?: { id: string; providerEntityId: string; name: string };
  group?: {
    id: string;
    providerEntityId: string;
    kind: string;
    name: string;
  } | null;
  metadata: Record<string, unknown>;
};

export type UnifiedPaidEntityItem = {
  videoRetention?:
    import("@/modules/ads/ads-analytics.types").CreativeVideoRetention | null;
  entity: UnifiedPaidEntityIdentity;
  currency: string | null;
  current: Omit<UnifiedMetrics, "reach" | "latestSyncedAt">;
  comparison: Omit<UnifiedMetrics, "reach" | "latestSyncedAt">;
  change: Omit<UnifiedMetricChange, "reach">;
  intelligence: {
    confidence: UnifiedConfidence;
    signals: Array<{
      code: string;
      severity: "INFO" | "WARNING" | "HIGH";
      conclusion: string;
      evidence: Record<string, number | null>;
    }>;
    limitations: string[];
  };
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
};

export type UnifiedPaidEntityList = {
  schemaVersion: string;
  entityKind: "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE";
  filters: UnifiedOverview["filters"];
  window: UnifiedOverview["window"];
  attributionMeaning: string;
  items: UnifiedPaidEntityItem[];
  pagination: Pagination;
  capabilities: {
    groupVocabulary: "GROUP";
    groupKinds: string[];
    providerSpecificCreativeEvidence: boolean;
    pmaxFakeAdsCreated: false;
  };
};

export type UnifiedProductAdvertising = {
  evidenceAvailable: boolean;
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  providerConversions: number | null;
  providerConversionValue: number | null;
  byProvider: Array<{
    provider: UnifiedProvider;
    spend: number;
    impressions: number;
    clicks: number;
    providerConversions: number | null;
    providerConversionValue: number | null;
  }>;
};

export type UnifiedProductAdsItem = {
  product: {
    id: string;
    shopifyProductId: string;
    title: string;
    status: string;
  };
  mapping: {
    confidence: number;
    merchantConfirmed: boolean;
    exactMappedAdCount: number;
    /** How the product's mapped spend was mapped. Older servers do not send it. */
    mappedSpendByMethod?: { current: MappingMethodSpend[]; comparison: MappingMethodSpend[] };
    limitations: string[];
    evidence: Array<{
      provider: UnifiedProvider;
      account: UnifiedAdvertisingAccount;
      mappingType: "EXACT" | "SHARED" | "AMBIGUOUS";
      granularity: string;
      source: string;
      confidence: number;
      evidence: Record<string, unknown> | null;
      merchantConfirmed: boolean;
      ad: {
        id: string;
        providerEntityId: string;
        name: string;
        targetScope: string | null;
      };
      campaign?: { id: string; providerEntityId: string; name: string } | null;
      group?: {
        id: string;
        providerEntityId: string;
        kind: string;
        name: string;
      } | null;
    }>;
  };
  current: {
    commerce: {
      evidenceAvailable: boolean;
      netProductRevenue: number | null;
      contributionBeforeAds: number | null;
      netUnits: number | null;
      costCoverage: number | null;
      /** The reason of each null field. Absent on an older server. */
      unknownReasons?: Record<string, string>;
      unknownRevenueLines?: number;
      [key: string]: unknown;
    };
    advertising: UnifiedProductAdvertising;
    storefront: {
      available: boolean;
      metrics: Record<string, number | null> | null;
    };
    inventory: {
      evidenceAvailable: boolean;
      available: number | null;
      unitsPerDay: number | null;
      daysCover: number | null;
      state: string;
    };
    intelligence: {
      contributionAfterAds: number | null;
      unknownReasons?: Record<string, string>;
      inventoryPressure: string;
      inefficientPaidDemand: boolean | null;
      profitableDemand: boolean | null;
      confidence: UnifiedConfidence;
      limitations: string[];
    };
  };
  comparison: {
    commerce: {
      netProductRevenue: number | null;
      contributionBeforeAds: number | null;
      netUnits: number | null;
      [key: string]: unknown;
    };
    advertising: UnifiedProductAdvertising;
    storefront: {
      available: boolean;
      metrics: Record<string, number | null> | null;
    };
    intelligence: { contributionAfterAds: number | null };
  };
  change: {
    commerce: {
      netProductRevenue: number | null;
      netUnits: number | null;
      contributionBeforeAds: number | null;
    };
    advertising: {
      spend: number | null;
      impressions: number | null;
      clicks: number | null;
    };
    contributionAfterAds: number | null;
  };
};

/** Mapped and unmapped spend (backend AHM-191). Mapped plus unmapped equals the total; when the inputs disagree state is UNKNOWN and nothing is split. */
export type SpendReconciliation = {
  state: "KNOWN" | "UNKNOWN";
  totalSpend: number | null;
  mapped: { label: "Mapped"; spend: number | null; share: number | null };
  unmapped: { label: "Unmapped"; spend: number | null; share: number | null; byReason: { shared: number | null; ambiguous: number | null; noMapping: number | null } };
  reconciles: boolean;
};
export type MappingMethodSpend = { method: "MANUAL" | "CATALOG" | "DIRECT_AD"; label: string; spend: number; ads: number };

export type UnifiedProductAdsSummary = {
  currency: string;
  current: {
    /** Use this for new screens. Older servers do not send it. */
    reconciliation?: SpendReconciliation;
    evidenceAvailable: boolean;
    compatiblePaidSpend: number | null;
    exactMappedSpend: number;
    sharedSpend: number;
    unmappedSpend: number | null;
    ambiguousObservedSpend: number;
    mappingCoverage: number | null;
    missingAccountIds: string[];
    exactMappedSpendByProvider: Array<{
      provider: UnifiedProvider;
      spend: number;
    }>;
    unknownCurrencyAccountIds?: string[];
  };
  comparison: Record<string, unknown>;
  change: Record<string, number | null>;
  limitations: string[];
};

export type UnifiedProductAdsList = {
  schemaVersion: string;
  filters: UnifiedOverview["filters"];
  window: UnifiedOverview["window"];
  currency: string;
  truthModel: Omit<UnifiedOverview["truthModel"], "intelligence">;
  mappingPolicy: {
    minimumAutomaticConfidence: number;
    merchantConfirmedOverridesAutomatic: boolean;
    exactSingleProductOnlyAffectsDirectEconomics: boolean;
    sharedAndAmbiguousSpendAllocated: false;
    pmaxSpendGuessedAcrossProducts: false;
  };
  methodology: Record<string, string>;
  summary: UnifiedProductAdsSummary;
  dataQuality?: {
    unknownCurrencyAccountIds: string[];
    totalAccountingAvailable: boolean;
  };
  items: UnifiedProductAdsItem[];
  pagination: Pagination;
};

export type UnifiedProductAdsDetail = Omit<
  UnifiedProductAdsList,
  "items" | "pagination"
> &
  UnifiedProductAdsItem;

export type UnifiedDecisionResponse = {
  schemaVersion: string;
  generatedAt: string;
  truthModel: UnifiedOverview["truthModel"];
  filters: UnifiedOverview["filters"];
  window: UnifiedOverview["window"];
  recommendations: IntelligenceRecommendation[];
  confidenceModel: {
    type: "DETERMINISTIC_ENUM";
    levels: UnifiedConfidence[];
    criteria: Record<UnifiedConfidence, string>;
    rankingCompatibilityWeights: Record<UnifiedConfidence, number>;
    weightsAreProbabilities: false;
  };
  dataQuality: UnifiedOverview["dataQuality"];
  evaluationBounds: {
    campaigns: number;
    groups: number;
    ads: number;
    products: number;
    truncated: boolean;
  };
  limitations: string[];
};

export type UnifiedDataQualityResponse = {
  schemaVersion: string;
  filters: UnifiedOverview["filters"];
  window: UnifiedOverview["window"];
  confidence: UnifiedConfidence;
  items: UnifiedQualityItem[];
  evaluationBounds: { maxPerEntityType: number; truncated: boolean };
  capabilities: Record<string, unknown>;
  methodology: Record<string, string>;
};
