export type CollectionAnalyticsDetail = {
  collection: {
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle: string | null;
    descriptionHtml: string | null;
    imageUrl: string | null;
    sortOrder: string | null;
    shopifyUpdatedAt: string | null;
    productCount: number;
  };
  membershipSnapshot: "CURRENT";
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  products: Array<{
    position: number | null;
    id: string;
    shopifyProductId: string;
    title: string;
    handle: string | null;
    productType: string | null;
    vendor: string | null;
    status: string;
    totalInventory: number | null;
    tracksInventory: boolean;
    publishedAt: string | null;
  }>;
};

export type ShopifyCollectionCreateResponse = {
  collection: {
    id: string;
    shopifyCollectionId: string;
    title: string;
    handle: string | null;
    productCount: number;
  };
};
