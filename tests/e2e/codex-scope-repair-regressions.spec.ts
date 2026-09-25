import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { unifiedOverviewFixture } from "./helpers/unified-intelligence";

const customWindow = {
  days: 10,
  current: { from: "2026-09-01", to: "2026-09-10" },
  comparison: { from: "2026-08-22", to: "2026-08-31" },
};

const pixelMetrics = {
  sessions: 20,
  pageViews: 30,
  productViews: 15,
  collectionViews: 0,
  searches: 0,
  addToCartEvents: 5,
  removeFromCartEvents: 0,
  cartViews: 4,
  productViewSessions: 12,
  collectionViewSessions: 0,
  searchSessions: 0,
  addToCartSessions: 5,
  cartViewSessions: 4,
  cartViewCheckoutSessions: 3,
  cartViewPurchaseSessions: 2,
  checkoutStartSessions: 3,
  checkoutCompletedSessions: 2,
  linkedPurchaseSessions: 2,
  productViewRate: 0.6,
  addToCartRate: 0.25,
  cartViewRate: 0.2,
  viewToCartRate: 5 / 12,
  cartViewToCheckoutRate: 0.75,
  checkoutStartRate: 0.15,
  linkedPurchaseRate: 0.1,
  cartToPurchaseRate: 0.4,
  cartViewToPurchaseRate: 0.5,
  checkoutToPurchaseRate: 2 / 3,
  averageSessionToPurchaseMs: null,
  exactResolutionSessions: 20,
  partialResolutionSessions: 0,
  unresolvedResolutionSessions: 0,
  conflictResolutionSessions: 0,
};

const pixelQuality = {
  state: "READY",
  limitations: [],
  latestPixelEventAt: "2026-09-10T18:00:00.000Z",
  lastRolledUpAt: "2026-09-10T18:05:00.000Z",
};

const pixelOverview = {
  window: customWindow,
  current: pixelMetrics,
  comparison: pixelMetrics,
  change: {},
  dataQuality: pixelQuality,
  methodology: {
    source: "STRIDE_PIXEL",
    sessionCohort: "FIRST_PARTY_OBSERVED",
    purchaseTruth: "SHOPIFY_LINKED_PURCHASE",
    interpretation: "Observed first-party storefront behavior.",
    cartViewFunnel: "Observed cart-view cohort.",
  },
};

const pixelProducts = {
  window: customWindow,
  dimension: "PRODUCT",
  items: [],
  pagination: { page: 1, limit: 30, total: 0, totalPages: 0 },
  dataQuality: pixelQuality,
  methodology: pixelOverview.methodology,
};

const googleAccount = {
  id: "google_account_1",
  provider: "GOOGLE_ADS",
  providerEntityId: "1234567890",
  name: "Google Main",
  currency: "USD",
};

const googleOverview = {
  ...unifiedOverviewFixture,
  filters: { provider: "GOOGLE_ADS", accountId: googleAccount.id, currency: "USD" },
  accounts: [googleAccount],
  providerEvidence: [{
    ...unifiedOverviewFixture.providerEvidence[0],
    provider: "GOOGLE_ADS",
    currency: "USD",
    accountIds: [googleAccount.id],
  }],
};

const dataQuality = {
  schemaVersion: "2.0",
  filters: { provider: "GOOGLE_ADS", accountId: googleAccount.id, currency: "USD" },
  window: customWindow,
  confidence: "MEDIUM",
  items: [
    {
      code: "PMAX_MAPPING_COVERAGE",
      status: "WARNING",
      surface: "PRODUCT_ADS",
      message: "Performance Max product mapping needs review.",
      provider: "GOOGLE_ADS",
      accountId: googleAccount.id,
    },
    {
      code: "PAID_MEDIA_CURRENCY_MISMATCH",
      status: "WARNING",
      surface: "ADVERTISING",
      message: "Paid-media currency evidence needs review.",
      provider: "GOOGLE_ADS",
      accountId: googleAccount.id,
    },
    {
      code: "PIXEL_STALE",
      status: "WARNING",
      surface: "STOREFRONT",
      message: "Pixel evidence needs review.",
    },
  ],
  evaluationBounds: { maxPerEntityType: 100, truncated: false },
  methodology: {
    missingEvidence: "Missing evidence remains unavailable instead of becoming zero.",
    attribution: "Provider attribution remains source-labelled.",
    confidence: "Confidence is a deterministic evidence rubric.",
  },
};

