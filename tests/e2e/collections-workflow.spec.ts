import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const window = {
  days: 30,
  current: { from: "2026-08-19", to: "2026-09-17" },
  comparison: { from: "2026-07-20", to: "2026-08-18" },
};

const emptyMetrics = {
  orderCount: 0,
  soldUnits: 0,
  refundedUnits: 0,
  netUnits: 0,
  productRevenue: 0,
  refunds: 0,
  netProductRevenue: 0,
};

const productMetrics = {
  ...emptyMetrics,
  cogs: null,
  costCoverage: 0,
  contributionBeforeAds: null,
};

const productChange = {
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
};

const productListResponse = {
  window,
  currency: "USD",
  methodology: "SHOPIFY_ORDER_COHORT",
  pagination: { page: 1, limit: 50, total: 2, totalPages: 1 },
  items: [
    {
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
      change: productChange,
    },
    {
      product: {
        id: "product-2",
        shopifyProductId: "gid://shopify/Product/2",
        title: "Everyday tee",
        status: "ACTIVE",
        vendor: "Metrico Test",
        productType: "T-shirt",
        totalInventory: 3,
      },
      current: productMetrics,
      comparison: productMetrics,
      change: productChange,
    },
  ],
};

const listResponse = {
  window,
  currency: "USD",
  methodology: "SHOPIFY_ORDER_COHORT_WITH_CURRENT_COLLECTION_MEMBERSHIP",
  membershipSnapshot: "CURRENT",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [
    {
      collection: {
        id: "collection-1",
        shopifyCollectionId: "gid://shopify/Collection/1",
        title: "Fall winners",
        handle: "fall-winners",
        imageUrl: null,
        productCount: 2,
      },
      current: { ...emptyMetrics, orderCount: 4, soldUnits: 6, netUnits: 6, productRevenue: 360, netProductRevenue: 360 },
      comparison: { ...emptyMetrics, orderCount: 2, soldUnits: 3, netUnits: 3, productRevenue: 180, netProductRevenue: 180 },
      change: {
        orderCount: 1,
        soldUnits: 1,
        refundedUnits: 0,
        netUnits: 1,
        productRevenue: 1,
        refunds: 0,
        netProductRevenue: 1,
      },
    },
  ],
};

function detailResponse(id = "collection-1", title = "Fall winners") {
  return {
    collection: {
      id,
      shopifyCollectionId: `gid://shopify/Collection/${id === "collection-new" ? "2" : "1"}`,
      title,
      handle: title.toLowerCase().replaceAll(" ", "-"),
      descriptionHtml: `<p>${title} selected by the merchant.</p>`,
      imageUrl: null,
      sortOrder: "MANUAL",
      shopifyUpdatedAt: "2026-09-18T12:00:00.000Z",
      productCount: 2,
    },
    membershipSnapshot: "CURRENT",
    pagination: { page: 1, limit: 50, total: 2, totalPages: 1 },
    products: [
      {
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
      },
      {
        position: 2,
        id: "product-2",
        shopifyProductId: "gid://shopify/Product/2",
        title: "Everyday tee",
        handle: "everyday-tee",
        productType: "T-shirt",
        vendor: "Metrico Test",
        status: "ACTIVE",
        totalInventory: 3,
        tracksInventory: true,
        publishedAt: "2026-09-01T00:00:00.000Z",
      },
    ],
  };
}

function performanceResponse(id = "collection-1", title = "Fall winners") {
  return {
    window,
    currency: "USD",
    membershipSnapshot: "CURRENT",
    collection: { id, title },
    current: { ...emptyMetrics, orderCount: 4, soldUnits: 6, netUnits: 6, productRevenue: 360, netProductRevenue: 360 },
    comparison: { ...emptyMetrics, orderCount: 2, soldUnits: 3, netUnits: 3, productRevenue: 180, netProductRevenue: 180 },
    change: {
      orderCount: 1,
      soldUnits: 1,
      refundedUnits: 0,
      netUnits: 1,
      productRevenue: 1,
      refunds: 0,
      netProductRevenue: 1,
    },
    daily: [],
    topProducts: [],
  };
}

