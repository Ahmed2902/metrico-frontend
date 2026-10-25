import type { Page } from "@playwright/test";
import {
  installSignedInApiMock,
  testStore,
  type MockApiOverrides,
} from "./mock-api";
import { dashboard, unifiedHome, decisions } from "./home-fixture";
import { commerceSnapshot } from "./commerce-fixture";
import { productList, productDetail, productSales } from "./product-fixture";
import {
  entity,
  account,
  reportWindow,
  pagination,
  current,
} from "./marketing-fixture";
export const scope = `/v1/stores/${testStore.id}`;
export const timestamp = "2026-10-24T10:00:00Z";
export const session = {
  id: "session-1",
  browserSessionId: "visit-1",
  anonymousVisitorId: "visitor-1",
  startedAt: timestamp,
  endedAt: "2026-10-24T10:03:00Z",
  eventCount: 5,
  pageViewCount: 2,
  productViewCount: 1,
  addToCartCount: 1,
  removeFromCartCount: 0,
  searchCount: 0,
  checkoutStartedAt: timestamp,
  checkoutCompletedAt: timestamp,
  orderLinkStatus: "LINKED",
  products: [],
  collections: [],
  timeline: [
    {
      eventId: "event-1",
      eventName: "PAGE_VIEW",
      eventAt: timestamp,
      pageUrl: "https://store.test/products/hoodie",
      productExternalId: null,
      variantExternalId: null,
      quantity: null,
    },
  ],
  touches: [
    {
      id: "touch-1",
      ordinal: 1,
      source: "TIKTOK",
      eventAt: timestamp,
      landingPageUrl: "https://store.test/products/hoodie",
      utmCampaign: "Winter launch",
    },
  ],
  order: {
    id: "order-1",
    name: "#1048",
    isTest: false,
    currentTotalAmount: "240",
    currencyCode: "USD",
  },
};
export const sourceMetrics = {
  touchedSessions: 10,
  linkedPurchaseSessions: 2,
  firstTouchPurchaseSessions: 2,
  lastTouchPurchaseSessions: 1,
  assistedPurchaseSessions: 1,
  singleTouchPurchaseSessions: 1,
  crossSessionPurchaseSessions: 1,
  touchToPurchaseRate: 0.2,
  averageJourneyToPurchaseMs: 300000,
  exactMetaResolutionSessions: 0,
};
const window = productList.window;
export const order = {
  id: "order-1",
  name: "#1048",
  shopifyOrderId: "1048",
  shopifyCreatedAt: timestamp,
  processedAt: timestamp,
  shopifyUpdatedAt: timestamp,
  cancelledAt: null,
  sourceName: "web",
  isTest: false,
  currencyCode: "USD",
  presentmentCurrencyCode: "USD",
  displayFinancialStatus: "PAID",
  displayFulfillmentStatus: "FULFILLED",
  currentQuantity: 2,
  orderedQuantity: 2,
  currentTotalAmount: "240",
  currentSubtotalAmount: "240",
  currentShippingAmount: "0",
  currentTotalTaxAmount: "0",
  currentTotalDiscountsAmount: "0",
  refundCount: 0,
  refundedAmount: "0",
  discountCodes: [],
  lineItems: [
    {
      id: "line-1",
      title: "Classic Black Hoodie",
      quantity: 2,
      currentQuantity: 2,
      refundableQuantity: 2,
      originalUnitPrice: "120",
      totalDiscount: "0",
      discountedTotal: "240",
      product: { id: "product_1", title: "Classic Black Hoodie" },
      variant: { id: "variant_s", title: "Small" },
    },
  ],
  refunds: [],
};
export async function setupApproved(
  page: Page,
  overrides: MockApiOverrides = {},
) {
  const commerce = dashboard.overview.commerce;
  const paid = {
    ...unifiedHome(true),
    accounts: [account],
    providerEvidence: [
      {
        provider: "TIKTOK",
        currency: "USD",
        accountIds: [account.id],
        current,
        comparison: current,
        change: {},
      },
    ],
  };
  const customer = {
    window,
    currency: "USD",
    coverage: { current: 1, comparison: 1 },
    total: commerce,
    segments: {
      new: { ...commerce, current: { ...commerce.current, orders: 12 } },
      returning: { ...commerce, current: { ...commerce.current, orders: 8 } },
      unknown: { ...commerce, current: { ...commerce.current, orders: 0 } },
    },
  };
  await installSignedInApiMock(page, {
    "GET /v1/stores": {
      json: {
        stores: [
          {
            ...testStore,
            pixelInstallation: { status: "ACTIVE", lastEventAt: timestamp },
          },
        ],
      },
    },
    [`GET ${scope}/demo`]: {
      json: { available: true, hasLiveCampaigns: true, productCount: 2 },
    },
    [`GET ${scope}/analytics/dashboard`]: { json: dashboard },
    [`GET ${scope}/analytics/advertising/unified`]: { json: paid },
    [`GET ${scope}/analytics/unified/decisions`]: { json: decisions },
    [`GET ${scope}/analytics/performance`]: {
      json: {
        ...dashboard.sections.performance.data,
        summary: { commerce: commerce.current },
      },
    },
    [`GET ${scope}/analytics/customers`]: { json: customer },
    [`GET ${scope}/commerce/snapshot`]: {
      json: { ...commerceSnapshot, currency: "USD" },
    },
    [`GET ${scope}/analytics/collections`]: {
      json: {
        window,
        currency: "USD",
        items: [],
        pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
      },
    },
    [`GET ${scope}/analytics/products`]: { json: productList },
    [`GET ${scope}/analytics/products/product_1`]: { json: productDetail },
    [`GET ${scope}/analytics/products/images`]: {
      json: {
        items: [
          { productId: "product_1", imageUrl: "/brand/providers/shopify.svg" },
        ],
      },
    },
    [`GET ${scope}/analytics/products/product_1/inventory-history`]: {
      json: { points: [] },
    },
    [`GET ${scope}/integrations/shopify/products/product_1/sales`]: {
      json: productSales,
    },
    [`GET ${scope}/analytics/product-ads/unified/product_1`]: {
      json: {
        currency: "USD",
        mapping: { evidence: [] },
        current: { advertising: { spend: 0, providerConversionValue: 0 } },
      },
    },
    [`GET ${scope}/intelligence/settings/inventory-planning`]: {
      json: { inventoryRestockLeadTimeDays: 14, inventoryLowStockThreshold: 5 },
    },
    [`GET ${scope}/analytics/inventory`]: {
      json: {
        window,
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        items: [
          {
            inventoryItemId: "stock-1",
            unitsSoldInWindow: 30,
            unitsPerDay: 1,
            daysCover: 8,
            product: productDetail.product,
            variant: productDetail.product.variants[0],
            tracked: true,
            available: 8,
            incoming: 2,
            committed: 1,
            onHand: 9,
            locations: [
              {
                location: { id: "location-1", name: "Main warehouse" },
                available: 8,
                incoming: 2,
                committed: 1,
                onHand: 9,
              },
            ],
          },
        ],
      },
    },
    [`GET ${scope}/integrations/shopify/locations`]: {
      json: [
        {
          id: "location-1",
          name: "Main warehouse",
          isActive: true,
          addressJson: { city: "Cairo" },
          availableInventory: 8,
          onHandInventory: 9,
          incomingInventory: 2,
        },
      ],
    },
    [`GET ${scope}/integrations/shopify/orders`]: {
      json: { items: [order], page: 1, limit: 25, total: 1, hasMore: false },
    },
    [`GET ${scope}/integrations/shopify/orders/order-1`]: { json: order },
    [`GET ${scope}/pixel/sessions`]: {
      json: { items: [session], pagination: { page: 1, limit: 25, total: 1 } },
    },
    [`GET ${scope}/pixel/sessions/session-1`]: { json: session },
    [`GET ${scope}/pixel/journeys/visitor-1`]: {
      json: { sessions: [session], sessionCount: 1 },
    },
    [`GET ${scope}/pixel/analytics/overview`]: {
      json: {
        current: {
          sessions: 10,
          productViewSessions: 8,
          addToCartSessions: 4,
          checkoutStartSessions: 3,
          linkedPurchaseSessions: 2,
        },
      },
    },
    [`GET ${scope}/pixel/analytics/products/product_1`]: {
      json: {
        current: {
          productViewSessions: 10,
          addToCartSessions: 3,
          checkoutStartSessions: 2,
          linkedPurchaseSessions: 1,
        },
      },
    },
    [`GET ${scope}/pixel/attribution/sources`]: {
      json: {
        window,
        items: [
          {
            dimensionKey: "source:TIKTOK",
            source: "TIKTOK",
            current: sourceMetrics,
            comparison: sourceMetrics,
            change: {},
          },
        ],
        pagination: { page: 1, limit: 50, total: 1 },
      },
    },
    [`GET ${scope}/pixel/attribution/paths`]: {
      json: {
        window,
        items: [
          {
            path: "TIKTOK > DIRECT",
            current: {
              linkedPurchaseSessions: 1,
              averageJourneyToPurchaseMs: 300000,
            },
          },
        ],
        pagination: { page: 1, limit: 10, total: 1 },
      },
    },
    ...Object.fromEntries(
      (["campaigns", "groups", "ads"] as const).map((kind) => [
        `GET ${scope}/analytics/advertising/unified/${kind}`,
        {
          json: {
            window: reportWindow,
            items: [
              entity(
                kind === "campaigns"
                  ? "CAMPAIGN"
                  : kind === "groups"
                    ? "GROUP"
                    : "AD",
                true,
              ),
            ],
            pagination,
          },
        },
      ]),
    ),
    [`GET ${scope}/analytics/advertising/unified/daily`]: {
      json: {
        window,
        accounts: [account],
        points: [
          {
            date: "2026-10-22",
            currency: "USD",
            spend: 40,
            purchaseValue: 120,
            purchases: 1,
            clicks: 12,
            impressions: 200,
          },
        ],
      },
    },
    [`GET ${scope}/analytics/products/catalog`]: {
      json: {
        items: [
          { id: "product_1", title: "Classic Black Hoodie", imageUrl: null },
        ],
        pagination,
      },
    },
    [`GET ${scope}/integrations/shopify/status`]: {
      json: {
        store: testStore,
        connection: { status: "ACTIVE", scopes: [], lastSyncedAt: timestamp },
        counts: { products: 17, variants: 20, orders: 8, locations: 1 },
      },
    },
    [`GET ${scope}/integrations/tiktok/status`]: {
      json: {
        status: "DISCONNECTED",
        selectedAdvertiserIds: [],
        selectedCatalogIds: [],
        scopes: [],
      },
    },
    [`GET ${scope}/pixel/status`]: {
      json: { status: "ACTIVE", lastEventAt: timestamp },
    },
    [`GET ${scope}/integrations/sync-runs`]: { json: { syncRuns: [] } },
    [`GET ${scope}/conversion-delivery/destinations`]: { json: { items: [] } },
    [`GET ${scope}/conversion-delivery/signal-health`]: {
      json: {
        commercePurchases: 0,
        enhancedMatchingApproved: false,
        providers: [],
      },
    },
    [`GET ${scope}/conversion-delivery/delivery-health`]: {
      json: { items: [] },
    },
    [`GET ${scope}/conversion-delivery/test-orders`]: { json: { orders: [] } },
    ...overrides,
  });
}
