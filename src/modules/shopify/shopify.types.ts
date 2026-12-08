export type ConnectionStatus =
  | "ACTIVE"
  | "REAUTH_REQUIRED"
  | "DISCONNECTED"
  | "UNINSTALLED";

export type StoreRole = "OWNER" | "ADMIN" | "ANALYST" | "VIEWER" | string;

export type StoreSummary = {
  id: string;
  name: string;
  myshopifyDomain: string;
  currencyCode: string;
  ianaTimezone: string;
  memberships: Array<{ role: StoreRole }>;
  shopifyConnection: { status: ConnectionStatus } | null;
  metaConnection: { status: ConnectionStatus } | null;
};

export type SyncRunSummary = {
  id?: string;
  status: string;
  recordsRead: number;
  recordsWritten: number;
  startedAt?: string | null;
  finishedAt: string | null;
  lastError: string | null;
};

export type ShopifyStatus = {
  store: {
    id: string;
    name: string;
    myshopifyDomain: string;
    currencyCode: string;
    ianaTimezone: string;
  };
  connection: null | {
    status: ConnectionStatus;
    scopes: string[];
    apiVersion: string;
    installedAt: string;
    uninstalledAt: string | null;
    lastSyncedAt: string | null;
    lastReconciledAt: string | null;
    nextReconciliationAt: string | null;
    reconciliationIntervalMinutes: number;
  };
  counts: {
    products: number;
    variants: number;
    inventoryLevels: number;
    locations: number;
    orders: number;
  };
  orderHistory: SyncRunSummary | null;
  reconciliation: SyncRunSummary | null;
};

export type ShopifySummary = {
  window: { from: string; to: string };
  catalog: {
    products: number;
    activeProducts: number;
    draftProducts: number;
    archivedProducts: number;
    variants: number;
    trackedInventoryItems: number;
    untrackedInventoryItems: number;
    activeLocations: number;
  };
  inventory: {
    available: number;
    onHand: number;
    incoming: number;
    committed: number;
    reserved: number;
    damaged: number;
    safetyStock: number;
    qualityControl: number;
    lowStockLevels: number;
    outOfStockLevels: number;
    lowStockBelow: number;
  };
  commerce: {
    orders: number;
    units: number;
    totalSales: string;
    discounts: string;
    refunds: number;
    refundedAmount: string;
  };
};

export type ProductListItem = {
  id: string;
  shopifyProductId: string;
  title: string;
  handle: string | null;
  productType: string | null;
  vendor: string | null;
  tags: string[];
  status: string;
  totalInventory: number | null;
  tracksInventory: boolean;
  publishedAt: string | null;
  shopifyUpdatedAt: string | null;
  variantCount: number;
  availableInventory: number;
  onHandInventory: number;
  incomingInventory: number;
  minPrice: string | null;
  maxPrice: string | null;
};

