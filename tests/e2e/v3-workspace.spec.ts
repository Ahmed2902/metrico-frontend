import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const commerce = {
  orders: 90,
  units: 130,
  orderValue: 13_000,
  refunds: 500,
  netOrderValue: 12_500,
  discounts: 300,
  aov: 138.89,
  newOrders: 60,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const comparisonCommerce = {
  orders: 80,
  units: 112,
  orderValue: 10_400,
  refunds: 400,
  netOrderValue: 10_000,
  discounts: 240,
  aov: 125,
  newOrders: 50,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const commerceChange = {
  orders: 0.125,
  units: 0.161,
  orderValue: 0.25,
  refunds: 0.25,
  netOrderValue: 0.25,
  discounts: 0.25,
  aov: 0.111,
  newOrders: 0.2,
  returningOrders: 0,
  unknownCustomerOrders: 0,
};
const meta = { spend: 2_500, impressions: 100_000 };

const customerSegment = (current: typeof commerce, comparison: typeof commerce, change: typeof commerceChange) => ({
  current,
  comparison,
  change,
});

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
      comparison: comparisonCommerce,
      change: commerceChange,
    },
    profitability: {
      current: { contributionAfterAds: 5_000, costCoverage: 0.95 },
      comparison: { contributionAfterAds: 3_900, costCoverage: 0.9 },
      change: { contributionAfterAds: 0.282 },
      sameCurrencyAdSpendAvailable: true,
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
      sameCurrencySpendAvailable: true,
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
          { date: "2026-09-18", commerce: { netOrderValue: 380, refunds: 12, orders: 28, units: 39 }, advertising: { spend: 80 }, blended: { mer: 4.75 } },
          { date: "2026-09-19", commerce: { netOrderValue: 450, refunds: 8, orders: 31, units: 45 }, advertising: { spend: 90 }, blended: { mer: 5 } },
          { date: "2026-09-20", commerce: { netOrderValue: 520, refunds: 10, orders: 35, units: 51 }, advertising: { spend: 105 }, blended: { mer: 4.95 } },
        ],
      },
    },
    topProducts: {
      available: true,
      data: [
        { product: { id: "product_1", title: "Hero Product" }, orderCount: 40, netUnits: 52, netRevenue: 6_800 },
        { product: { id: "product_2", title: "Runner-up Product" }, orderCount: 22, netUnits: 28, netRevenue: 3_400 },
      ],
    },
    customers: {
      available: true,
      data: {
        window: {
          days: 30,
          current: { from: "2026-08-22", to: "2026-09-20" },
          comparison: { from: "2026-07-23", to: "2026-08-21" },
        },
        currency: "USD",
        methodology: "SHOPIFY_CUSTOMER_ORDER_CLASSIFICATION",
        coverage: { current: 85 / 90, comparison: 75 / 80 },
        total: customerSegment(commerce, comparisonCommerce, commerceChange),
        segments: {
          new: customerSegment(
            { ...commerce, orders: 60, units: 84, netOrderValue: 8_100, aov: 135 },
            { ...comparisonCommerce, orders: 50, units: 70, netOrderValue: 6_400, aov: 128 },
            { ...commerceChange, orders: 0.2, units: 0.2, netOrderValue: 0.266, aov: 0.055 },
          ),
          returning: customerSegment(
            { ...commerce, orders: 25, units: 40, netOrderValue: 3_900, aov: 156 },
            { ...comparisonCommerce, orders: 25, units: 37, netOrderValue: 3_200, aov: 128 },
            { ...commerceChange, orders: 0, units: 0.081, netOrderValue: 0.219, aov: 0.219 },
          ),
          unknown: customerSegment(
            { ...commerce, orders: 5, units: 6, netOrderValue: 500, aov: 100 },
            { ...comparisonCommerce, orders: 5, units: 5, netOrderValue: 400, aov: 80 },
            { ...commerceChange, orders: 0, units: 0.2, netOrderValue: 0.25, aov: 0.25 },
          ),
        },
      },
    },
    acquisitionSources: {
      available: true,
      data: {
        methodology: "FIRST_TOUCH_PAID_PLATFORM",
        items: [
          { platform: "FACEBOOK", currentSessions: 2_600, comparisonSessions: 2_200, change: 0.1818 },
          { platform: "GOOGLE", currentSessions: 2_100, comparisonSessions: 1_900, change: 0.1053 },
          { platform: "INSTAGRAM", currentSessions: 1_600, comparisonSessions: 1_500, change: 0.0667 },
          { platform: "META", currentSessions: 300, comparisonSessions: 250, change: 0.2 },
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
  await expect(page.locator(".v3-metric-card")).toHaveCount(8);

  const revenueCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Net revenue", { exact: true }),
  });
  await expect(revenueCard).toContainText("$12,500.00");
  await expect(revenueCard).toContainText("↑ 25.0%");

  const unitsCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Units sold", { exact: true }) });
  await expect(unitsCard).toContainText("130");
  const aovCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Avg. order value", { exact: true }) });
  await expect(aovCard).toContainText("$138.89");

  const spendCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Meta spend", { exact: true }),
  });
  await expect(spendCard).toContainText("↑ 25.0%");
  await expect(spendCard.locator(".v3-delta-bad")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Revenue, refunds & paid spend" })).toBeVisible();
  await expect(page.locator(".v3-line-chart")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion funnel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needs attention" })).toBeVisible();
  await expect(page.getByText("Campaign efficiency weakened", { exact: true })).toBeVisible();
  const sourceCard = page.locator(".v3-chart-card").filter({ has: page.getByRole("heading", { name: "Paid sessions by platform" }) });
  await expect(sourceCard).toBeVisible();
  await expect(sourceCard.getByText("Facebook", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("2,600", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("Instagram", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("1,600", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("Meta (surface unknown)", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "New vs returning order mix" })).toBeVisible();
  await expect(page.getByText("$8,100.00", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top products by net revenue" })).toBeVisible();
  await expect(page.getByText("Runner-up Product", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Products closest to stock pressure" })).toBeVisible();
  await expect(page.getByText("Hero Product", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Can Stride trust the inputs?" })).toBeVisible();
});

test("Home date picker requests presets and explicit custom ranges", async ({ page }) => {
  const requests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": (request) => {
      requests.push(new URL(request.url()));
      return { json: dashboard };
    },
  });

  await page.goto("/app/overview");
  await expect.poll(() => requests.length).toBeGreaterThan(0);

  const period = page.getByLabel("Analytics period");
  await period.selectOption("LAST_14");
  await expect.poll(() => requests.at(-1)?.searchParams.get("days")).toBe("14");

  await period.selectOption("CUSTOM");
  await page.getByLabel("Custom analytics date range").getByLabel("From").fill("2026-08-01");
  await page.getByLabel("Custom analytics date range").getByLabel("To").fill("2026-08-14");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => requests.at(-1)?.searchParams.get("from")).toBe("2026-08-01");
  expect(requests.at(-1)?.searchParams.get("to")).toBe("2026-08-14");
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
  foreignCurrencyDashboard.overview.profitability.current.contributionAfterAds = null as never;
  foreignCurrencyDashboard.overview.profitability.comparison.contributionAfterAds = null as never;
  foreignCurrencyDashboard.overview.profitability.change.contributionAfterAds = null as never;
  foreignCurrencyDashboard.overview.profitability.sameCurrencyAdSpendAvailable = false;
  foreignCurrencyDashboard.overview.blended.current.mer = null as never;
  foreignCurrencyDashboard.overview.blended.comparison.mer = null as never;
  foreignCurrencyDashboard.overview.blended.change.mer = null as never;
  foreignCurrencyDashboard.overview.blended.sameCurrencySpendAvailable = false;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: foreignCurrencyDashboard },
  });

  await page.goto("/app/overview");
  const spendCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Meta spend", { exact: true }) });
  await expect(spendCard).toContainText("Unavailable");
  await expect(spendCard).toContainText("USD Meta spend evidence is unavailable");
  await expect(spendCard).not.toContainText("€");
  const contributionCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) });
  await expect(contributionCard).toContainText("Unavailable");
  await expect(contributionCard).toContainText("ad-adjusted contribution is not calculated");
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
