import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

function dashboardFixture() {
  return {
    overview: {
      window: {
        days: 30,
        current: { from: "2026-08-22", to: "2026-09-20" },
        comparison: { from: "2026-07-23", to: "2026-08-21" },
      },
      currency: "USD",
      methodology: {
        commerce: "SHOPIFY_ORDERS",
        productEconomics: "SHOPIFY_PRODUCTS",
        advertising: "META_PROVIDER",
        blendedMer: "STORE_CURRENCY_ONLY",
        profitLabel: "CONTRIBUTION_AFTER_ADS",
      },
      commerce: {
        current: { orders: 20, units: 24, netOrderValue: 2_000 },
        comparison: { orders: 18, units: 22, netOrderValue: 1_800 },
        change: { orders: 0.111 as number | null, units: 0.091 as number | null, netOrderValue: 0.111 as number | null },
      },
      profitability: {
        current: { contributionAfterAds: 700, costCoverage: 1, adSpend: 300 },
        comparison: { contributionAfterAds: 630, costCoverage: 1, adSpend: 270 },
        change: { contributionAfterAds: 0.111 as number | null, costCoverage: 0 as number | null, adSpend: 0.111 as number | null },
        excludedMetaCurrencies: [],
      },
      advertising: [],
      blended: {
        current: { mer: 6.67, metaSpend: 300 },
        comparison: { mer: 6.67, metaSpend: 270 },
        change: { mer: 0 as number | null, metaSpend: 0.111 as number | null },
      },
      availability: {
        shopify: {
          connected: true,
          lastSyncedAt: "2026-09-20T09:00:00.000Z",
          lastStoreSyncedAt: "2026-09-20T09:00:00.000Z",
          fullOrderHistoryAuthorized: true,
          fullOrderHistory: true,
          orderHistory: {
            authorization: "ALL_ORDERS",
            syncReady: true,
            latestAttemptStatus: "SUCCEEDED",
            recordsRead: 20,
            recordsWritten: 20,
            finishedAt: "2026-09-20T09:00:00.000Z",
            fullCoverageVerified: true,
          },
        },
        meta: {
          connected: false,
          selectedAdAccounts: 0,
          lastInsightsSyncedAt: null,
        },
        inventoryMode: "TRUSTED",
      },
    },
    sections: {
      intelligence: {
        available: true,
        data: { evaluatedAt: "2026-09-20T09:00:00.000Z", highPriorityCount: 0, recommendations: [] },
      },
      inventory: {
        available: true,
        data: { inventoryMode: "TRUSTED", items: [] },
      },
      recentOrders: { available: false, data: null },
      performance: { available: false, data: null },
    },
  };
}

const pixelOverview = {
  window: {
    days: 30,
    current: { fromDate: "2026-08-22", toDate: "2026-09-20", metaFrom: "", metaTo: "", instantFrom: "", instantTo: "" },
    comparison: { fromDate: "2026-07-23", toDate: "2026-08-21", metaFrom: "", metaTo: "", instantFrom: "", instantTo: "" },
  },
  current: {
    sessions: 500,
    linkedPurchaseSessions: 20,
    linkedPurchaseRate: 0.04,
    addToCartRate: 0.18,
    checkoutStartRate: 0.1,
  },
  comparison: {
    sessions: 450,
    linkedPurchaseSessions: 16,
    linkedPurchaseRate: 0.0356,
  },
  change: { linkedPurchaseRate: 0.124 },
  dataQuality: { state: "READY", limitations: [] },
  methodology: { source: "STRIDE_PIXEL", sessionCohort: "CURRENT", purchaseTruth: "SHOPIFY_LINKED", interpretation: "Observed first-party session funnel." },
  understanding: {
    current: {
      cartAbandonmentRate: 0.7,
      checkoutCompletionRate: 0.4,
      checkoutAbandonmentRate: 0.6,
      largestFunnelDropStage: "PRODUCT_TO_CART",
      largestFunnelDropRate: 0.72,
      checkoutStartPurchaseSessions: 20,
    },
    comparison: {
      cartAbandonmentRate: 0.72,
      checkoutCompletionRate: 0.38,
      checkoutAbandonmentRate: 0.62,
      largestFunnelDropStage: "PRODUCT_TO_CART",
      largestFunnelDropRate: 0.74,
      checkoutStartPurchaseSessions: 16,
    },
    changePoints: {
      cartAbandonmentRate: -0.02,
      checkoutCompletionRate: 0.02,
      checkoutAbandonmentRate: -0.02,
      largestFunnelDropRate: -0.02,
    },
    methodology: {
      cartAbandonment: "Observed cart-view sessions without linked purchase.",
      checkoutAbandonment: "Observed checkout starts without linked purchase.",
      largestFunnelDrop: "Largest observed stage drop.",
      interpretation: "Observed behavior does not prove cause.",
    },
  },
};

test("Insights requires Shopify commerce truth before generating merchant conclusions", async ({ page }) => {
  const dashboard = dashboardFixture();
  dashboard.overview.availability.shopify.connected = false;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
  await expect(page.getByText("Connect Shopify before Stride explains the business.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Shopify" })).toBeVisible();
  await expect(page.locator(".v3-insights-hero")).toHaveCount(0);
});

test("a failed Pixel refresh overrides cached storefront evidence", async ({ page }) => {
  const dashboard = dashboardFixture();
  const storeWithPixel = {
    ...testStore,
    pixelInstallation: { status: "ACTIVE", lastEventAt: "2026-09-20T09:00:00.000Z" },
  };
  let pixelCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [storeWithPixel] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/pixel/analytics/overview": () => {
      pixelCalls += 1;
      if (pixelCalls === 1) return { json: pixelOverview };
      return { status: 503, json: { message: "Pixel analytics temporarily unavailable", code: "PIXEL_ANALYTICS_UNAVAILABLE" } };
    },
  });

  await page.goto("/app/insights");
  await page.getByRole("button", { name: "How is my storefront converting?" }).click();
  const chat = page.locator(".v3-chat-stride");
  await expect(chat.getByRole("heading", { name: "The largest observed funnel drop is product view → add to cart" })).toBeVisible();

  await page.getByRole("button", { name: "Refresh brief" }).click();

  await expect(chat.getByRole("heading", { name: "Storefront evidence could not be loaded" })).toBeVisible();
  await expect(chat).toContainText("Pixel analytics temporarily unavailable");
  await expect(chat).not.toContainText("Activate and collect Stride Pixel evidence");
});

test("missing comparison data is never described as stable performance", async ({ page }) => {
  const dashboard = dashboardFixture();
  dashboard.overview.commerce.change.netOrderValue = null;
  dashboard.overview.commerce.change.orders = null;
  dashboard.overview.commerce.change.units = null;
  dashboard.overview.profitability.change.contributionAfterAds = null;
  dashboard.overview.blended.change.mer = null;
  dashboard.overview.blended.change.metaSpend = null;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  await expect(page.getByRole("heading", { name: "Current results are available, but the comparison period is not ready yet" })).toBeVisible();
  await expect(page.getByText(/Net revenue is \$2,000\.00 for the current period/)).toBeVisible();
  await expect(page.getByText("Your current business picture is stable across the evidence Stride can verify", { exact: true })).toHaveCount(0);
});