export type ProductListResponse = {
  items: ProductListItem[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type InventoryRow = {
  id: string;
  available: number;
  incoming: number;
  committed: number;
  onHand: number;
  reserved: number;
  damaged: number;
  safetyStock: number;
  qualityControl: number;
  sourceUpdatedAt: string | null;
  lastReconciledAt: string | null;
  location: {
    id: string;
    shopifyLocationId: string;
    name: string;
    isActive: boolean;
  };
  inventoryItem: {
    id: string;
    shopifyInventoryItemId: string;
    sku: string | null;
    tracked: boolean;
    variant: {
      id: string;
      shopifyVariantId: string;
      title: string;
      displayName: string | null;
      sku: string | null;
      price: string | null;
      product: {
        id: string;
        shopifyProductId: string;
        title: string;
        status: string;
      };
    };
  };
};

export type InventoryResponse = {
  items: InventoryRow[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type LocationRow = {
  id: string;
  shopifyLocationId: string;
  name: string;
  isActive: boolean;
  fulfillsOnlineOrders: boolean;
  shipsInventory: boolean;
  hasActiveInventory: boolean;
  deactivatedAt: string | null;
  addressJson: unknown;
  shopifyUpdatedAt: string | null;
  availableInventory: number;
  incomingInventory: number;
  onHandInventory: number;
  inventoryLevelCount: number;
};

export type ProductDetail = {
  id: string;
  shopifyProductId: string;
  title: string;
  handle: string | null;
  productType: string | null;
  vendor: string | null;
  tags: string[];
  status: string;
  totalInventory: number | null;
  tracksInventory: boolean;
  publishedAt: string | null;
  shopifyCreatedAt: string | null;
  shopifyUpdatedAt: string | null;
  variants: Array<{
    id: string;
    shopifyVariantId: string;
    title: string;
    displayName: string | null;
    sku: string | null;
    barcode: string | null;
    price: string | null;
    compareAtPrice: string | null;
    position: number | null;
    availableForSale: boolean;
    inventoryQuantity: number | null;
    inventoryPolicy: string | null;
    shopifyUpdatedAt: string | null;
    options: Array<{ name: string; value: string; position: number | null }>;
    inventoryItem: null | {
      id: string;
      shopifyInventoryItemId: string;
      tracked: boolean;
      requiresShipping: boolean;
      currentLevels: Array<{
        available: number;
        incoming: number;
        committed: number;
        onHand: number;
        reserved: number;
        damaged: number;
        safetyStock: number;
        qualityControl: number;
        sourceUpdatedAt: string | null;
        lastReconciledAt: string | null;
        location: {
          id: string;
          shopifyLocationId: string;
          name: string;
          isActive: boolean;
        };
      }>;
    };
  }>;
};

export type ProductSales = {
  product: { id: string; title: string };
  window: { from: string; to: string };
  currencyCode: string | null;
  summary: {
    orderCount: number;
    orderedUnits: number;
    currentUnits: number;
    refundedUnits: number;
    grossSales: string;
    refundedSales: string;
    netSales: string;
  };
  variants: Array<{
    variantId: string | null;
    variantTitle: string | null;
    sku: string | null;
    orderCount: number;
    orderedUnits: number;
    currentUnits: number;
    refundedUnits: number;
    grossSales: string;
    refundedSales: string;
    netSales: string;
  }>;
  daily: Array<{
    date: string;
    orderCount: number;
    orderedUnits: number;
    currentUnits: number;
    grossSales: string;
    refundedSales: string;
    netSales: string;
  }>;
};

export type OrderListItem = {
  id: string;
  shopifyOrderId: string;
  name: string;
  processedAt: string | null;
  shopifyCreatedAt: string;
  shopifyUpdatedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  sourceName: string | null;
  isTest: boolean;
  currencyCode: string;
  presentmentCurrencyCode: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  currentSubtotalLineItemsQuantity: number | null;
  currentSubtotalAmount: string | null;
  currentShippingAmount: string | null;
  currentTotalDiscountsAmount: string | null;
  currentTotalTaxAmount: string | null;
  currentTotalAmount: string | null;
  discountCodes: unknown;
  lineItemCount: number;
  orderedQuantity: number;
  currentQuantity: number;
  refundCount: number;
  refundedAmount: string;
};

export type OrdersResponse = {
  items: OrderListItem[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type OrderDetail = {
  id: string;
  shopifyOrderId: string;
  name: string;
  shopifyCreatedAt: string;
  processedAt: string | null;
  shopifyUpdatedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  sourceName: string | null;
  isTest: boolean;
  currencyCode: string;
  presentmentCurrencyCode: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  currentSubtotalLineItemsQuantity: number | null;
  currentSubtotalAmount: string | null;
  currentShippingAmount: string | null;
  currentTotalDiscountsAmount: string | null;
  currentTotalTaxAmount: string | null;
  currentTotalAmount: string | null;
  discountCodes: unknown;
  lineItems: Array<{
    id: string;
    shopifyLineItemId: string;
    shopifyProductId: string | null;
    shopifyVariantId: string | null;
    sku: string | null;
    title: string;
    variantTitle: string | null;
    quantity: number;
    currentQuantity: number;
    refundableQuantity: number;
    originalUnitPrice: string | null;
    originalTotal: string | null;
    discountedTotal: string | null;
    discountedUnitPriceAfterAllDiscounts: string | null;
    totalDiscount: string | null;
    discountAllocations: unknown;
    requiresShipping: boolean;
    restockable: boolean;
    product: { id: string; title: string } | null;
    variant: { id: string; title: string; displayName: string | null; sku: string | null } | null;
  }>;
  refunds: Array<{
    id: string;
    shopifyRefundId: string | null;
    shopifyCreatedAt: string | null;
    processedAt: string | null;
    shopifyUpdatedAt: string | null;
    totalRefunded: string | null;
    currencyCode: string | null;
    lineItems: Array<{
      id: string;
      shopifyRefundLineId: string | null;
      quantity: number;
      restocked: boolean;
      restockType: string | null;
      price: string | null;
      subtotal: string | null;
      tax: string | null;
      orderLineItemId: string;
      location: { id: string; name: string } | null;
    }>;
  }>;
};

export type ShopifyInstallResponse = {
  shop: string;
  authorizationUrl: string;
};

export type ShopifySyncResult = {
  syncRunId: string;
  status: string;
  resourceType: string;
  recordsRead: number;
  recordsWritten: number;
  breakdown?: Record<string, number | boolean>;
};

export type ShopifyBackfillStart = {
  syncRunId: string;
  status: "RUNNING";
  resourceType: string;
  providerOperationId: string;
  providerStatus: string;
  historyAccess: "LAST_60_DAYS" | "ALL_ORDERS";
};

export type ShopifyBackfillStatus = {
  syncRunId: string;
  status: "RUNNING" | "SUCCEEDED" | "FAILED" | "PARTIAL" | string;
  resourceType: string;
  providerOperationId?: string;
  providerStatus?: string;
  objectCount?: string | number | null;
  historyAccess?: "LAST_60_DAYS" | "ALL_ORDERS";
  recordsRead?: number;
  recordsWritten?: number;
  lastError?: string | null;
  finishedAt?: string | null;
  breakdown?: {
    orders: number;
    lineItems: number;
    refunds: number;
    refundLineItems: number;
  };
};
