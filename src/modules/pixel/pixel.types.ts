export type PixelInstallationStatus = "NOT_INSTALLED" | "ACTIVE" | "PROVISIONING" | "ERROR" | "DISABLED";

export type PixelStatus = {
  id?: string;
  storeId?: string;
  collectorTokenPrefix?: string;
  shopifyWebPixelId?: string | null;
  status: PixelInstallationStatus;
  installedAt?: string | null;
  lastEventAt?: string | null;
  lastError?: string | null;
  createdAt?: string;
  updatedAt?: string;
  collectorUrl: string | null;
  requiredShopifyScopes: readonly string[];
};

export type PixelInstallResult = PixelStatus & {
  id: string;
  storeId: string;
  collectorTokenPrefix: string;
  shopifyWebPixelId: string | null;
  installedAt: string | null;
  lastEventAt: string | null;
  lastError: string | null;
  updatedAt: string;
};

export type PixelHistoricalWindow = {
  fromDate: string;
  toDate: string;
  metaFrom: string;
  metaTo: string;
  instantFrom: string;
  instantTo: string;
};

export type PixelAnalyticsWindow = {
  current: PixelHistoricalWindow;
  comparison: PixelHistoricalWindow;
  days: number;
};

export type PixelBehaviorMetrics = {
  sessions: number;
  pageViews: number;
  productViews: number;
  collectionViews: number;
  searches: number;
  addToCartEvents: number;
  removeFromCartEvents: number;
  cartViews: number;
  productViewSessions: number;
  collectionViewSessions: number;
  searchSessions: number;
  addToCartSessions: number;
  cartViewSessions: number;
  cartViewCheckoutSessions: number;
  cartViewPurchaseSessions: number;
  checkoutStartSessions: number;
  checkoutCompletedSessions: number;
  linkedPurchaseSessions: number;
  productViewRate: number | null;
  addToCartRate: number | null;
  cartViewRate: number | null;
  viewToCartRate: number | null;
  cartViewToCheckoutRate: number | null;
  checkoutStartRate: number | null;
  linkedPurchaseRate: number | null;
  cartToPurchaseRate: number | null;
  cartViewToPurchaseRate: number | null;
  checkoutToPurchaseRate: number | null;
  averageSessionToPurchaseMs: number | null;
  exactResolutionSessions: number;
  partialResolutionSessions: number;
  unresolvedResolutionSessions: number;
  conflictResolutionSessions: number;
};

export type PixelBehaviorDataQuality = {
  state: "READY" | "DEGRADED" | "NOT_READY";
  limitations: string[];
  latestPixelEventAt?: string | null;
  rolledThroughMaterializedAt?: string | null;
  lastRolledUpAt?: string | null;
};

export type PixelBehaviorMethodology = {
  source: string;
  sessionCohort: string;
  purchaseTruth: string;
  cartViewFunnel?: string;
  interpretation: string;
  collectionInterpretation?: string | null;
  landingPagePrivacy?: string | null;
};

export type PixelFunnelDropStage =
  | "SESSION_TO_PRODUCT"
  | "PRODUCT_TO_CART"
  | "CART_TO_CHECKOUT"
  | "CHECKOUT_TO_PURCHASE";

export type PixelBehaviorUnderstandingMetrics = {
  cartAbandonmentRate: number | null;
  checkoutCompletionRate: number | null;
  checkoutAbandonmentRate: number | null;
  largestFunnelDropStage: PixelFunnelDropStage | null;
  largestFunnelDropRate: number | null;
  checkoutStartPurchaseSessions: number;
};

/** Backend-owned deterministic interpretation; the browser must not redefine these semantics. */
export type PixelBehaviorUnderstanding = {
  current: PixelBehaviorUnderstandingMetrics;
  comparison: PixelBehaviorUnderstandingMetrics;
  changePoints: {
    cartAbandonmentRate: number | null;
    checkoutCompletionRate: number | null;
    checkoutAbandonmentRate: number | null;
    largestFunnelDropRate: number | null;
  };
  methodology: {
    cartAbandonment: string;
    checkoutAbandonment: string;
    largestFunnelDrop: string;
    interpretation: string;
  };
};

export type PixelBehaviorOverview = {
  window: PixelAnalyticsWindow;
  current: PixelBehaviorMetrics;
  comparison: PixelBehaviorMetrics;
  change: Partial<Record<keyof PixelBehaviorMetrics, number | null>>;
  dataQuality: PixelBehaviorDataQuality;
  methodology: PixelBehaviorMethodology;
  understanding?: PixelBehaviorUnderstanding;
};

export type PixelBehaviorDimension = "PRODUCT" | "COLLECTION" | "LANDING_PAGE";

export type PixelBehaviorDimensionItem = {
  dimensionKey: string;
  product: {
    id: string;
    shopifyProductId: string;
    title: string;
    handle?: string | null;
    status?: string;
    imageUrl?: string | null;
  } | null;
  collection: {
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle?: string | null;
    imageUrl?: string | null;
  } | null;
  productExternalId: string | null;
  variantExternalId: string | null;
  collectionExternalId: string | null;
  landingPageUrl: string | null;
  current: PixelBehaviorMetrics;
  comparison: PixelBehaviorMetrics;
  change: Partial<Record<keyof PixelBehaviorMetrics, number | null>>;
};

export type PixelBehaviorList = {
  window: PixelAnalyticsWindow;
  dimension: PixelBehaviorDimension;
  items: PixelBehaviorDimensionItem[];
  pagination: { page: number; limit: number; total: number };
  dataQuality: PixelBehaviorDataQuality;
  methodology: PixelBehaviorMethodology;
};

export type PixelBehaviorDetail = {
  window: PixelAnalyticsWindow;
  dimension: "PRODUCT" | "COLLECTION";
  entityId: string;
  current: PixelBehaviorMetrics;
  comparison: PixelBehaviorMetrics;
  change: Partial<Record<keyof PixelBehaviorMetrics, number | null>>;
  dataQuality: PixelBehaviorDataQuality;
  methodology: PixelBehaviorMethodology;
};

export type PixelBehaviorBatch = {
  window: PixelAnalyticsWindow;
  dimension: "PRODUCT" | "COLLECTION";
  items: Array<{
    entityId: string;
    current: PixelBehaviorMetrics;
    comparison: PixelBehaviorMetrics;
    change: Partial<Record<keyof PixelBehaviorMetrics, number | null>>;
  }>;
};
