import { expect, test } from "@playwright/test";
import { unifiedHome } from "./helpers/home-fixture";
import { installSignedInApiMock } from "./helpers/mock-api";

const productAdsResponse = {
  schemaVersion: "2.0", filters: { provider: "ALL", accountId: null, currency: null }, window: unifiedHome(true).window,
  currency: "USD", truthModel: unifiedHome(true).truthModel,
  mappingPolicy: { minimumAutomaticConfidence: 0.85, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: {},
  summary: { currency: "USD", current: { evidenceAvailable: true, compatiblePaidSpend: 1000, exactMappedSpend: 800, sharedSpend: 0, unmappedSpend: 200, ambiguousObservedSpend: 0, mappingCoverage: 0.8, missingAccountIds: [], exactMappedSpendByProvider: [] }, comparison: {}, change: { compatiblePaidSpend: 0.1 }, limitations: [] },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true }, items: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
};

test("Product × Ads makes mapping uncertainty visible instead of hiding it in totals", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/unified/advertising": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: productAdsResponse },
  });

  await page.goto("/app/intelligence/product-ads");

  await expect(page.getByRole("heading", { name: "Product × Ads" })).toBeVisible();
  await expect(page.getByText("80.0% mapping coverage")).toBeVisible();
  await expect(page.getByText("Never guessed onto individual products", { exact: true })).toBeVisible();
  await expect(page.getByText("$800.00").first()).toBeVisible();
  await expect(page.getByText("$200.00").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Review mappings →" })).toHaveAttribute("href", "/app/mappings");
});
