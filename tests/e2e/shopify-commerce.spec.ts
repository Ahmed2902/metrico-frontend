import { expect, test } from "@playwright/test";
import { setupApproved, scope } from "./helpers/approved-fixture";
test("inventory renders legacy products without status and keeps known status filters accurate", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const items = [undefined, null, "", "ACTIVE", "DRAFT"].map((status, i) => ({
    inventoryItemId: `legacy-stock-${i}`,
    // The deployed inventory query originally selected only these identity fields.
    product: {
      id: `product-${i}`,
      shopifyProductId: `gid://shopify/Product/${i}`,
      title: `Legacy product ${i}`,
      ...(status === undefined ? {} : { status }),
    },
    variant: {
      id: `variant-${i}`,
      shopifyVariantId: `gid://shopify/ProductVariant/${i}`,
      title: "Default Title",
      displayName: null,
      sku: null,
    },
    tracked: true,
    available: 8,
    incoming: 0,
    committed: 0,
    onHand: 8,
    unitsSoldInWindow: 0,
    unitsPerDay: 0,
    daysCover: null,
    locations: [],
  }));
  await setupApproved(page, {
    [`GET ${scope}/analytics/inventory`]: {
      json: {
        inventoryMode: "TRUSTED",
        window: {},
        pagination: { page: 1, limit: 100, total: items.length, totalPages: 1 },
        items,
      },
    },
  });
  await page.goto("/app/products/classic/inventory");
  const stock = page.getByRole("region", { name: "Stock", exact: true });
  await expect(stock.locator("tbody tr")).toHaveCount(5);
  await expect(stock.locator('[data-status="UNKNOWN"]')).toHaveCount(3);
  await page
    .getByLabel("Product status", { exact: true })
    .selectOption("ACTIVE");
  await expect(stock.locator("tbody tr")).toHaveCount(1);
  await expect(stock.locator("tbody")).toContainText("Legacy product 3");
  await page
    .getByLabel("Product status", { exact: true })
    .selectOption("DRAFT");
  await expect(stock.locator("tbody tr")).toHaveCount(1);
  await expect(stock.locator("tbody")).toContainText("Legacy product 4");
  expect(errors).toEqual([]);
});
test("one commerce report contains sales, customers, discounts and returns without ad requests", async ({
  page,
}) => {
  const ads: string[] = [];
  page.on("request", (r) => {
    if (/advertising|integrations\/(tiktok|meta|google)/.test(r.url()))
      ads.push(r.url());
  });
  await setupApproved(page);
  await page.goto("/app/reports/classic");
  for (const title of [
    "Net order sales over time",
    "Customer order mix",
    "Discounts by product",
    "Refunds by product",
    "Customer segments",
    "Performance comparison",
  ])
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  await expect(
    page.getByLabel("Analytics period", { exact: true }),
  ).toHaveCount(1);
  expect(ads).toEqual([]);
});
test("inventory keeps stock forecasts inline and preserves locations", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await setupApproved(page);
  await page.goto("/app/products/classic/inventory");
  await expect(page).toHaveURL(/app\/products\/classic\/inventory$/);
  await expect(
    page.getByRole("heading", { name: "Inventory", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Locations", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("runway");
  await expect(page.locator("main")).not.toContainText("Stock to review");
  await expect(page.locator("main details")).toHaveCount(0);
  expect(requests.some((r) => r.includes("/commerce/snapshot"))).toBe(false);
});
test("orders paginate and expose test orders only when explicitly selected", async ({
  page,
}) => {
  const reads: URL[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/shopify/orders?")) reads.push(new URL(r.url()));
  });
  await setupApproved(page);
  await page.goto("/app/orders/classic");
  await expect(page.getByRole("link", { name: "#1048" })).toBeVisible();
  expect(reads[0]!.searchParams.get("isTest")).toBe("false");
  const filtered = page.waitForResponse(
    (response) =>
      response.url().includes("/shopify/orders?") &&
      !new URL(response.url()).searchParams.has("isTest"),
  );
  await page.getByLabel("Test order filter").selectOption("all");
  await filtered;
  await expect
    .poll(() => reads.some((r) => !r.searchParams.has("isTest")))
    .toBe(true);
  await page.getByRole("link", { name: "#1048" }).click();
  await expect(page).toHaveURL(/app\/orders\/classic\/order-1/);
  await expect(
    page.getByRole("heading", { name: "Refund history" }),
  ).toBeVisible();
});
test("collection selection requests a server-filtered page and resets pagination", async ({
  page,
}) => {
  const queries: URLSearchParams[] = [];
  await setupApproved(page, {
    [`GET ${scope}/analytics/collections`]: {
      json: {
        items: [{ collection: { id: "collection-1", title: "Winter" } }],
      },
    },
  });
  page.on("request", (r) => {
    if (r.url().includes("/analytics/products?"))
      queries.push(new URL(r.url()).searchParams);
  });
  await page.goto("/app/products/classic");
  await page
    .getByLabel("Collection", { exact: true })
    .selectOption("collection-1");
  await expect
    .poll(() =>
      queries.some(
        (q) =>
          q.get("collectionId") === "collection-1" && q.get("page") === "1",
      ),
    )
    .toBe(true);
});

test("inventory follows the reference columns and searches and exports the complete catalog", async ({
  page,
}, info) => {
  const { scope } = await import("./helpers/approved-fixture");
  const { productDetail } = await import("./helpers/product-fixture");
  const settings = {
    inventoryRestockLeadTimeDays: 14,
    inventoryLowStockThreshold: 5,
  };
  const quantities = [
    [0, 1, 0],
    [16, 8, 2],
    [30, 1, 30],
    [200, 1, 200],
    [40, 0, null],
  ];
  const items = quantities.map(([available, pace, cover], i) => ({
    inventoryItemId: `stock-${i}`,
    product: {
      ...productDetail.product,
      title: [
        "Sold out shoe",
        "Running shoe",
        "Trail shoe",
        "Overstocked shoe",
        "Winter shoe",
      ][i],
    },
    variant: {
      ...productDetail.product.variants[0],
      title: `Size ${40 + i}`,
      sku: `SHOE-${40 + i}`,
    },
    tracked: true,
    available,
    incoming: 4,
    committed: 0,
    onHand: available,
    unitsSoldInWindow: (pace ?? 0) * 30,
    unitsPerDay: pace,
    daysCover: cover,
    locations: [
      {
        location: { id: "location-1", name: "Main warehouse" },
        available: 5,
        incoming: 1,
        committed: 0,
        onHand: 5,
      },
    ],
  }));
  const requests: number[] = [];
  await setupApproved(page, {
    [`GET ${scope}/intelligence/settings/inventory-planning`]: {
      json: settings,
    },
    [`GET ${scope}/analytics/inventory`]: (request) => {
      const p = Number(new URL(request.url()).searchParams.get("page"));
      requests.push(p);
      return {
        json: {
          inventoryMode: "TRUSTED",
          window: {},
          pagination: { page: p, limit: 100, total: 5, totalPages: 2 },
          items: p === 1 ? items.slice(0, 2) : items.slice(2),
        },
      };
    },
  });
  await page.goto("/app/products/classic/inventory");
  const stock = page.getByRole("region", { name: "Stock", exact: true });
  await expect(stock.locator("thead th")).toHaveText([
    "Product ↑",
    "Status",
    "Stock",
    "Available ↕",
    "Incoming ↕",
    "Stockout in ↕",
    "Reorder suggestion ↕",
    "Reorder in ↕",
    "Sales velocity ↕",
  ]);
  await expect(stock.getByText("Winter shoe", { exact: true })).toBeVisible();
  expect(requests).toEqual([1, 2]);
  await expect(
    page.getByLabel("Inventory stock summary").getByRole("button"),
  ).toHaveCount(5);
  await expect(stock.getByText("Order now", { exact: true })).toHaveCount(2);
  await page.getByLabel("Search inventory").fill("Winter");
  await expect(stock.locator("tbody tr")).toHaveCount(1);
  const download = page.waitForEvent("download");
  await stock.getByRole("button", { name: "Export CSV", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("metrico-inventory.csv");
  await stock.getByRole("button", { name: "Clear filters" }).click();
  await page
    .getByLabel("Inventory stock summary")
    .getByRole("button", { name: /Overstocked/ })
    .click();
  await expect(stock.locator("tbody tr")).toHaveCount(1);
  await expect(stock).toContainText("Overstocked shoe");
  await stock.getByRole("button", { name: "Clear filters" }).click();
  await page.getByLabel("Location", { exact: true }).selectOption("location-1");
  const trail = stock.getByRole("row").filter({ hasText: "Trail shoe" });
  await expect(trail.locator("td").nth(5)).toHaveText("—");
  await expect(trail.locator("td").nth(8)).toHaveText("—");
  await stock.getByRole("button", { name: "Clear filters" }).click();
  await page.screenshot({
    path: info.outputPath("inventory-light.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.screenshot({
    path: info.outputPath("inventory-dark.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});
