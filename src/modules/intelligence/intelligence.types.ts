export type InventoryIntelligenceMode = "DISABLED" | "TRUSTED" | "UNRELIABLE";

export type RecommendationCategory =
  | "CAMPAIGN_EFFICIENCY"
  | "ADSET_EFFICIENCY"
  | "AD_EFFICIENCY"
  | "CREATIVE_FATIGUE"
  | "VIDEO_RETENTION"
  | "UNDEREXPOSED_PRODUCT"
  | "PAID_COMMERCE_MISMATCH"
  | "MARGIN_TRAP"
  | "INVENTORY_SPEND_CONFLICT"
  | "INVENTORY_RISK"
  | "STOREFRONT_FUNNEL"
  | "PRODUCT_CONVERSION"
  | "LANDING_PAGE_QUALITY"
  | "COMMERCE_HEALTH"
  | "MAPPING_HEALTH"
  | "ATTRIBUTION_HEALTH"
  | "PAID_MEDIA_EFFICIENCY"
  | "PAID_MEDIA_DELIVERY"
  | "PRODUCT_ADS_ECONOMICS"
  | "DATA_QUALITY";

export type RecommendationSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type RecommendationEntityType =
  | "STORE"
  | "AD_ACCOUNT"
  | "CAMPAIGN"
  | "GROUP"
  | "AD_SET"
  | "AD"
  | "CREATIVE"
  | "PRODUCT"
  | "VARIANT"
  | "COLLECTION"
  | "LANDING_PAGE";

export type RecommendationEvidenceQuality = "HIGH" | "MEDIUM" | "LOW";
export type RecommendationAttributionPrecision =
  | "META_PROVIDER"
  | "PROVIDER_REPORTED"
  | "EXACT_PRODUCT"
  | "SHARED_MULTI_PRODUCT"
  | "COLLECTION"
  | "STORE"
  | "FIRST_PARTY_OBSERVED"
  | "SHOPIFY_COMMERCE"
  | "UNKNOWN";

export type DecisionAction =
  | "SCALE"
  | "HOLD"
  | "REDUCE"
  | "PAUSE"
  | "TEST"
  | "INVESTIGATE";
export type DecisionConfidence = "LOW" | "MEDIUM" | "HIGH";
export type RecommendationLifecycleState = "OPEN" | "REVIEWED" | "DISMISSED" | "RESOLVED";

export type DataQualityStatus = "HEALTHY" | "WARNING" | "BLOCKED";

export type RecommendationLimitation = {
  code: string;
  message: string;
};

export type IntelligenceRecommendation = {
  ruleId: string;
  ruleVersion: string;
  category: RecommendationCategory;
  severity: RecommendationSeverity;
  entityType: RecommendationEntityType;
  entityId: string | null;
  externalEntityId: string | null;
  entityName?: string | null;
  title: string;
  summary: string;
  suggestedAction: string;
  impactScore: number;
  confidenceScore: number;
  urgencyScore: number;
  evidenceQuality: RecommendationEvidenceQuality;
  attributionPrecision: RecommendationAttributionPrecision;
  limitations: RecommendationLimitation[];
  observationStart: string;
  observationEnd: string;
  comparisonStart: string | null;
  comparisonEnd: string | null;
  evidence: Record<string, unknown>;
  blockers?: Record<string, unknown>;
  priority: number;
  decisionAction: DecisionAction;
  decisionConfidence: DecisionConfidence;
  decisionBasis: "DETERMINISTIC_RULE";
  decisionMessage: string;
  occurrenceKey: string;
  lifecycleState: RecommendationLifecycleState;
  lifecycleUpdatedAt: string | null;
};

export type RecommendationLifecycleRecord = {
  occurrenceKey: string;
  state: RecommendationLifecycleState;
  reviewedAt: string | null;
  dismissedAt: string | null;
  resolvedAt: string | null;
  reopenedAt: string | null;
  updatedAt: string;
};

export type DataQualityEvidence = {
  code: string;
  status: DataQualityStatus;
  surface: string;
  message: string;
  provider?: "META" | "TIKTOK" | "GOOGLE_ADS";
  accountId?: string;
  metrics?: Record<string, unknown>;
};

export type IntelligenceSnapshot = {
  evaluatedAt: string;
  windows: {
    decision: { from: string; to: string };
    comparison: { from: string; to: string };
    product: { from: string; to: string };
  };
  evidence: {
    campaigns: number;
    ads?: number;
    creatives: number;
    products: number;
    sharedExposures: number;
    storefrontDimensions?: number;
    metaRows: number;
    commerceRows: number;
    storefrontRows?: number;
    shopifyCommerceUsable: boolean;
    mappingCoverage: number;
    costCoverage: number;
  };
  recommendations: IntelligenceRecommendation[];
  recommendationAccess?: {
    returned: number;
    totalComputed: number;
    limit: number;
    effectivePlan: "ESSENTIALS" | "PRO";
  };
  dataQuality: DataQualityEvidence[];
};

export type IntelligenceSettings = {
  id: string;
  inventoryIntelligenceMode: InventoryIntelligenceMode;
  inventoryReviewedAt: string | null;
};

export type InventoryPlanningSettings = {
  inventoryRestockLeadTimeDays: number;
  inventoryLowStockThreshold: number;
};