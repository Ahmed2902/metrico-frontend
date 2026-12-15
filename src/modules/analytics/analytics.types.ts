import type { InventoryIntelligenceMode } from "@/modules/intelligence/intelligence.types";

export type AnalyticsRange = {
  days?: number;
  from?: string;
  to?: string;
};

export type AnalyticsListQuery = AnalyticsRange & {
  collectionId?: string;
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
};

export type AnalyticsWindow = {
  days: number;
  current: { from: string; to: string };
  comparison: { from: string; to: string };
};

export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type CommerceMetrics = {
  orders: number;
  units: number;
  orderValue: number;
  refunds: number;
  netOrderValue: number;
  discounts: number;
  aov: number | null;
  newOrders: number;
  returningOrders: number;
  unknownCustomerOrders: number;
};

export type ProductMetrics = {
  orderCount: number;
  soldUnits: number;
  refundedUnits: number;
  netUnits: number;
  productRevenue: number;
  refunds: number;
  netProductRevenue: number;
  cogs: number | null;
  costCoverage: number;
  contributionBeforeAds: number | null;
};

export type MetaMetrics = {
  spend: number;
  impressions: number;
  clicks: number;
  purchases: number;
  purchaseValue: number;
  providerRoas: number | null;
  cpa: number | null;
  ctr: number | null;
  cpc: number | null;
  cpm: number | null;
  averageDailyFrequency: number | null;
};

export type MetricChanges<T extends object> = {
  [K in keyof T]: number | null;
};

export type AnalyticsProductIdentity = {
  id: string;
  shopifyProductId: string;
  title: string;
  handle?: string | null;
  status: string;
  vendor?: string | null;
  productType?: string | null;
  tracksInventory?: boolean;
  totalInventory?: number | null;
  imageUrl?: string | null;
};

export type ProductAnalyticsList = {
  window: AnalyticsWindow;
  currency: string;
  methodology: string;
  pagination: Pagination;
  items: Array<{
    product: AnalyticsProductIdentity;
    current: ProductMetrics;
    comparison: ProductMetrics;
    change: MetricChanges<ProductMetrics>;
  }>;
};

export type ProductAnalyticsDetail = {
  window: AnalyticsWindow;
  currency: string;
  methodology: string;
  product: AnalyticsProductIdentity & {
    tags: string[];
    tracksInventory: boolean;
    totalInventory: number;
    variants: Array<{
      id: string;
      shopifyVariantId: string;
      title: string;
      displayName: string | null;
      sku: string | null;
      price: string | number;
      compareAtPrice: string | number | null;
      availableForSale: boolean;
      inventoryQuantity: number;
    }>;
    collections: Array<{
      id: string;
      title: string;
      handle: string | null;
    }>;
  };
  current: ProductMetrics;
  comparison: ProductMetrics;
  change: MetricChanges<ProductMetrics>;
  daily: Array<{
    date: string;
    orderCount: number;
    soldUnits: number;
    refundedUnits: number;
    netUnits: number;
    productRevenue: number;
    refunds: number;
    netProductRevenue: number;
  }>;
};

export type CollectionAnalyticsList = {
  window: AnalyticsWindow;
  currency: string;
  methodology: string;
  membershipSnapshot: "CURRENT";
  pagination: Pagination;
  items: Array<{
    collection: {
      id: string;
      shopifyCollectionId: string;
      title: string;
      handle: string | null;
      imageUrl: string | null;
      sortOrder?: string | null;
      productCount: number;
    };
    current: Pick<
      ProductMetrics,
      | "orderCount"
      | "soldUnits"
      | "refundedUnits"
      | "netUnits"
      | "productRevenue"
      | "refunds"
      | "netProductRevenue"
    >;
    comparison: Pick<
      ProductMetrics,
      | "orderCount"
      | "soldUnits"
      | "refundedUnits"
      | "netUnits"
      | "productRevenue"
      | "refunds"
      | "netProductRevenue"
    >;
    change: Record<string, number | null>;
  }>;
};

export type CustomerAnalytics = {
  window: AnalyticsWindow;
  currency: string;
  methodology: string;
  coverage: { current: number; comparison: number };
  total: PeriodPair<CommerceMetrics>;
  segments: {
    new: PeriodPair<CommerceMetrics>;
    returning: PeriodPair<CommerceMetrics>;
    unknown: PeriodPair<CommerceMetrics>;
  };
};

export type InventoryAnalyticsList = {
  window: AnalyticsWindow;
  inventoryMode: InventoryIntelligenceMode;
  pagination: Pagination;
  items: Array<{
    inventoryItemId: string;
    // Older inventory responses contain identity fields without product status.
    product: Omit<AnalyticsProductIdentity, "status"> & { status?: string | null };
    variant: {
      id: string;
      shopifyVariantId: string;
      title: string;
      displayName: string | null;
      sku: string | null;
    };
    tracked: boolean;
    available: number;
    incoming: number;
    committed: number;
    onHand: number;
    unitsSoldInWindow: number;
    unitsPerDay: number;
    daysCover: number | null;
    locations: Array<{
      available: number;
      incoming: number;
      committed: number;
      onHand: number;
      location: { id: string; name: string };
    }>;
  }>;
};

