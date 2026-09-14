export type InventoryIntelligenceMode = "DISABLED" | "TRUSTED" | "UNRELIABLE";

export type RecommendationCategory =
  | "CAMPAIGN_EFFICIENCY"
  | "CREATIVE_FATIGUE"
  | "UNDEREXPOSED_PRODUCT"
  | "PAID_COMMERCE_MISMATCH"
  | "MARGIN_TRAP"
  | "INVENTORY_SPEND_CONFLICT";

export type RecommendationSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type RecommendationEntityType =
  | "CAMPAIGN"
  | "AD_SET"
  | "AD"
  | "CREATIVE"
  | "PRODUCT"
  | "VARIANT"
  | "COLLECTION";

export type RecommendationEvidenceQuality = "HIGH" | "MEDIUM" | "LOW";
export type RecommendationAttributionPrecision =
  | "META_PROVIDER"
  | "EXACT_PRODUCT"
  | "SHARED_MULTI_PRODUCT"
  | "COLLECTION"
  | "STORE"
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
    creatives: number;
    products: number;
    sharedExposures: number;
    metaRows: number;
    commerceRows: number;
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
