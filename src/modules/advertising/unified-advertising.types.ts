export type UnifiedProvider = "ALL" | "META" | "TIKTOK" | "GOOGLE_ADS";
export type EvidenceConfidence = "LOW" | "MEDIUM" | "HIGH";

export type UnifiedRange = { days?: number; from?: string; to?: string };
export type UnifiedFilters = UnifiedRange & { provider?: UnifiedProvider; accountId?: string; currency?: string; page?: number; limit?: number };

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

export type UnifiedAccount = {
  id: string;
  provider: Exclude<UnifiedProvider, "ALL">;
  providerEntityId: string;
  name: string;
  currency: string | null;
};

export type UnifiedQualityItem = {
  code: string;
  status: "HEALTHY" | "WARNING" | "BLOCKED";
  surface: string;
  message: string;
  provider?: Exclude<UnifiedProvider, "ALL">;
  accountId?: string;
  metrics?: Record<string, unknown>;
};

export type UnifiedAdvertisingOverview = {
  schemaVersion: string;
  filters: { provider: UnifiedProvider; accountId: string | null; currency: string | null };
  window: { current: { from: string; to: string }; comparison: { from: string; to: string }; days: number };
  accounts: UnifiedAccount[];
  providerEvidence: Array<{ provider: Exclude<UnifiedProvider, "ALL">; currency: string | null; accountIds: string[]; current: UnifiedMetrics; comparison: UnifiedMetrics; change: Record<string, number | null>; absoluteChange: Record<string, number | null> }>;
  accountEvidence: Array<{ account: UnifiedAccount; current: UnifiedMetrics; comparison: UnifiedMetrics; change: Record<string, number | null>; absoluteChange: Record<string, number | null> }>;
  commerce: { current: { netOrderValue: number; orders: number; units?: number; refunds?: number; aov?: number | null }; comparison: { netOrderValue: number; orders: number }; change: Record<string, number | null> };
  blendedEconomics: {
    currency: string;
    current: { evidenceAvailable: boolean; compatiblePaidSpend: number | null; mer: number | null; adSpendRatio: number | null; contributionBeforeAdvertising: number | null; contributionAfterAdvertising: number | null; missingAccountIds: string[]; unknownCurrencyAccountIds?: string[]; excludedCurrencyAccountIds?: string[] };
    comparison: { evidenceAvailable: boolean; compatiblePaidSpend: number | null; mer: number | null; adSpendRatio: number | null; contributionBeforeAdvertising: number | null; contributionAfterAdvertising: number | null; missingAccountIds: string[]; unknownCurrencyAccountIds?: string[]; excludedCurrencyAccountIds?: string[] };
    change: Record<string, number | null>;
    absoluteChange: Record<string, number | null>;
    limitations: string[];
  };
  dataQuality: { confidence: EvidenceConfidence; items: UnifiedQualityItem[]; confidenceMethodology?: string };
  capabilities: { reach: { available: false; reason: string }; providerAttribution: { canSumAsUniqueRevenue: false; reason: string } };
  methodology: Record<string, string>;
};

export type UnifiedEntityKind = "CAMPAIGN" | "GROUP" | "AD" | "CREATIVE";
export type UnifiedEntityIdentity = {
  id: string;
  providerEntityId: string;
  kind: UnifiedEntityKind;
  name: string;
  status: string | null;
  effectiveStatus: string | null;
  account: UnifiedAccount;
  campaign?: { id: string; providerEntityId: string; name: string };
  group?: { id: string; providerEntityId: string; kind: string; name: string } | null;
  metadata: Record<string, unknown>;
};
export type UnifiedEntityItem = {
  entity: UnifiedEntityIdentity;
  currency: string | null;
  current: UnifiedMetrics;
  comparison: UnifiedMetrics;
  change: Record<string, number | null>;
  intelligence: { confidence: EvidenceConfidence; signals: Array<{ code: string; severity: "INFO" | "WARNING" | "HIGH"; conclusion: string; evidence: Record<string, number | null> }>; limitations: string[] };
};
export type UnifiedEntityList = {
  schemaVersion: string;
  entityKind: UnifiedEntityKind;
  items: UnifiedEntityItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  capabilities: { groupVocabulary: string; groupKinds: string[]; providerSpecificCreativeEvidence: boolean; pmaxFakeAdsCreated: false };
  attributionMeaning: string;
};

