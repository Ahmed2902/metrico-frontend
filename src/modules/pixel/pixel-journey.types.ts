export type PixelJourneySource =
  "META" | "GOOGLE" | "TIKTOK" | "UTM" | "REFERRER" | "DIRECT" | "UNKNOWN";

export type PixelResolutionStatus =
  "NONE" | "EXACT" | "PARTIAL" | "CONFLICT" | "UNRESOLVED";
export type PixelOrderLinkStatus = "NONE" | "PENDING" | "LINKED";

export type PixelJourneyMetaAd = {
  id: string;
  metaAdId: string;
  name: string;
  effectiveStatus: string | null;
  campaign: { id: string; metaCampaignId: string; name: string };
  adSet: { id: string; metaAdSetId: string; name: string };
};

export type PixelSessionTouch = {
  id: string;
  sessionId: string;
  ordinal: number;
  eventAt: string;
  source: PixelJourneySource;
  landingPageUrl: string | null;
  referrerUrl: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  metaClickId: string | null;
  googleClickId: string | null;
  tiktokClickId: string | null;
  metaCampaignExternalId: string | null;
  metaAdSetExternalId: string | null;
  metaAdExternalId: string | null;
  metaCampaignId: string | null;
  metaAdSetId: string | null;
  metaAdId: string | null;
  metaResolutionStatus: PixelResolutionStatus;
  createdAt: string;
  metaAd: PixelJourneyMetaAd | null;
};

export type PixelSessionProduct = {
  id: string;
  sessionId: string;
  identityKey: string;
  shopifyProductExternalId: string | null;
  shopifyVariantExternalId: string | null;
  productId: string | null;
  variantId: string | null;
  resolutionStatus: PixelResolutionStatus;
  viewCount: number;
  addToCartCount: number;
  removeFromCartCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  createdAt: string;
  product: {
    id: string;
    shopifyProductId: string;
    title: string;
    handle: string | null;
  } | null;
  variant: {
    id: string;
    shopifyVariantId: string;
    title: string;
    sku: string | null;
    productId: string;
  } | null;
};

export type PixelSessionCollection = {
  id: string;
  sessionId: string;
  shopifyCollectionExternalId: string;
  collectionId: string | null;
  resolutionStatus: PixelResolutionStatus;
  viewCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  createdAt: string;
  collection: {
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle: string | null;
  } | null;
};

export type PixelSessionOrder = {
  id: string;
  shopifyOrderId: string;
  name: string;
  shopifyCreatedAt: string;
  currentTotalAmount: string | number;
  currencyCode: string;
  isTest: boolean;
  cancelledAt: string | null;
};

export type PixelJourneySession = {
  id: string;
  storeId: string;
  browserSessionId: string;
  anonymousVisitorId: string | null;
  startedAt: string;
  endedAt: string;
  lastSourceReceivedAt: string;
  eventCount: number;
  pageViewCount: number;
  productViewCount: number;
  collectionViewCount: number;
  searchCount: number;
  addToCartCount: number;
  removeFromCartCount: number;
  checkoutProgressCount: number;
  checkoutStartedAt: string | null;
  checkoutCompletedAt: string | null;
  shopifyCheckoutToken: string | null;
  shopifyOrderExternalId: string | null;
  orderId: string | null;
  orderLinkStatus: PixelOrderLinkStatus;
  orderLinkAttemptCount: number;
  orderLinkNextAttemptAt: string | null;
  landingPageUrl: string | null;
  initialReferrerUrl: string | null;
  dataQualityFlags: string[];
  retentionExpiresAt: string;
  materializedAt: string;
  rollupDirtyAt: string;
  behaviorRolledUpAt: string | null;
  behaviorRolledStartedAt: string | null;
  attributionRolledUpAt: string | null;
  attributionRolledStartedAt: string | null;
  createdAt: string;
  updatedAt: string;
  order: PixelSessionOrder | null;
  touches: PixelSessionTouch[];
  products: PixelSessionProduct[];
  collections: PixelSessionCollection[];
};

export type PixelSessionListQuery = {
  /** Calendar dates are interpreted in the store's timezone; ISO instants pass through. */
  timeZone?: string;
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  source?: PixelJourneySource;
  metaAdExternalId?: string;
  productExternalId?: string;
  checkoutCompleted?: boolean;
};

export type PixelSessionList = {
  items: PixelJourneySession[];
  pagination: { page: number; limit: number; total: number };
};

export type PixelSessionTimelineEvent = {
  eventId: string;
  eventName: string;
  eventAt: string;
  pageUrl: string | null;
  productExternalId: string | null;
  variantExternalId: string | null;
  collectionExternalId: string | null;
  quantity: number | null;
  shopifyOrderExternalId: string | null;
};

export type PixelSessionDetail = PixelJourneySession & {
  timeline: PixelSessionTimelineEvent[];
};

export type PixelVisitorJourney = {
  anonymousVisitorId: string;
  sessionCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  sessions: PixelJourneySession[];
  interpretation: string;
};
