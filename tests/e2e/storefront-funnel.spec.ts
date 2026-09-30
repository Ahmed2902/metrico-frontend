import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const current = {
  sessions: 1000,
  pageViews: 2200,
  productViews: 1250,
  collectionViews: 150,
  searches: 60,
  addToCartEvents: 200,
  removeFromCartEvents: 20,
  cartViews: 180,
  productViewSessions: 700,
  collectionViewSessions: 120,
  searchSessions: 50,
  addToCartSessions: 180,
  cartViewSessions: 160,
  cartViewCheckoutSessions: 110,
  cartViewPurchaseSessions: 48,
  checkoutStartSessions: 100,
  checkoutCompletedSessions: 45,
  linkedPurchaseSessions: 40,
  productViewRate: 0.7,
  addToCartRate: 0.18,
  cartViewRate: 0.16,
  viewToCartRate: 0.2571,
  cartViewToCheckoutRate: 0.6875,
  checkoutStartRate: 0.1,
  linkedPurchaseRate: 0.04,
  cartToPurchaseRate: 0.2222,
  cartViewToPurchaseRate: 0.3,
  checkoutToPurchaseRate: 0.4,
  averageSessionToPurchaseMs: 120000,
  exactResolutionSessions: 850,
  partialResolutionSessions: 100,
  unresolvedResolutionSessions: 45,
  conflictResolutionSessions: 5,
};

const overview = {
  window: {
    days: 30,
    current: { fromDate: "2026-08-22", toDate: "2026-09-20", metaFrom: "", metaTo: "", instantFrom: "", instantTo: "" },
    comparison: { fromDate: "2026-07-23", toDate: "2026-08-21", metaFrom: "", metaTo: "", instantFrom: "", instantTo: "" },
  },
  current,
  comparison: { ...current, sessions: 900, linkedPurchaseSessions: 32, linkedPurchaseRate: 0.0356 },
  change: { sessions: 0.111, productViewRate: 0.02, addToCartRate: 0.01, checkoutStartRate: 0.005, linkedPurchaseRate: 0.124 },
  dataQuality: { state: "READY", limitations: [], lastRolledUpAt: "2026-09-20T12:00:00.000Z" },
  methodology: {
    source: "STRIDE_PIXEL",
    sessionCohort: "CURRENT",
    purchaseTruth: "Shopify-linked purchase sessions.",
    cartViewFunnel: "Observed cart-view funnel.",
    interpretation: "Observed first-party storefront behavior.",
  },
  understanding: {
    current: {
      cartAbandonmentRate: 0.7,
      checkoutCompletionRate: 0.4,
      checkoutAbandonmentRate: 0.6,
      largestFunnelDropStage: "PRODUCT_TO_CART",
      largestFunnelDropRate: 0.7429,
      checkoutStartPurchaseSessions: 40,
    },
    comparison: {
      cartAbandonmentRate: 0.72,
      checkoutCompletionRate: 0.38,
      checkoutAbandonmentRate: 0.62,
      largestFunnelDropStage: "PRODUCT_TO_CART",
      largestFunnelDropRate: 0.75,
      checkoutStartPurchaseSessions: 32,
    },
    changePoints: {
      cartAbandonmentRate: -0.02,
      checkoutCompletionRate: 0.02,
      checkoutAbandonmentRate: -0.02,
      largestFunnelDropRate: -0.0071,
    },
    methodology: {
      cartAbandonment: "Observed cart-view sessions without a linked purchase.",
      checkoutAbandonment: "Observed checkout starts without a linked purchase.",
      largestFunnelDrop: "Largest valid observed stage drop.",
      interpretation: "Observed behavior does not prove cause.",
    },
  },
};

const products = {
  window: overview.window,
  dimension: "PRODUCT",
  items: [{
    dimensionKey: "product:1",
    product: { id: "product_1", shopifyProductId: "gid://shopify/Product/1", title: "Classic Black Hoodie", handle: "classic-black-hoodie", status: "ACTIVE" },
    collection: null,
    productExternalId: "gid://shopify/Product/1",
    variantExternalId: null,
    collectionExternalId: null,
    landingPageUrl: null,
    current,
    comparison: overview.comparison,
    change: overview.change,
  }, {
    dimensionKey: "external:unmatched",
    product: null,
    collection: null,
    productExternalId: "gid://shopify/Product/999",
    variantExternalId: null,
    collectionExternalId: null,
    landingPageUrl: null,
    current: { ...current, sessions: 20 },
    comparison: { ...current, sessions: 10 },
    change: { sessions: 1 },
  }],
  pagination: { page: 1, limit: 30, total: 2 },
  dataQuality: overview.dataQuality,
  methodology: overview.methodology,
};

test("Storefront presents a merchant funnel and hides raw Shopify IDs from product labels", async ({ page }, testInfo) => {
  const storeWithPixel = {
    ...testStore,
    pixelInstallation: { status: "ACTIVE", lastEventAt: "2026-09-20T12:00:00.000Z" },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [storeWithPixel] } },
    "GET /v1/stores/store_test_1/pixel/analytics/overview": { json: overview },
    "GET /v1/stores/store_test_1/pixel/analytics/products": { json: products },
    "GET /v1/stores/store_test_1/pixel/attribution/sources": { json: { items: [] } },
  });

  await page.goto("/app/behavior");

  await expect(page.getByRole("heading", { name: "Storefront", exact: true })).toBeVisible();
  const funnel = page.getByRole("group", { name: "Storefront sessions funnel" });
  await expect(funnel).toBeVisible();
  await expect(funnel.getByText("Sessions", { exact: true })).toBeVisible();
  await expect(funnel.getByText("Viewed product", { exact: true })).toBeVisible();
  await expect(funnel.getByText("Added to cart", { exact: true })).toBeVisible();
  await expect(funnel.getByText("Reached checkout", { exact: true })).toBeVisible();
  await expect(funnel.getByText("Purchased", { exact: true })).toBeVisible();
  await expect(page.getByText("Cart abandonment", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Checkout abandonment", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Classic Black Hoodie", { exact: true })).toBeVisible();
  await expect(page.getByText("Unmatched product", { exact: true })).toBeVisible();
  await expect(page.getByText(/gid:\/\/shopify\/Product/)).toHaveCount(0);
  await page.setViewportSize({ width: 1900, height: 1000 });
  const cards = await page.locator(".behavior-kpi-grid > article").evaluateAll((elements) => elements.map((element) => ({ top: element.getBoundingClientRect().top, width: element.getBoundingClientRect().width })));
  expect(new Set(cards.map((card) => Math.round(card.top))).size).toBe(1);
  expect(cards[0].width).toBeLessThan(260);
  await page.screenshot({ path: testInfo.outputPath("pixels-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(funnel).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("pixels-mobile.png"), fullPage: true });
});
