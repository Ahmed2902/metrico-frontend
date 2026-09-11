import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const productAdsResponse = {
  window: {
    days: 30,
    current: { from: "2026-08-13", to: "2026-09-11" },
    comparison: { from: "2026-07-14", to: "2026-08-12" },
  },
  currency: "USD",
  methodology: {
    commerce: "SHOPIFY_PRODUCT_ORDER_COHORT",
    advertising: "META_PROVIDER_ATTRIBUTION",
    mapping: "EXACT_SINGLE_PRODUCT_ONLY",
  },
  mappingPolicy: {
    minimumAutomaticConfidence: 0.85,
    merchantConfirmedOverridesAutomatic: true,
    selectedMetaAccountsOnly: true,
    multiProductAdsExcluded: true,
    sameProductMultiVariantAdsAccepted: true,
  },
  summary: {
    current: {
      netProductRevenue: 4200,
      metaSpend: 1000,
      exactMappedSpend: 800,
      unmappedSpend: 200,
      mappingCoverage: 0.8,
      excludedMetaSpend: [],
    },
    comparison: {
      netProductRevenue: 3500,
      metaSpend: 900,
      exactMappedSpend: 630,
      unmappedSpend: 270,
      mappingCoverage: 0.7,
      excludedMetaSpend: [],
    },
    change: {
      netProductRevenue: 0.2,
      metaSpend: 1 / 9,
      exactMappedSpend: 800 / 630 - 1,
      unmappedSpend: 200 / 270 - 1,
      mappingCoverage: 0.1,
    },
  },
  items: [],
  pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

test("Product × Ads makes mapping uncertainty visible instead of hiding it in totals", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/product-ads": { json: productAdsResponse },
  });

  await page.goto("/app/intelligence/product-ads");

  await expect(page.getByRole("heading", { name: "Product × Ads" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How much Meta spend can Stride explain?" })).toBeVisible();
  await expect(page.getByRole("img", { name: "80.0% of Meta spend is exactly mapped to Shopify products" })).toBeVisible();
  await expect(page.getByText("Coverage needs review")).toBeVisible();
  await expect(page.getByText("20.0% of same-currency spend remains unmapped or shared.")).toBeVisible();
  await expect(page.getByText("$800.00").first()).toBeVisible();
  await expect(page.getByText("$200.00").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Review mappings" })).toHaveAttribute("href", "/app/ads/mappings");
});
