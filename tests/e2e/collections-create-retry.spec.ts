import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const window = {
  days: 30,
  current: { from: "2026-08-19", to: "2026-09-17" },
  comparison: { from: "2026-07-20", to: "2026-08-18" },
};

const listResponse = {
  window,
  currency: "USD",
  methodology: "SHOPIFY_ORDER_COHORT_WITH_CURRENT_COLLECTION_MEMBERSHIP",
  membershipSnapshot: "CURRENT",
  pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
  items: [],
};

const productMetrics = {
  orderCount: 0,
  soldUnits: 0,
  refundedUnits: 0,
  netUnits: 0,
  productRevenue: 0,
  refunds: 0,
  netProductRevenue: 0,
  cogs: null,
  costCoverage: 0,
  contributionBeforeAds: null,
};

const productsResponse = {
  window,
  currency: "USD",
  methodology: "SHOPIFY_ORDER_COHORT",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{
    product: {
      id: "product-1",
      shopifyProductId: "gid://shopify/Product/1",
      title: "Classic hoodie",
      status: "ACTIVE",
      vendor: "Metrico Test",
      productType: "Hoodie",
      totalInventory: 12,
    },
    current: productMetrics,
    comparison: productMetrics,
    change: {
      orderCount: null,
      soldUnits: null,
      refundedUnits: null,
      netUnits: null,
      productRevenue: null,
      refunds: null,
      netProductRevenue: null,
      cogs: null,
      costCoverage: null,
      contributionBeforeAds: null,
    },
  }],
};

const detailResponse = {
  collection: {
    id: "collection-new",
    shopifyCollectionId: "gid://shopify/Collection/2",
    title: "Paid social winners",
    handle: "paid-social-winners",
    descriptionHtml: null,
    imageUrl: null,
    sortOrder: "MANUAL",
    shopifyUpdatedAt: "2026-09-20T00:00:00.000Z",
    productCount: 1,
  },
  membershipSnapshot: "CURRENT",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  products: [{
    position: 1,
    id: "product-1",
    shopifyProductId: "gid://shopify/Product/1",
    title: "Classic hoodie",
    handle: "classic-hoodie",
    productType: "Hoodie",
    vendor: "Metrico Test",
    status: "ACTIVE",
    totalInventory: 12,
    tracksInventory: true,
    publishedAt: "2026-09-01T00:00:00.000Z",
  }],
};

test("retrying a partial collection only retries product membership and never creates a duplicate", async ({ page }) => {
  let createCalls = 0;
  let membershipCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "GET /v1/stores/store_test_1/analytics/products": { json: productsResponse },
    "POST /v1/stores/store_test_1/integrations/shopify/collections": () => {
      createCalls += 1;
      return {
        status: 201,
        json: {
          collection: {
            id: "collection-new",
            shopifyCollectionId: "gid://shopify/Collection/2",
            title: "Paid social winners",
            handle: "paid-social-winners",
          },
        },
      };
    },
    "POST /v1/stores/store_test_1/integrations/shopify/collections/collection-new/products": () => {
      membershipCalls += 1;
      if (membershipCalls === 1) {
        return { status: 503, json: { error: { message: "Temporary Shopify membership failure" } } };
      }
      return { status: 200, json: { added: 1 } };
    },
    "GET /v1/stores/store_test_1/analytics/collections/collection-new": { json: detailResponse },
  });

  await page.goto("/app/collections");
  await page.getByRole("button", { name: "Create collection" }).first().click();
  await page.getByPlaceholder("e.g. Paid social winners").fill("Paid social winners");
  await page.getByRole("checkbox", { name: "Select Classic hoodie" }).check();
  await page.locator("form").getByRole("button", { name: "Create collection" }).click();

  await expect(page.getByText("Collection exists, but products need attention.", { exact: true })).toBeVisible();
  await expect(page.getByText(/collection was created in Shopify, but the selected products could not be added/i)).toBeVisible();
  await expect.poll(() => createCalls).toBe(1);
  await expect.poll(() => membershipCalls).toBe(1);

  await page.locator("form").getByRole("button", { name: "Retry adding products" }).click();

  await expect.poll(() => membershipCalls).toBe(2);
  await expect.poll(() => createCalls).toBe(1);
  await expect(page).toHaveURL(/\/app\/collections\/collection-new$/, { timeout: 15_000 });
  await expect(page.getByText("Classic hoodie", { exact: true })).toBeVisible();
});