export type UnifiedProductAdsItem = {
  product: { id: string; shopifyProductId: string; title: string; status: string };
  mapping: { confidence: number; merchantConfirmed: boolean; exactMappedAdCount: number; limitations: string[]; evidence: unknown[] };
  current: {
    commerce: { evidenceAvailable: boolean; netProductRevenue: number | null; contributionBeforeAds: number | null; costCoverage: number | null };
    advertising: { evidenceAvailable: boolean; spend: number | null; impressions: number | null; clicks: number | null; providerConversions: number | null; providerConversionValue: number | null; byProvider: Array<{ provider: Exclude<UnifiedProvider, "ALL">; spend: number }> };
    storefront: { available: boolean; metrics: null | Record<string, number | null> };
    inventory: { evidenceAvailable: boolean; available: number | null; unitsPerDay: number | null; daysCover: number | null; state: string };
    intelligence: { contributionAfterAds: number | null; inventoryPressure: string; inefficientPaidDemand: boolean | null; profitableDemand: boolean | null; confidence: EvidenceConfidence; limitations: string[] };
  };
  comparison: { commerce: Record<string, number | boolean | null>; advertising: { spend: number | null }; storefront: unknown; intelligence: { contributionAfterAds: number | null } };
  change: { commerce: Record<string, number | null>; advertising: Record<string, number | null>; contributionAfterAds: number | null };
};

export type UnifiedProductAdsList = {
  schemaVersion: string;
  currency: string;
  summary: { current: { evidenceAvailable: boolean; compatiblePaidSpend: number | null; exactMappedSpend: number; sharedSpend: number; unmappedSpend: number | null; ambiguousObservedSpend: number; mappingCoverage: number | null; exactMappedSpendByProvider: Array<{ provider: Exclude<UnifiedProvider, "ALL">; spend: number }> }; comparison: Record<string, unknown>; change: Record<string, number | null>; limitations: string[] };
  items: UnifiedProductAdsItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  mappingPolicy: { minimumAutomaticConfidence: number; merchantConfirmedOverridesAutomatic: boolean; exactSingleProductOnlyAffectsDirectEconomics: boolean; sharedAndAmbiguousSpendAllocated: false; pmaxSpendGuessedAcrossProducts: false };
  dataQuality: { unknownCurrencyAccountIds: string[]; totalAccountingAvailable: boolean };
};

export type UnifiedDecision = {
  ruleId: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  entityType: string;
  entityId: string | null;
  externalEntityId: string | null;
  entityName?: string;
  title: string;
  summary: string;
  suggestedAction: string;
  evidenceQuality: EvidenceConfidence;
  limitations: Array<{ code: string; message: string }>;
  evidence: Record<string, unknown>;
  lifecycle?: { state?: string } | string;
};
export type UnifiedDecisions = { schemaVersion: string; recommendations: UnifiedDecision[]; confidenceModel: { type: string; levels: EvidenceConfidence[]; weightsAreProbabilities: false }; evaluationBounds: { campaigns: number; groups: number; ads: number; products: number; truncated: boolean }; limitations: string[]; dataQuality: { confidence: EvidenceConfidence; items: UnifiedQualityItem[] } };
export type UnifiedDataQuality = { schemaVersion: string; confidence: EvidenceConfidence; items: UnifiedQualityItem[]; evaluationBounds: { maxPerEntityType: number; truncated: boolean }; methodology: Record<string, string> };
