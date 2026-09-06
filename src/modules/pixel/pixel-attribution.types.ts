import type { MetricChanges } from "@/modules/analytics/analytics.types";
import type { PixelAnalyticsWindow } from "./pixel.types";

export type PixelAttributionMetrics = {
  touchedSessions: number;
  linkedPurchaseSessions: number;
  firstTouchPurchaseSessions: number;
  lastTouchPurchaseSessions: number;
  assistedPurchaseSessions: number;
  singleTouchPurchaseSessions: number;
  crossSessionPurchaseSessions: number;
  touchToPurchaseRate: number | null;
  averageJourneyToPurchaseMs: number | null;
  exactMetaResolutionSessions: number;
};

export type PixelAttributionAd = {
  id: string;
  metaAdId: string;
  name: string;
  targetScope: string;
  targetScopeConfidence: string | number | null;
  effectiveStatus: string | null;
};

export type PixelAttributionQuality = {
  state: "READY" | "DEGRADED" | "NOT_READY";
  limitations: string[];
  latestPixelEventAt?: string | null;
  rolledThroughSessionUpdatedAt?: string | null;
  lastRolledUpAt?: string | null;
};

export type PixelAttributionMethodology = {
  source: string;
  lookbackDays: number;
  firstTouch: string;
  lastTouch: string;
  assistedTouch: string;
  purchaseTruth: string;
  pathSemantics: string;
  interpretation: string;
};

export type PixelAttributionList = {
  window: PixelAnalyticsWindow;
  dimension: "SOURCE" | "META_AD";
  items: Array<{
    dimensionKey: string;
    source: string | null;
    ad: PixelAttributionAd | null;
    metaCampaignExternalId: string | null;
    metaAdSetExternalId: string | null;
    metaAdExternalId: string | null;
    current: PixelAttributionMetrics;
    comparison: PixelAttributionMetrics;
    change: MetricChanges<PixelAttributionMetrics>;
  }>;
  pagination: { page: number; limit: number; total: number };
  dataQuality: PixelAttributionQuality;
  methodology: PixelAttributionMethodology;
};

export type PixelPathMetrics = {
  kind: "SESSION" | "PURCHASE_JOURNEY";
  sessions: number;
  linkedPurchaseSessions: number;
  crossSessionPurchaseSessions: number;
  purchaseRate: number | null;
  averageJourneyToPurchaseMs: number | null;
};

export type PixelAttributionPaths = {
  window: PixelAnalyticsWindow;
  items: Array<{
    path: string;
    current: PixelPathMetrics;
    comparison: PixelPathMetrics;
    change: MetricChanges<Omit<PixelPathMetrics, "kind">>;
  }>;
  pagination: { page: number; limit: number; total: number };
  dataQuality: PixelAttributionQuality;
  methodology: PixelAttributionMethodology;
};

export type PixelMappingEvidenceTargetType = "PRODUCT" | "COLLECTION";

export type PixelMappingEvidence = {
  window: {
    fromDate: string;
    toDate: string;
    metaFrom: string;
    metaTo: string;
    instantFrom: string;
    instantTo: string;
  };
  targetType: PixelMappingEvidenceTargetType;
  items: Array<{
    ad: PixelAttributionAd | null;
    targetType: PixelMappingEvidenceTargetType;
    product: {
      id: string;
      shopifyProductId: string;
      title: string;
      handle: string | null;
      deletedAt: string | null;
    } | null;
    collection: {
      id: string;
      shopifyCollectionId: string;
      title: string;
      handle: string | null;
      deletedAt: string | null;
    } | null;
    productExternalId: string | null;
    variantExternalId: string | null;
    collectionExternalId: string | null;
    evidence: {
      interactedSessions: number;
      viewedSessions: number;
      addToCartSessions: number;
      linkedPurchaseSessions: number;
      firstTouchPurchaseSessions: number;
      lastTouchPurchaseSessions: number;
      assistedPurchaseSessions: number;
      viewRate: number;
      linkedPurchaseRate: number;
    };
    suggestion: {
      status:
        | "INSUFFICIENT_EVIDENCE"
        | "SUPPORTS_EXISTING"
        | "CONFLICTS_WITH_MERCHANT_MAPPING"
        | "POSSIBLE_SHARED_SCOPE"
        | "REVIEW_SUGGESTION"
        | string;
      suggestedConfidence: number | null;
      suggestedScope: string;
      automaticallyActivatesMapping: false;
      exactMappingThreshold: number;
      limitation: string;
    };
    existingMapping: {
      metaAdId: string;
      productId?: string;
      collectionId?: string;
      confidence: string | number;
      isMerchantConfirmed: boolean;
      source: string;
    } | null;
  }>;
  pagination: { page: number; limit: number; total: number };
  thresholds: {
    minimumInteractedSessions: number;
    minimumViewRate: number;
    maximumPixelOnlySuggestedConfidence: number;
  };
  dataQuality: PixelAttributionQuality;
  methodology: PixelAttributionMethodology;
};
