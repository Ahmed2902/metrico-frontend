export type UnifiedAdvertisingProvider = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";
export type UnifiedConfidence = "LOW" | "MEDIUM" | "HIGH";
export type UnifiedQualityStatus = "HEALTHY" | "WARNING" | "BLOCKED";

export type UnifiedRangeQuery = {
  provider?: UnifiedAdvertisingProvider;
  accountId?: string;
  currency?: string;
  days?: number;
  from?: string;
  to?: string;
};

export type UnifiedListQuery = UnifiedRangeQuery & { page?: number; limit?: number };

export type UnifiedAccount = {
  id: string;
  provider: Exclude<UnifiedAdvertisingProvider, "ALL">;
  providerEntityId: string;
  name: string;
  currency: string | null;
  [key: string]: unknown;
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

export type UnifiedChange = {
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

export type UnifiedQualityItem = {
  code: string;
  status: UnifiedQualityStatus;
  surface: string;
  message: string;
  provider?: Exclude<UnifiedAdvertisingProvider, "ALL">;
  accountId?: string;
  metrics?: Record<string, unknown>;
};

export type UnifiedAdvertisingOverview = {
  schemaVersion: "2.0";
  truthModel: Record<string, string>;
  filters: { provider: UnifiedAdvertisingProvider; accountId: string | null; currency: string | null };
  window: { current: { from: string; to: string }; comparison: { from: string; to: string }; days: number };
  accounts: UnifiedAccount[];
  counts: Record<string, number>;
  providerEvidence: Array<{
    provider: Exclude<UnifiedAdvertisingProvider, "ALL">;
    currency: string | null;
    accountIds: string[];
    current: UnifiedMetrics;
    comparison: UnifiedMetrics;
    change: UnifiedChange;
  }>;
  accountEvidence: Array<{
    account: UnifiedAccount;
    current: UnifiedMetrics;
    comparison: UnifiedMetrics;
    change: UnifiedChange;
  }>;
  commerce: {
    current: { netOrderValue: number; orders: number; units?: number; refunds?: number; [key: string]: unknown };
    comparison: { netOrderValue: number; orders: number; units?: number; refunds?: number; [key: string]: unknown };
    change?: Record<string, number | null>;
  };
  blendedEconomics: {
    currency: string;
    current: { compatiblePaidSpend: number | null; mer: number | null; adSpendRatio: number | null; contributionBeforeAdvertising: number | null; contributionAfterAdvertising: number | null; evidenceAvailable: boolean; missingAccountIds: string[] };
    comparison: { compatiblePaidSpend: number | null; mer: number | null; adSpendRatio: number | null; contributionBeforeAdvertising: number | null; contributionAfterAdvertising: number | null; evidenceAvailable: boolean; missingAccountIds: string[] };
    change: { compatiblePaidSpend: number | null; mer: number | null; adSpendRatio: number | null; contributionAfterAdvertising: number | null };
  };
  dataQuality: { confidence: UnifiedConfidence; items: UnifiedQualityItem[] };
  capabilities: {
    reach: { available: false; reason: string };
    providerAttribution: { canSumAsUniqueRevenue: false; reason: string };
    [key: string]: unknown;
  };
  methodology: Record<string, string>;
};

export type UnifiedPaidEntityKind = "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE";
export type UnifiedPaidEntity = {
  entity: {
    id: string;
    providerEntityId: string;
    kind: UnifiedPaidEntityKind;
    name: string;
    status: string | null;
    effectiveStatus: string | null;
    account: UnifiedAccount;
    campaign?: { id: string; providerEntityId: string; name: string };
    group?: { id: string; providerEntityId: string; kind: string; name: string } | null;
    metadata: Record<string, unknown>;
  };
  currency: string | null;
  current: UnifiedMetrics;
  comparison: UnifiedMetrics;
  change: UnifiedChange;
  intelligence: {
    confidence: UnifiedConfidence;
    signals: Array<{ code: string; severity: "INFO" | "WARNING" | "HIGH"; conclusion: string; evidence: Record<string, number | null> }>;
    limitations: string[];
  };
};

export type UnifiedEntityList = {
  schemaVersion: "2.0";
  entityKind: UnifiedPaidEntityKind;
  filters: { provider: UnifiedAdvertisingProvider; accountId: string | null; currency: string | null };
  window: UnifiedAdvertisingOverview["window"];
  attributionMeaning: string;
  items: UnifiedPaidEntity[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  capabilities: { groupVocabulary: "GROUP"; groupKinds: string[]; providerSpecificCreativeEvidence: boolean; pmaxFakeAdsCreated: false };
};

export type UnifiedProductAdsItem = {
  product: { id: string; shopifyProductId: string; title: string; status: string };
  mapping: {
    confidence: number;
    merchantConfirmed: boolean;
    exactMappedAdCount: number;
    limitations: string[];
    evidence: Array<Record<string, unknown> & { provider: Exclude<UnifiedAdvertisingProvider, "ALL">; mappingType: "EXACT" | "SHARED" | "AMBIGUOUS" }>;
  };
  current: {
    commerce: { evidenceAvailable: boolean; netProductRevenue: number | null; contributionBeforeAds: number | null; costCoverage: number | null; netUnits: number | null; [key: string]: unknown };
    advertising: { evidenceAvailable: boolean; spend: number | null; impressions: number | null; clicks: number | null; providerConversions: number | null; providerConversionValue: number | null; byProvider: Array<{ provider: Exclude<UnifiedAdvertisingProvider, "ALL">; spend: number; impressions: number; clicks: number; providerConversions: number | null; providerConversionValue: number | null }> };
    storefront: { available: boolean; metrics: Record<string, number | null> | null };
    inventory: { evidenceAvailable: boolean; available: number | null; unitsPerDay: number | null; daysCover: number | null; state: string };
    intelligence: { contributionAfterAds: number | null; inventoryPressure: string; inefficientPaidDemand: boolean | null; profitableDemand: boolean | null; confidence: UnifiedConfidence; limitations: string[] };
  };
  comparison: { commerce: Record<string, unknown>; advertising: Record<string, unknown>; storefront: Record<string, unknown>; intelligence: { contributionAfterAds: number | null } };
  change: { commerce: { netProductRevenue: number | null; netUnits: number | null; contributionBeforeAds: number | null }; advertising: { spend: number | null; impressions: number | null; clicks: number | null }; contributionAfterAds: number | null };
};

export type UnifiedProductAdsList = {
  schemaVersion: "2.0";
  filters: UnifiedAdvertisingOverview["filters"];
  window: UnifiedAdvertisingOverview["window"];
  currency: string;
  truthModel: Record<string, string>;
  mappingPolicy: Record<string, unknown>;
  methodology: Record<string, string>;
  summary: {
    currency: string;
    current: { evidenceAvailable: boolean; compatiblePaidSpend: number | null; exactMappedSpend: number; sharedSpend: number; unmappedSpend: number | null; ambiguousObservedSpend: number; mappingCoverage: number | null; missingAccountIds: string[]; exactMappedSpendByProvider: Array<{ provider: Exclude<UnifiedAdvertisingProvider, "ALL">; spend: number }> };
    comparison: Record<string, unknown>;
    change: Record<string, number | null>;
    limitations: string[];
  };
  items: UnifiedProductAdsItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type UnifiedProductAdsDetail = Omit<UnifiedProductAdsList, "items" | "pagination"> & UnifiedProductAdsItem;

export type UnifiedDecision = {
  ruleId: string;
  ruleVersion: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  entityType: string;
  entityId: string | null;
  externalEntityId: string | null;
  entityName?: string;
  title: string;
  summary: string;
  suggestedAction: string;
  evidenceQuality: UnifiedConfidence;
  limitations: Array<{ code: string; message: string }>;
  evidence: Record<string, unknown>;
  lifecycle?: { state?: string; [key: string]: unknown };
  state?: string;
  [key: string]: unknown;
};

export type UnifiedDecisionList = {
  schemaVersion: "2.0";
  generatedAt: string;
  filters: UnifiedAdvertisingOverview["filters"];
  window: UnifiedAdvertisingOverview["window"];
  recommendations: UnifiedDecision[];
  confidenceModel: { type: "DETERMINISTIC_ENUM"; levels: UnifiedConfidence[]; criteria: Record<UnifiedConfidence, string>; weightsAreProbabilities: false };
  dataQuality: { confidence: UnifiedConfidence; items: UnifiedQualityItem[] };
  evaluationBounds: { campaigns: number; groups: number; ads: number; products: number; truncated: boolean };
  limitations: string[];
};

export type UnifiedDataQuality = {
  schemaVersion: "2.0";
  filters: UnifiedAdvertisingOverview["filters"];
  window: UnifiedAdvertisingOverview["window"];
  confidence: UnifiedConfidence;
  items: UnifiedQualityItem[];
  evaluationBounds: { maxPerEntityType: number; truncated: boolean };
  capabilities: Record<string, unknown>;
  methodology: Record<string, string>;
};
