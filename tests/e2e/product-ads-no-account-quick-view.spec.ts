import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const productId = "22222222-2222-4222-8222-222222222222";
const window = {
  current: { from: "2026-08-26", to: "2026-09-24" },
  comparison: { from: "2026-07-27", to: "2026-08-25" },
  days: 30,
};

const product = {
  product: { id: productId, shopifyProductId: "gid://shopify/Product/1", title: "Shopify-only quick view", status: "ACTIVE" },
  mapping: {
    confidence: 0,
    merchantConfirmed: false,
    exactMappedAdCount: 0,
    limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT", "NO_ACTIVE_PRODUCT_MAPPING"],
    evidence: [],
  },
  current: {
    commerce: { evidenceAvailable: true, orderCount: 1, netProductRevenue: 90, contributionBeforeAds: 60, netUnits: 3, costCoverage: 1 },
    advertising: { evidenceAvailable: false, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] },
    storefront: { available: false, metrics: null },
    inventory: { evidenceAvailable: false, available: null, unitsPerDay: null, daysCover: null, state: "UNAVAILABLE" },
    intelligence: { contributionAfterAds: null, inventoryPressure: "UNAVAILABLE", inefficientPaidDemand: null, profitableDemand: null, confidence: "LOW", limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT"] },
  },
  comparison: {
    commerce: { netProductRevenue: 0, contributionBeforeAds: 0, netUnits: 0 },
    advertising: { evidenceAvailable: false, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] },
    storefront: { available: false, metrics: null },
    intelligence: { contributionAfterAds: null },
  },
  change: {
    commerce: { netProductRevenue: null, netUnits: null, contributionBeforeAds: null },
    advertising: { spend: null, impressions: null, clicks: null },
    contributionAfterAds: null,
  },
};

const list = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: { contributionAfterAds: "Backend owned" },
  summary: {
    currency: "USD",
    current: { evidenceAvailable: false, compatiblePaidSpend: null, exactMappedSpend: 0, sharedSpend: 0, unmappedSpend: null, ambiguousObservedSpend: 0, mappingCoverage: null, missingAccountIds: [], exactMappedSpendByProvider: [] },
    comparison: {},
    change: { compatiblePaidSpend: null },
    limitations: ["No selected advertising account is available for this scope; paid-media totals are unavailable."],
  },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: false },
  items: [product],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
};

const overview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "DETERMINISTIC" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  accounts: [],
  counts: { accounts: 0 },
  providerEvidence: [],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 90 }, comparison: { netOrderValue: 0 }, change: { netOrderValue: null } },
  blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 60, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] }, comparison: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 0, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] }, change: {}, limitations: [] },
  dataQuality: { confidence: "LOW", items: [] },
  capabilities: { reach: { available: false, reason: "Unavailable" }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue" } },
  methodology: {},
};

const decisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-24T12:00:00.000Z",
  truthModel: overview.truthModel,
  filters: { provider: "ALL", accountId: null, currency: null },
  window,
  recommendations: [],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited", MEDIUM: "Usable", HIGH: "Complete" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "LOW", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

test("Product Ads quick view keeps no-account paid-media fields unavailable instead of measured zero", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: list },
    [`GET /v1/stores/store_test_1/analytics/product-ads/unified/${productId}`]: { json: { ...list, ...product } },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });

  await page.goto("/app/intelligence/product-ads?provider=ALL");
  await page.getByRole("button", { name: /Shopify-only quick view/ }).click();

  const drawer = page.getByRole("dialog", { name: "Shopify-only quick view" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Paid-media mapping unavailable");
  await expect(drawer).not.toContainText("0% mapping confidence");

  const spend = drawer.locator(".drawer-kpi").filter({ hasText: "Exact mapped spend" });
  const providers = drawer.locator(".drawer-kpi").filter({ hasText: "Providers" });
  const contribution = drawer.locator(".drawer-kpi").filter({ hasText: "Contribution after ads" });
  await expect(spend).toContainText("Unavailable");
  await expect(providers).toContainText("Unavailable");
  await expect(providers).toContainText("Paid-media evidence unavailable");
  await expect(contribution).toContainText("Unavailable");
  await expect(drawer).toContainText("Paid-media mapping evidence is unavailable because no advertising account is selected for this scope.");
});

test("Product Ads resets backend pagination when the provider scope changes", async ({ page }) => {
  const requests: Array<{ provider: string | null; page: number }> = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": (request) => {
      const url = new URL(request.url());
      const provider = url.searchParams.get("provider");
      const requestedPage = Number(url.searchParams.get("page") ?? 1);
      requests.push({ provider, page: requestedPage });
      const google = provider === "GOOGLE_ADS";
      const googleProduct = {
        ...product,
        product: { ...product.product, id: "google-product", title: "Google page one product" },
      };
      return {
        json: {
          ...list,
          filters: { ...list.filters, provider: provider ?? "META" },
          items: google ? (requestedPage === 1 ? [googleProduct] : []) : [product],
          pagination: google
            ? { page: requestedPage, limit: 50, total: 1, totalPages: 1 }
            : { page: requestedPage, limit: 50, total: 200, totalPages: 4 },
        },
      };
    },
  });

  await page.goto("/app/intelligence/product-ads?provider=META");
  for (const expectedPage of [2, 3, 4]) {
    await page.getByRole("button", { name: "Next" }).click();
    await expect.poll(() => requests.filter((entry) => entry.provider === "META").at(-1)?.page).toBe(expectedPage);
  }

  const providerScope = page.getByRole("group", { name: "Advertising provider" });
  await providerScope.getByRole("button", { name: "Google" }).click();

  await expect.poll(() => requests.filter((entry) => entry.provider === "GOOGLE_ADS").at(-1)?.page).toBe(1);
  await expect(page.getByText("Google page one product", { exact: true })).toBeVisible();
  await expect(page.getByText("No Product × Ads rows match this scope.")).toHaveCount(0);
});
