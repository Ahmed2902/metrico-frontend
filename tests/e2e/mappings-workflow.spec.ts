import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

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

test("Mappings queue deep-links each Meta ad into the focused review workflow", async ({ page }) => {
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
});

test("Exact mapping deep-link loads the selected ad and merchant correction workspace", async ({ page }) => {
  let exactReadCalls = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/mappings/ads/meta-ad-42": () => {
      exactReadCalls += 1;
      return { json: mappingAd };
    },
    "GET /v1/stores/store_test_1/integrations/meta/mappings/ads/meta-ad-42/suggestions": {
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
    "GET /v1/stores/store_test_1/analytics/products": { json: emptyAnalyticsList },
    "GET /v1/stores/store_test_1/analytics/collections": { json: emptyAnalyticsList },
  });

  await page.goto("/app/mappings?ad=meta-ad-42");

  await expect(page.getByRole("heading", { name: "Hoodie prospecting" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Product target" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choose what this ad promotes" })).toBeVisible();
  await expect(page.getByText("Hoodie", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Your correction becomes durable merchant-confirmed evidence/)).toBeVisible();
  expect(exactReadCalls).toBe(1);
});
