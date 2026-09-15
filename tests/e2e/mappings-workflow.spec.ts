import { expect, test } from "@playwright/test";
import { installApiMock, installSignedInApiMock, testSession, testStore } from "./helpers/mock-api";

const mappingAd = {
  metaAdId: "meta-ad-42",
  name: "Hoodie prospecting",
  targetScope: "PRODUCT",
  targetScopeConfidence: 0.92,
  targetScopeEvidence: { source: "landing_url" },
  effectiveStatus: "ACTIVE",
  creative: { thumbnailUrl: null, title: "Hoodie creative", productSetId: null },
  productMappings: [
    {
      id: "mapping-1",
      granularity: "PRODUCT",
      optionSelector: null,
      source: "URL_EXACT",
      confidence: 0.92,
      evidenceJson: { handle: "hoodie" },
      landingUrl: "https://stride-test-store.myshopify.com/products/hoodie",
      isMerchantConfirmed: false,
      product: {
        id: "product-1",
        shopifyProductId: "gid://shopify/Product/1",
        title: "Hoodie",
        handle: "hoodie",
      },
      variant: null,
      catalogItem: null,
    },
  ],
  collectionMappings: [],
};

const emptyAnalyticsList = {
  items: [],
  pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
};

function focusedMappingMocks(storeId: string, ad = mappingAd) {
  return {
    [`GET /v1/stores/${storeId}/integrations/meta/mappings/ads/meta-ad-42`]: { json: ad },
    [`GET /v1/stores/${storeId}/integrations/meta/mappings/ads/meta-ad-42/suggestions`]: {
      json: {
        metaAdId: "meta-ad-42",
        currentScope: "PRODUCT",
        merchantConfirmed: false,
        confidence: 0.92,
        deterministicMappings: [],
        evidence: { source: "landing_url" },
        suggestions: [],
        collections: [],
      },
    },
    [`GET /v1/stores/${storeId}/analytics/products`]: { json: emptyAnalyticsList },
    [`GET /v1/stores/${storeId}/analytics/collections`]: { json: emptyAnalyticsList },
  };
}

test("Mappings queue deep-links each Meta ad and V2 owns the desktop shell geometry", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/mappings/summary": {
      json: {
        totalAds: 1,
        scopes: { PRODUCT: 1 },
        merchantConfirmedMappings: 0,
        merchantConfirmedCollectionMappings: 0,
      },
    },
    "GET /v1/stores/store_test_1/integrations/meta/mappings/ads": {
      json: { items: [mappingAd], total: 1, page: 1, limit: 50 },
    },
  });

  await page.goto("/app/mappings");

  await expect(page.getByRole("heading", { name: "Mappings" })).toBeVisible();
  await expect(page.getByText("Hoodie prospecting")).toBeVisible();
  await expect(page.getByRole("link", { name: /Review/ })).toHaveAttribute(
    "href",
    "/app/mappings?ad=meta-ad-42",
  );

  const shellDisplay = await page.locator(".app-shell").evaluate((element) => getComputedStyle(element).display);
  const sidebarPosition = await page.locator(".stride-v2-sidebar").evaluate((element) => getComputedStyle(element).position);
  const workspaceMargin = await page.locator(".app-workspace").evaluate((element) => parseFloat(getComputedStyle(element).marginLeft));
  const topbarPosition = await page.locator(".stride-v2-topbar").evaluate((element) => getComputedStyle(element).position);
  const themeTarget = await page.getByRole("button", { name: /Switch to .* mode/ }).boundingBox();

  expect(shellDisplay).toBe("block");
  expect(sidebarPosition).toBe("fixed");
  expect(workspaceMargin).toBeGreaterThanOrEqual(240);
  expect(topbarPosition).toBe("sticky");
  expect(themeTarget?.width ?? 0).toBeGreaterThanOrEqual(38);
  expect(themeTarget?.height ?? 0).toBeGreaterThanOrEqual(38);
});

test("Exact mapping deep-link loads the selected ad and merchant correction workspace", async ({ page }) => {
  let exactReadCalls = 0;
  await installSignedInApiMock(page, {
    ...focusedMappingMocks("store_test_1"),
    "GET /v1/stores/store_test_1/integrations/meta/mappings/ads/meta-ad-42": () => {
      exactReadCalls += 1;
      return { json: mappingAd };
    },
  });

  await page.goto("/app/mappings?ad=meta-ad-42");

  await expect(page.getByRole("heading", { name: "Hoodie prospecting" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Product target" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choose what this ad promotes" })).toBeVisible();
  await expect(page.getByText("Hoodie", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Your correction becomes durable merchant-confirmed evidence/)).toBeVisible();
  expect(exactReadCalls).toBe(1);
});

test("A late mapping mutation from the previous store cannot invalidate the newly selected store", async ({ page }) => {
  const secondStore = {
    ...testStore,
    id: "store_test_2",
    name: "Second Store",
    myshopifyDomain: "second-store.myshopify.com",
  };
  const secondAd = {
    ...mappingAd,
    name: "Second Store hoodie ad",
    productMappings: mappingAd.productMappings.map((item) => ({
      ...item,
      id: "mapping-2",
      product: { ...item.product, id: "product-2", title: "Second Store Hoodie" },
    })),
  };

  let releaseOldConfirm!: () => void;
  const oldConfirmGate = new Promise<void>((resolve) => { releaseOldConfirm = resolve; });
  let secondStoreExactReads = 0;

  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore, secondStore] } },
    ...focusedMappingMocks("store_test_1"),
    ...focusedMappingMocks("store_test_2", secondAd),
    "GET /v1/stores/store_test_2/integrations/meta/mappings/ads/meta-ad-42": () => {
      secondStoreExactReads += 1;
      return { json: secondAd };
    },
    "POST /v1/stores/store_test_1/integrations/meta/mappings/ads/meta-ad-42/confirm": async () => {
      await oldConfirmGate;
      return { json: { metaAdId: "meta-ad-42", scope: "PRODUCT", confirmed: 1 } };
    },
  });

  await page.goto("/app/mappings?ad=meta-ad-42");
  await expect(page.getByRole("heading", { name: "Hoodie prospecting" })).toBeVisible();

  await page.getByRole("button", { name: "Confirm this target" }).click();
  await expect(page.getByRole("button", { name: "Confirming…" })).toBeVisible();

  await page.getByLabel("Selected store").selectOption("store_test_2");
  await expect(page.getByRole("heading", { name: "Second Store hoodie ad" })).toBeVisible();
  expect(secondStoreExactReads).toBeGreaterThanOrEqual(1);

  releaseOldConfirm();
  await page.waitForTimeout(150);

  await expect(page.getByRole("heading", { name: "Second Store hoodie ad" })).toBeVisible();
  await expect(page.getByText("Loading this ad’s mapping…")).toHaveCount(0);
});