test("collection list opens quick view before exact membership drill-down", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1": { json: detailResponse() },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1/performance": { json: performanceResponse() },
  });

  await page.goto("/app/collections");

  await expect(page.getByRole("heading", { name: "Collections", exact: true, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Fall winners" }).click();
  const drawer = page.getByRole("dialog", { name: "Fall winners" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Open full collection" })).toHaveAttribute("href", "/app/collections/collection-1");
  await drawer.getByRole("link", { name: "Open full collection" }).click();

  await expect(page).toHaveURL(/\/app\/collections\/collection-1$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Fall winners", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Classic hoodie", { exact: true })).toBeVisible();
  await expect(page.getByText("Everyday tee", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect product ↗" }).first()).toHaveAttribute("href", "/app/products/product-1");
});

test("collection quick view preserves its custom evidence window when opening Storefront", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1": { json: detailResponse() },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1/performance": { json: performanceResponse() },
  });

  await page.goto("/app/collections");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-01");
  await custom.getByLabel("To").fill("2026-09-17");
  await custom.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("button", { name: "Fall winners" }).click();

  const drawer = page.getByRole("dialog", { name: "Fall winners" });
  await expect(drawer).toBeVisible();
  const storefront = drawer.getByRole("link", { name: "Storefront" });
  await expect(storefront).toHaveAttribute("href", /\/app\/behavior\?from=2026-09-01&to=2026-09-17$/);
});

test("collection membership pages request only the selected slice", async ({ page }) => {
  let requestedPage = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections/collection-1": (request) => {
      requestedPage = Number(new URL(request.url()).searchParams.get("page") ?? 1);
      return {
        json: {
          ...detailResponse(),
          collection: { ...detailResponse().collection, productCount: 51 },
          pagination: { page: requestedPage, limit: 50, total: 51, totalPages: 2 },
          products: requestedPage === 1 ? detailResponse().products : [{ ...detailResponse().products[0], id: "product-51", title: "Page two product", position: 51 }],
        },
      };
    },
  });

  await page.goto("/app/collections/collection-1");
  await expect(page.getByText("Page 1 of 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect.poll(() => requestedPage).toBe(2);
  await expect(page.getByText("Page two product", { exact: true })).toBeVisible();
});

test("owner creates a Shopify collection with selected products through the mounted integration routes", async ({ page }) => {
  let submittedTitle: unknown = null;
  let submittedProductIds: unknown = null;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "GET /v1/stores/store_test_1/analytics/products": { json: productListResponse },
    "POST /v1/stores/store_test_1/integrations/shopify/collections": async (request) => {
      submittedTitle = request.postDataJSON()?.title;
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
    "POST /v1/stores/store_test_1/integrations/shopify/collections/collection-new/products": async (request) => {
      submittedProductIds = request.postDataJSON()?.productIds;
      return { status: 200, json: { added: 1 } };
    },
    "GET /v1/stores/store_test_1/analytics/collections/collection-new": {
      json: detailResponse("collection-new", "Paid social winners"),
    },
  });

  await page.goto("/app/collections");
  await page.getByRole("button", { name: "Create collection" }).first().click();
  await page.getByPlaceholder("e.g. Paid social winners").fill("Paid social winners");
  await expect(page.getByText("Choose products for this collection", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: "Select Classic hoodie" }).check();
  await expect(page.getByText("1 selected", { exact: true })).toBeVisible();
  await page.locator("form").getByRole("button", { name: "Create collection" }).click();

  await expect.poll(() => submittedTitle).toBe("Paid social winners");
  await expect.poll(() => submittedProductIds).toEqual(["product-1"]);
  await expect(page).toHaveURL(/\/app\/collections\/collection-new$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Paid social winners", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Classic hoodie", { exact: true })).toBeVisible();
});

