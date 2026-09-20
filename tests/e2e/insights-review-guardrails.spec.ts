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
        comparison: { orders: 20, units: 24, netOrderValue: 2_000 },
        change: { orders: 0 as number | null, units: 0 as number | null, netOrderValue: 0 as number | null },
      },
      profitability: {
        current: { contributionAfterAds: 700, costCoverage: 1, adSpend: 300 },
        comparison: { contributionAfterAds: 700, costCoverage: 1, adSpend: 300 },
        change: { contributionAfterAds: 0 as number | null, costCoverage: 0 as number | null, adSpend: 0 as number | null },
        excludedMetaCurrencies: [],
      },
      advertising: [],
      blended: {
        current: { mer: 6.67, metaSpend: 300 },
        comparison: { mer: 6.67, metaSpend: 300 },
        change: { mer: 0 as number | null, metaSpend: 0 as number | null },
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
        available: true as const,
        data: { evaluatedAt: "2026-09-20T09:00:00.000Z", highPriorityCount: 0, recommendations: [] },
      },
      inventory: {
        available: true as const,
        data: { inventoryMode: "TRUSTED", items: [] },
      },
      recentOrders: { available: false as const, data: null },
      performance: { available: false as const, data: null },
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

test("failed Pixel refresh removes cached storefront conclusions and actions from the brief", async ({ page }) => {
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
  await expect(page.getByText("Largest funnel drop: product view → add to cart", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect funnel →" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Refresh brief" }).click();

  const pixelSource = page.locator(".v3-insights-source").filter({ hasText: "Stride Pixel" });
  await expect(pixelSource).toContainText(/temporarily unavailable/i);
  await expect(page.getByText("Largest funnel drop: product view → add to cart", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Inspect funnel →" })).toHaveCount(0);
  await expect(page.getByText(/Observed storefront conversion improved/)).toHaveCount(0);
});

test("decision-engine outage is surfaced instead of an all-clear", async ({ page }) => {
  const dashboard = dashboardFixture();
  Object.assign(dashboard.sections, { intelligence: { available: false as const, data: null } });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  await expect(page.getByText("Decision intelligence is temporarily unavailable", { exact: true })).toBeVisible();
  await expect(page.getByText("No urgent deterministic issue is currently surfaced", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Restore decision intelligence before treating the store as all-clear", { exact: true })).toBeVisible();
});

test("negative contribution economics cannot fall through to a stable hero", async ({ page }) => {
  const dashboard = dashboardFixture();
  dashboard.overview.profitability.current.contributionAfterAds = 560;
  dashboard.overview.profitability.change.contributionAfterAds = -0.2;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  await expect(page.getByRole("heading", { name: "Contribution after ads fell 20.0% versus the previous period" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your current business picture is stable across the evidence Stride can verify" })).toHaveCount(0);
});

test("Ask Stride explicitly rejects unsupported questions instead of returning a generic brief", async ({ page }) => {
  const dashboard = dashboardFixture();

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  const askPanel = page.getByRole("complementary", { name: "Ask Stride" });
  await askPanel.getByLabel("Ask a question about this store").fill("How many returning customers did I have?");
  await askPanel.getByRole("button", { name: "Ask", exact: true }).click();

  await expect(askPanel.getByRole("heading", { name: "I can’t answer that from Stride’s current verified evidence" })).toBeVisible();
  await expect(askPanel).toContainText("I won’t substitute a generic business brief");
  await expect(askPanel.getByText("Based on", { exact: true })).toHaveCount(0);
});

test("Ask Stride has a deterministic data-quality and trust answer", async ({ page }) => {
  const dashboard = dashboardFixture();
  dashboard.overview.availability.inventoryMode = "UNRELIABLE";

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  const askPanel = page.getByRole("complementary", { name: "Ask Stride" });
  await askPanel.getByRole("button", { name: "Can I trust my data?" }).click();

  await expect(askPanel.getByRole("heading", { name: "Data quality and trust" })).toBeVisible();
  await expect(askPanel).toContainText("Shopify commerce truth is ready");
  await expect(askPanel).toContainText("Inventory: mode is unreliable; inventory remains diagnostic and cannot drive restock actions");
  await expect(askPanel.getByRole("link", { name: "Open data health →" })).toBeVisible();
});
