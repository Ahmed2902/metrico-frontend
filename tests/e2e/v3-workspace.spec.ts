import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const commerce = { orders: 90, units: 130, netOrderValue: 12_500 };
const meta = { spend: 2_500, impressions: 100_000 };

const dashboard = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-22", to: "2026-09-20" },
      comparison: { from: "2026-07-23", to: "2026-08-21" },
    },
    currency: "USD",
    commerce: {
      current: commerce,
      comparison: { orders: 80, units: 112, netOrderValue: 10_000 },
      change: { orders: 0.125, units: 0.161, netOrderValue: 0.25 },
    },
    profitability: {
      current: { contributionAfterAds: 5_000, costCoverage: 0.95 },
      comparison: { contributionAfterAds: 3_900, costCoverage: 0.9 },
      change: { contributionAfterAds: 0.282 },
      excludedMetaCurrencies: [],
    },
    advertising: [{
      currency: "USD",
      current: meta,
      comparison: { spend: 2_000, impressions: 90_000 },
      change: { spend: 0.25 },
    }],
    blended: {
      current: { mer: 5, metaSpend: 2_500 },
      comparison: { mer: 5, metaSpend: 2_000 },
      change: { mer: 0, metaSpend: 0.25 },
    },
    availability: {
      shopify: {
        connected: true,
        lastStoreSyncedAt: "2026-09-20T09:00:00.000Z",
        orderHistory: { syncReady: true },
      },
      meta: {
        connected: true,
        selectedAdAccounts: 1,
        lastInsightsSyncedAt: "2026-09-20T09:00:00.000Z",
      },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: {
      available: true,
      data: {
        evaluatedAt: "2026-09-20T09:00:00.000Z",
        highPriorityCount: 1,
        recommendations: [{
          ruleId: "campaign_efficiency_deterioration",
          category: "CAMPAIGN_EFFICIENCY",
          severity: "HIGH",
          entityId: "campaign_1",
          title: "Campaign efficiency weakened",
          suggestedAction: "Review the campaign.",
          decisionAction: "REDUCE",
          decisionMessage: "Cap further spend while you investigate.",
        }],
      },
    },
    inventory: {
      available: true,
      data: {
        inventoryMode: "TRUSTED",
        items: [{
          inventoryItemId: "inventory_1",
          product: { id: "product_1", title: "Hero Product" },
          variant: { id: "variant_1", title: "Default", displayName: "Default" },
          available: 12,
          incoming: 0,
          unitsSoldInWindow: 45,
          unitsPerDay: 1.5,
          daysCover: 8,
        }],
      },
    },
    recentOrders: { available: false, data: null },
    performance: {
      available: true,
      data: {
        points: [
          { date: "2026-09-18", commerce: { netOrderValue: 380, orders: 28 }, advertising: { spend: 80 }, blended: { mer: 4.75 } },
          { date: "2026-09-19", commerce: { netOrderValue: 450, orders: 31 }, advertising: { spend: 90 }, blended: { mer: 5 } },
          { date: "2026-09-20", commerce: { netOrderValue: 520, orders: 35 }, advertising: { spend: 105 }, blended: { mer: 4.95 } },
        ],
      },
    },
  },
};

test("V3 Home prioritizes comparisons, charts, decisions and merchant trust", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.locator(".v3-metric-card")).toHaveCount(6);

  const revenueCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Net revenue", { exact: true }),
  });
  await expect(revenueCard).toContainText("$12,500.00");
  await expect(revenueCard).toContainText("↑ 25.0%");

  const spendCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Meta spend", { exact: true }),
  });
  await expect(spendCard).toContainText("↑ 25.0%");
  await expect(spendCard.locator(".v3-delta-bad")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Revenue and paid spend" })).toBeVisible();
  await expect(page.locator(".v3-line-chart")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion funnel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needs attention" })).toBeVisible();
  await expect(page.getByText("Campaign efficiency weakened", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Products closest to stock pressure" })).toBeVisible();
  await expect(page.getByText("Hero Product", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Can Stride trust the inputs?" })).toBeVisible();
});

test("V3 primary navigation exposes Collections and Inventory as first-class merchant jobs", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");
  const sidebar = page.locator(".app-sidebar");
  await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Inventory", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Advertising", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Storefront", exact: true })).toBeVisible();
});

test("V3 mobile shell keeps the stacked sidebar full width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");
  const sidebarBox = await page.locator(".app-sidebar").boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(sidebarBox!.width).toBeGreaterThanOrEqual(380);
});

test("V3 Home never substitutes a foreign Meta currency into store-currency economics", async ({ page }) => {
  const foreignCurrencyDashboard = structuredClone(dashboard);
  foreignCurrencyDashboard.overview.advertising = [{
    currency: "EUR",
    current: { spend: 1_900, impressions: 88_000 },
    comparison: { spend: 1_700, impressions: 82_000 },
    change: { spend: 0.118 },
  }];

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: foreignCurrencyDashboard },
  });

  await page.goto("/app/overview");
  const spendCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Meta spend", { exact: true }) });
  await expect(spendCard).toContainText("No same-currency data");
  await expect(spendCard).toContainText("USD spend is not available");
  await expect(spendCard).not.toContainText("€");
});

test("V3 advertising preserves fractional Meta attributed purchases", async ({ page }) => {
  const current = {
    spend: 562.18,
    impressions: 43_335,
    clicks: 913,
    purchases: 23.42,
    purchaseValue: 1_288.32,
    providerRoas: 2.29,
    cpa: 24,
    ctr: 0.0211,
    cpc: 0.62,
    cpm: 12.97,
    averageDailyFrequency: null,
  };
  const comparison = {
    spend: 434.3,
    impressions: 41_530,
    clicks: 1_539,
    purchases: 73.73,
    purchaseValue: 5_460.48,
    providerRoas: 12.57,
    cpa: 5.89,
    ctr: 0.0371,
    cpc: 0.28,
    cpm: 10.46,
    averageDailyFrequency: null,
  };
  const change = {
    spend: 0.29,
    impressions: 0.04,
    clicks: -0.41,
    purchases: -0.68,
    purchaseValue: -0.76,
    providerRoas: -0.82,
    cpa: 3.07,
    ctr: -0.43,
    cpc: 1.21,
    cpm: 0.24,
    averageDailyFrequency: null,
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": {
      json: {
        window: dashboard.overview.window,
        connection: { connected: true, status: "ACTIVE", configured: true },
        selectedAdAccounts: 1,
        entityCounts: { campaigns: 4, ads: 18 },
        lastInsightsSyncedAt: "2026-09-20T09:00:00.000Z",
        attributionSettings: ["7d_click_1d_view"],
        currencies: [{ currency: "USD", current, comparison, change }],
      },
    },
  });

  await page.goto("/app/ads");
  const funnel = page.locator(".v3-chart-card").filter({ has: page.getByRole("heading", { name: "Delivery → attributed purchase" }) });
  await expect(funnel.getByText("23.42", { exact: true })).toBeVisible();
});
