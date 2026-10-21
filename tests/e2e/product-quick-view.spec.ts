import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const productMetrics = {
  orderCount: 12,
  soldUnits: 18,
  refundedUnits: 2,
  netUnits: 16,
  productRevenue: 2400,
  refunds: 220,
  netProductRevenue: 2180,
  cogs: 900,
  costCoverage: 0.95,
  contributionBeforeAds: 1280,
};

const productList = {
  window: {
    days: 30,
    current: { from: "2026-08-22", to: "2026-09-20" },
    comparison: { from: "2026-07-23", to: "2026-08-21" },
  },
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{
    product: {
      id: "product_1",
      shopifyProductId: "gid://shopify/Product/111",
      title: "Classic Black Hoodie",
      handle: "classic-black-hoodie",
      status: "ACTIVE",
      vendor: "Metrico Goods",
      productType: "Hoodies",
      tracksInventory: true,
      totalInventory: 21,
    },
    current: productMetrics,
    comparison: { ...productMetrics, netProductRevenue: 1800, orderCount: 10 },
    change: {
      orderCount: 0.2,
      soldUnits: 0.2,
      refundedUnits: 0,
      netUnits: 0.2,
      productRevenue: 0.2,
      refunds: 0,
      netProductRevenue: 0.211,
      cogs: 0,
      costCoverage: 0,
      contributionBeforeAds: 0.1,
    },
  }],
};

const productDetail = {
  window: productList.window,
  currency: "USD",
  methodology: "SHOPIFY_PRODUCT_ECONOMICS",
  product: {
    ...productList.items[0].product,
    tags: ["core"],
    tracksInventory: true,
    totalInventory: 21,
    variants: [
      {
        id: "variant_s",
        shopifyVariantId: "gid://shopify/ProductVariant/201",
        title: "Small",
        displayName: "Black / Small",
        sku: "HOOD-BLK-S",
        price: 120,
        compareAtPrice: null,
        availableForSale: true,
        inventoryQuantity: 8,
      },
      {
        id: "variant_l",
        shopifyVariantId: "gid://shopify/ProductVariant/202",
        title: "Large",
        displayName: "Black / Large",
        sku: "HOOD-BLK-L",
        price: 120,
        compareAtPrice: null,
        availableForSale: true,
        inventoryQuantity: 13,
      },
    ],
    collections: [{ id: "collection_1", title: "Core", handle: "core" }],
  },
  current: productMetrics,
  comparison: productList.items[0].comparison,
  change: productList.items[0].change,
  daily: [],
};

const productSales = {
  product: { id: "product_1", title: "Classic Black Hoodie" },
  window: { from: "2026-08-22", to: "2026-09-20" },
  currencyCode: "USD",
  summary: {
    orderCount: 12,
    orderedUnits: 18,
    currentUnits: 16,
    refundedUnits: 2,
    grossSales: "2400",
    refundedSales: "220",
    netSales: "2180",
  },
  variants: [
    { variantId: "variant_s", variantTitle: "Small", sku: "HOOD-BLK-S", orderCount: 5, orderedUnits: 7, currentUnits: 6, refundedUnits: 1, grossSales: "840", refundedSales: "120", netSales: "720" },
    { variantId: "variant_l", variantTitle: "Large", sku: "HOOD-BLK-L", orderCount: 7, orderedUnits: 11, currentUnits: 10, refundedUnits: 1, grossSales: "1560", refundedSales: "100", netSales: "1460" },
  ],
  daily: [],
};

function productMocks(sales = productSales) {
  return {
    "GET /v1/stores/store_test_1/analytics/products": { json: productList },
    "GET /v1/stores/store_test_1/analytics/products/product_1": { json: productDetail },
    "GET /v1/stores/store_test_1/integrations/shopify/products/product_1/sales": { json: sales },
  };
}

test("product rows open a side drawer with exact variant sales and restore focus on close", async ({ page }) => {
  await installSignedInApiMock(page, productMocks());

  await page.goto("/app/products");
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  const opener = page.getByRole("button", { name: "View →" });
  await opener.focus();
  await opener.click();

  const drawer = page.getByRole("dialog", { name: "Classic Black Hoodie" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Close product details" })).toBeFocused();
  await expect(drawer.getByRole("heading", { name: "Classic Black Hoodie" })).toBeVisible();
  await expect(drawer.getByText("Black / Small", { exact: true })).toBeVisible();
  await expect(drawer.getByText("HOOD-BLK-S", { exact: true })).toBeVisible();
  await expect(drawer.getByText("$720.00", { exact: true })).toBeVisible();
  await expect(drawer.getByText("Black / Large", { exact: true })).toBeVisible();
  await expect(drawer.getByText("$1,460.00", { exact: true })).toBeVisible();
  await expect(drawer.getByText(/gid:\/\/shopify\//)).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("product drawer never guesses variant sales from a matching title or SKU", async ({ page }) => {
  const mismatchedSales = {
    ...productSales,
    variants: [{
      ...productSales.variants[0],
      variantId: "different_variant_id",
      variantTitle: "Small",
      sku: "HOOD-BLK-S",
      netSales: "9999",
      currentUnits: 99,
    }],
  };
  await installSignedInApiMock(page, productMocks(mismatchedSales));

  await page.goto("/app/products");
  await page.getByRole("button", { name: "View →" }).click();
  const drawer = page.getByRole("dialog", { name: "Classic Black Hoodie" });
  await expect(drawer).toBeVisible();

  const smallRow = drawer.locator(".drawer-variant-row").filter({ hasText: "Black / Small" });
  await expect(smallRow).toContainText("—");
  await expect(smallRow).not.toContainText("$9,999.00");
  await expect(smallRow).not.toContainText("99");
});

test("product drawer keeps variant sales on the selected explicit date range", async ({ page }) => {
  const salesRequests: URL[] = [];
  await installSignedInApiMock(page, {
    ...productMocks(),
    "GET /v1/stores/store_test_1/integrations/shopify/products/product_1/sales": (request) => {
      salesRequests.push(new URL(request.url()));
      return { json: productSales };
    },
  });

  await page.goto("/app/products");
  const period = page.getByLabel("Analytics period");
  await period.selectOption("CUSTOM");
  const customRange = page.getByLabel("Custom analytics date range");
  await customRange.getByLabel("From").fill("2026-07-01");
  await customRange.getByLabel("To").fill("2026-07-15");
  await page.getByRole("button", { name: "Apply" }).click();

  await page.getByRole("button", { name: "View →" }).click();
  await expect(page.getByRole("dialog", { name: "Classic Black Hoodie" })).toBeVisible();
  await expect.poll(() => salesRequests.at(-1)?.searchParams.get("from")).toBe("2026-07-01T00:00:00.000Z");
  expect(salesRequests.at(-1)?.searchParams.get("to")).toBe("2026-07-15T23:59:59.999Z");
  expect(salesRequests.at(-1)?.searchParams.get("days")).toBeNull();
});
