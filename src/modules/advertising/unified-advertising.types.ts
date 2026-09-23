export type UnifiedAdvertisingProvider = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";
export type EvidenceConfidence = "LOW" | "MEDIUM" | "HIGH";
export type DataQualityStatus = "HEALTHY" | "WARNING" | "BLOCKED";

export type UnifiedAdvertisingQuery = {
  provider?: UnifiedAdvertisingProvider;
  accountId?: string;
  currency?: string;
  days?: number;
  from?: string;
  to?: string;
};

export type UnifiedAdvertisingListQuery = UnifiedAdvertisingQuery & {
  page?: number;
  limit?: number;
};

export type UnifiedAdvertisingAccount = {
  id: string;
  provider: Exclude<UnifiedAdvertisingProvider, "ALL">;
  providerEntityId: string;
  name: string;
  currency: string | null;
};

export type UnifiedAdvertisingMetrics = {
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
  reach: null;
  latestSyncedAt?: string | null;
};

export type UnifiedAdvertisingMetricChange = {
  spend: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
  providerConversions: number | null;
  providerConversionValue: number | null;
  providerRoas: number | null;
  reach: null;
};

export type UnifiedDataQualityItem = {
  code: string;
  status: DataQualityStatus;
  surface: string;
  message: string;
  provider?: Exclude<UnifiedAdvertisingProvider, "ALL">;
  accountId?: string;
  metrics?: Record<string, unknown>;
};

export type UnifiedAdvertisingOverview = {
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
  providerEvidence: Array<{
    provider: Exclude<UnifiedAdvertisingProvider, "ALL">;
    currency: string | null;
    accountIds: string[];
    current: UnifiedAdvertisingMetrics;
    comparison: UnifiedAdvertisingMetrics;
    change: UnifiedAdvertisingMetricChange;
    absoluteChange: UnifiedAdvertisingMetricChange;
  }>;
  accountEvidence: Array<{
    account: UnifiedAdvertisingAccount;
    current: UnifiedAdvertisingMetrics;
    comparison: UnifiedAdvertisingMetrics;
    change: UnifiedAdvertisingMetricChange;
    absoluteChange: UnifiedAdvertisingMetricChange;
  }>;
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
    change: {
      compatiblePaidSpend: number | null;
      mer: number | null;
      adSpendRatio: number | null;
      contributionAfterAdvertising: number | null;
    };
    absoluteChange: {
      compatiblePaidSpend: number | null;
      mer: number | null;
      adSpendRatio: number | null;
      contributionAfterAdvertising: number | null;
    };
    limitations: string[];
  };
  dataQuality: {
    confidence: EvidenceConfidence;
    items: UnifiedDataQualityItem[];
    confidenceMethodology?: string;
  };
  capabilities: {
    reach: { available: false; reason: string };
    providerAttribution: { canSumAsUniqueRevenue: false; reason: string };
  };
  methodology: Record<string, string>;
};

export type UnifiedPaidEntityKind = "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE";

export type UnifiedPaidEntity = {
  id: string;
  providerEntityId: string;
  kind: UnifiedPaidEntityKind;
  name: string;
  status: string | null;
  effectiveStatus: string | null;
  account: UnifiedAdvertisingAccount;
  campaign?: { id: string; providerEntityId: string; name: string };
  group?: { id: string; providerEntityId: string; kind: string; name: string } | null;
  metadata: Record<string, unknown>;
};

export type UnifiedPaidEntityList = {
  schemaVersion: string;
  entityKind: UnifiedPaidEntityKind;
  filters: UnifiedAdvertisingOverview["filters"];
  window: UnifiedAdvertisingOverview["window"];
  attributionMeaning: string;
  items: Array<{
    entity: UnifiedPaidEntity;
    currency: string | null;
    current: Omit<UnifiedAdvertisingMetrics, "reach" | "latestSyncedAt">;
    comparison: Omit<UnifiedAdvertisingMetrics, "reach" | "latestSyncedAt">;
    change: Omit<UnifiedAdvertisingMetricChange, "reach">;
    intelligence: {
      confidence: EvidenceConfidence;
      signals: Array<{
        code: string;
        severity: "INFO" | "WARNING" | "HIGH";
        conclusion: string;
        evidence: Record<string, number | null>;
      }>;
      limitations: string[];
    };
  }>;
  pagination: { page: number; limit: number; total: number; totalPages: number };
  capabilities: {
    groupVocabulary: "GROUP";
    groupKinds: string[];
    providerSpecificCreativeEvidence: boolean;
    pmaxFakeAdsCreated: false;
  };
};
