export type MetaMappingScope =
  | "STORE"
  | "COLLECTION"
  | "PRODUCT"
  | "PRODUCT_OPTION"
  | "VARIANT"
  | "MULTI_PRODUCT"
  | "UNKNOWN";

export type MetaMappingGranularity = "PRODUCT" | "PRODUCT_OPTION" | "VARIANT";

export type MetaMappingSummary = {
  totalAds: number;
  scopes: Partial<Record<MetaMappingScope, number>>;
  merchantConfirmedMappings: number;
  merchantConfirmedCollectionMappings: number;
};

export type MetaProductMapping = {
  id: string;
  granularity: MetaMappingGranularity;
  optionSelector: Record<string, string[]> | null;
  source: string;
  confidence: number;
  evidenceJson: unknown;
  landingUrl: string | null;
  isMerchantConfirmed: boolean;
  product: {
    id: string;
    shopifyProductId: string;
    title: string;
    handle: string | null;
  };
  variant: {
    id: string;
    shopifyVariantId: string;
    title: string;
    sku: string | null;
  } | null;
  catalogItem: {
    metaProductItemId: string;
    retailerId: string | null;
    name: string | null;
  } | null;
};

export type MetaCollectionMapping = {
  id: string;
  collectionId: string;
  source: string;
  confidence: number;
  evidenceJson: unknown;
  landingUrl: string | null;
  isMerchantConfirmed: boolean;
  collection: {
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle: string | null;
    deletedAt?: string | null;
  };
};

export type MetaMappingAd = {
  metaAdId: string;
  name: string;
  targetScope: MetaMappingScope;
  targetScopeConfidence: number | null;
  targetScopeEvidence: unknown;
  effectiveStatus: string | null;
  creative: {
    thumbnailUrl: string | null;
    imageUrl?: string | null;
    title: string | null;
    productSetId: string | null;
  } | null;
  productMappings: MetaProductMapping[];
  collectionMappings: MetaCollectionMapping[];
};

export type MetaMappingList = {
  items: MetaMappingAd[];
  total: number;
  page: number;
  limit: number;
};

export type MetaMappingSuggestion = {
  productId: string;
  productTitle: string;
  confidence: number;
  source: "CREATIVE_TEXT";
  evidence: Record<string, unknown>;
};

export type MetaDeterministicMapping = {
  productId: string;
  variantId: string | null;
  catalogItemId: string | null;
  granularity: MetaMappingGranularity;
  optionSelector: Record<string, string[]> | null;
  source: string;
  confidence: number;
  landingUrl: string | null;
  providerProductId: string | null;
  providerProductGroupId: string | null;
  evidence: Record<string, unknown>;
};

export type MetaMappingSuggestions = {
  metaAdId: string;
  currentScope: MetaMappingScope;
  merchantConfirmed: boolean;
  confidence?: number;
  deterministicMappings?: MetaDeterministicMapping[];
  evidence?: Record<string, unknown>;
  suggestions: MetaMappingSuggestion[];
  collections?: Array<{
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle: string | null;
  }>;
};

export type MetaManualProductMappingInput = {
  productId: string;
  variantId?: string | null;
  granularity: MetaMappingGranularity;
  optionSelector?: Record<string, string[]> | null;
};

export type MetaConfirmMappingResult = {
  metaAdId: string;
  scope: MetaMappingScope;
  confirmed?: number;
  collectionIds?: string[];
};