test("Storefront consumes the exact custom date scope carried by a Decision link", async ({ page }) => {
  const overviewRequests: URL[] = [];
  const productRequests: URL[] = [];
  const storeWithPixel = {
    ...testStore,
    pixelInstallation: { status: "ACTIVE", lastEventAt: "2026-09-10T18:00:00.000Z" },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [storeWithPixel] } },
    "GET /v1/stores/store_test_1/pixel/analytics/overview": (request) => {
      overviewRequests.push(new URL(request.url()));
      return { json: pixelOverview };
    },
    "GET /v1/stores/store_test_1/pixel/analytics/products": (request) => {
      productRequests.push(new URL(request.url()));
      return { json: pixelProducts };
    },
  });

  await page.goto("/app/behavior?from=2026-09-01&to=2026-09-10&days=10");

  await expect.poll(() => overviewRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-01");
  expect(overviewRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-10");
  expect(overviewRequests.at(-1)?.searchParams.get("days")).toBe("10");
  await expect.poll(() => productRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-01");
  expect(productRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-10");
  expect(productRequests.at(-1)?.searchParams.get("days")).toBe("10");
  await expect(page.getByText("Scoped storefront behavior", { exact: true })).toBeVisible();
  await expect(page.getByText(/2026-09-01 → 2026-09-10/)).toBeVisible();
});

test("Data Quality repair links preserve finding provider account currency and date scope", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: googleOverview },
    "GET /v1/stores/store_test_1/analytics/unified/data-quality": { json: dataQuality },
  });

  await page.goto(`/app/settings/data-quality?provider=GOOGLE_ADS&accountId=${googleAccount.id}&currency=USD&from=2026-09-01&to=2026-09-10&days=10`);

  const productAdsHref = await page.getByRole("link", { name: "Product × Ads →", exact: true }).getAttribute("href");
  const productAdsUrl = new URL(productAdsHref!, "http://stride.test");
  expect(productAdsUrl.searchParams.get("provider")).toBe("GOOGLE_ADS");
  expect(productAdsUrl.searchParams.get("accountId")).toBe(googleAccount.id);
  expect(productAdsUrl.searchParams.get("currency")).toBe("USD");
  expect(productAdsUrl.searchParams.get("from")).toBe("2026-09-01");
  expect(productAdsUrl.searchParams.get("to")).toBe("2026-09-10");
  expect(productAdsUrl.searchParams.get("days")).toBe("10");

  const advertisingHref = await page.getByRole("link", { name: "Advertising →", exact: true }).getAttribute("href");
  const advertisingUrl = new URL(advertisingHref!, "http://stride.test");
  expect(advertisingUrl.searchParams.get("provider")).toBe("GOOGLE_ADS");
  expect(advertisingUrl.searchParams.get("accountId")).toBe(googleAccount.id);
  expect(advertisingUrl.searchParams.get("currency")).toBe("USD");
  expect(advertisingUrl.searchParams.get("from")).toBe("2026-09-01");
  expect(advertisingUrl.searchParams.get("to")).toBe("2026-09-10");
  expect(advertisingUrl.searchParams.get("days")).toBe("10");

  const storefrontHref = await page.getByRole("link", { name: "Storefront →", exact: true }).getAttribute("href");
  const storefrontUrl = new URL(storefrontHref!, "http://stride.test");
  expect(storefrontUrl.searchParams.get("from")).toBe("2026-09-01");
  expect(storefrontUrl.searchParams.get("to")).toBe("2026-09-10");
  expect(storefrontUrl.searchParams.get("days")).toBe("10");
  expect(storefrontUrl.searchParams.get("provider")).toBeNull();
  expect(storefrontUrl.searchParams.get("accountId")).toBeNull();
  expect(storefrontUrl.searchParams.get("currency")).toBeNull();
});