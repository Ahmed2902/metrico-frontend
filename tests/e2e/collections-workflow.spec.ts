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
        vendor: "Stride Test",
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
        vendor: "Stride Test",
        status: "ACTIVE",
        totalInventory: 3,
        tracksInventory: true,
        publishedAt: "2026-09-01T00:00:00.000Z",
      },
    ],
  };
}

test("collection list opens exact membership and product drill-down", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1": { json: detailResponse() },
  });

  await page.goto("/app/collections");

  await expect(page.getByRole("heading", { name: "Collections", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect ↗" })).toHaveAttribute("href", "/app/collections/collection-1");
  await page.getByRole("link", { name: "Fall winners" }).click();

  await expect(page).toHaveURL(/\/app\/collections\/collection-1$/);
  await expect(page.getByRole("heading", { name: "Fall winners", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Classic hoodie", { exact: true })).toBeVisible();
  await expect(page.getByText("Everyday tee", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect product ↗" }).first()).toHaveAttribute("href", "/app/products/product-1");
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

test("owner creates a real Shopify collection and lands on its Stride detail", async ({ page }) => {
  let submittedTitle: unknown = null;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: listResponse },
    "POST /v1/stores/store_test_1/shopify/collections": async (request) => {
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
    "GET /v1/stores/store_test_1/analytics/collections/collection-new": {
      json: detailResponse("collection-new", "Paid social winners"),
    },
  });

  await page.goto("/app/collections");
  await page.getByRole("button", { name: "Create collection" }).click();
  await page.getByPlaceholder("Collection title").fill("Paid social winners");
  await page.getByRole("button", { name: "Create in Shopify" }).click();

  await expect.poll(() => submittedTitle).toBe("Paid social winners");
  await expect(page).toHaveURL(/\/app\/collections\/collection-new$/);
  await expect(page.getByRole("heading", { name: "Paid social winners", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Classic hoodie", { exact: true })).toBeVisible();
});