export type PeriodPair<T extends object> = {
  current: T;
  comparison: T;
  change: MetricChanges<T>;
};

export type OverviewAnalytics = {
  /** Home numbers in the shared metric shape (backend AHM-315): revenue, orders, aov, units, refunds, adSpend, blendedRoas, contributionAfterAds. Absent on an older server. */
  metrics?: Record<string, import("@/shared/design-system/kit").Metric>;
  window: AnalyticsWindow;
  currency: string;
  methodology: {
    commerce: string;
    productEconomics: string;
    advertising: string;
    blendedMer: string;
    profitLabel: string;
  };
  commerce: PeriodPair<CommerceMetrics>;
  profitability: {
    current: ProfitabilityMetrics;
    comparison: ProfitabilityMetrics;
    change: MetricChanges<ProfitabilityMetrics>;
    sameCurrencyAdSpendAvailable: boolean;
    excludedMetaCurrencies: string[];
  };
  advertising: Array<{
    currency: string;
    current: MetaMetrics;
    comparison: MetaMetrics;
    change: MetricChanges<MetaMetrics>;
  }>;
  blended: {
    current: { mer: number | null; metaSpend: number };
    comparison: { mer: number | null; metaSpend: number };
    change: { mer: number | null; metaSpend: number | null };
    sameCurrencySpendAvailable: boolean;
  };
  availability: {
    shopify: {
      connected: boolean;
      lastSyncedAt: string | null;
      lastStoreSyncedAt: string | null;
      fullOrderHistoryAuthorized: boolean;
      fullOrderHistory: boolean;
      orderHistory: {
        authorization: "ALL_ORDERS" | "RECENT_ORDERS";
        syncReady: boolean;
        latestAttemptStatus: string | null;
        recordsRead: number;
        recordsWritten: number;
        finishedAt: string | null;
        fullCoverageVerified: boolean;
      };
    };
    meta: {
      connected: boolean;
      selectedAdAccounts: number;
      lastInsightsSyncedAt: string | null;
    };
    inventoryMode: InventoryIntelligenceMode;
  };
};

export type ProfitabilityMetrics = {
  netProductRevenue: number;
  cogs: number | null;
  costCoverage: number;
  contributionBeforeAds: number | null;
  adSpend: number;
  contributionAfterAds: number | null;
};

export type ProductAdsMapping = {
  confidence: number;
  mappedAdCount: number;
  merchantConfirmed: boolean;
  sources: string[];
};

export type ProductAdsPeriod = {
  commerce: ProductMetrics;
  advertising: MetaMetrics;
  derived: {
    contributionAfterAds: number | null;
    revenueShare: number;
    mappedSpendShare: number;
  };
};

export type ProductAdsList = {
  window: AnalyticsWindow;
  currency: string;
  methodology: Record<string, string>;
  mappingPolicy: {
    minimumAutomaticConfidence: number;
    merchantConfirmedOverridesAutomatic: boolean;
    selectedMetaAccountsOnly: boolean;
    multiProductAdsExcluded: boolean;
    sameProductMultiVariantAdsAccepted: boolean;
  };
  summary: {
    current: ProductAdsTotals;
    comparison: ProductAdsTotals;
    change: {
      netProductRevenue: number | null;
      metaSpend: number | null;
      exactMappedSpend: number | null;
      unmappedSpend: number | null;
      mappingCoverage: number | null;
    };
  };
  items: ProductAdsItem[];
  pagination: Pagination;
};

export type ProductAdsTotals = {
  netProductRevenue: number;
  metaSpend: number;
  exactMappedSpend: number;
  unmappedSpend: number;
  mappingCoverage: number;
  excludedMetaSpend: Array<{ currency: string; spend: number }>;
};

export type ProductAdsItem = {
  product: AnalyticsProductIdentity;
  mapping: ProductAdsMapping;
  current: ProductAdsPeriod;
  comparison: ProductAdsPeriod;
  change: {
    commerce: MetricChanges<ProductMetrics>;
    advertising: MetricChanges<MetaMetrics>;
    derived: {
      contributionAfterAds: number | null;
      revenueShare: number | null;
      mappedSpendShare: number | null;
    };
  };
};

export type ProductAdsDetail = Omit<ProductAdsList, "items" | "pagination"> &
  ProductAdsItem & {
    mappings: Array<{
      confidence: number;
      merchantConfirmed: boolean;
      sources: string[];
      ad: {
        id: string;
        metaAdId: string;
        name: string;
        [key: string]: unknown;
      };
      variants: Array<{
        id: string;
        shopifyVariantId: string;
        title: string;
        [key: string]: unknown;
      }>;
    }>;
  };
