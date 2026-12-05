import { expect, test } from "@playwright/test";
import { unifiedHome, decisions } from "./helpers/home-fixture";
import { installSignedInApiMock } from "./helpers/mock-api";

test.use({ locale: "en-US", timezoneId: "America/Los_Angeles" });

const overview = {
  window: {
    days: 30,
    current: { from: "2026-08-06", to: "2026-09-04" },
    comparison: { from: "2026-07-07", to: "2026-08-05" },
  },
  currency: "USD",
  methodology: {
    commerce: "SHOPIFY_CURRENT_ORDER_VALUE_BY_ORDER_COHORT",
    productEconomics: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
    advertising: "META_PROVIDER_ATTRIBUTION_GROUPED_BY_CURRENCY",
    blendedMer: "SHOPIFY_CURRENT_ORDER_VALUE_DIVIDED_BY_SAME_CURRENCY_META_SPEND",
    profitLabel: "CONTRIBUTION_AFTER_ADS_NOT_NET_PROFIT",
  },
  commerce: {
    current: { orders: 3, units: 4, orderValue: 300, refunds: 0, netOrderValue: 300, discounts: 0, aov: 100, newOrders: 2, returningOrders: 1, unknownCustomerOrders: 0 },
    comparison: { orders: 2, units: 2, orderValue: 180, refunds: 0, netOrderValue: 180, discounts: 0, aov: 90, newOrders: 1, returningOrders: 1, unknownCustomerOrders: 0 },
    change: { orders: 0.5, units: 1, orderValue: 2 / 3, refunds: 0, netOrderValue: 2 / 3, discounts: 0, aov: 1 / 9, newOrders: 1, returningOrders: 0, unknownCustomerOrders: 0 },
  },
  profitability: {
    current: { netProductRevenue: 300, cogs: 120, costCoverage: 1, contributionBeforeAds: 180, adSpend: 60, contributionAfterAds: 120 },
    comparison: { netProductRevenue: 180, cogs: 90, costCoverage: 1, contributionBeforeAds: 90, adSpend: 45, contributionAfterAds: 45 },
    change: { netProductRevenue: 2 / 3, cogs: 1 / 3, costCoverage: 0, contributionBeforeAds: 1, adSpend: 1 / 3, contributionAfterAds: 5 / 3 },
    excludedMetaCurrencies: [],
  },
  advertising: [
    {
      currency: "USD",
      current: { spend: 60, impressions: 6000, clicks: 300, purchases: 3, purchaseValue: 300, providerRoas: 5, cpa: 20, ctr: 0.05, cpc: 0.2, cpm: 10, averageDailyFrequency: 1.5 },
      comparison: { spend: 45, impressions: 4500, clicks: 225, purchases: 2, purchaseValue: 180, providerRoas: 4, cpa: 22.5, ctr: 0.05, cpc: 0.2, cpm: 10, averageDailyFrequency: 1.4 },
      change: {},
    },
  ],
  blended: {
    current: { mer: 5, metaSpend: 60 },
    comparison: { mer: 4, metaSpend: 45 },
    change: { mer: 0.25, metaSpend: 1 / 3 },
  },
  availability: {
    shopify: {
      connected: true,
      lastSyncedAt: "2026-09-04T12:00:00.000Z",
      lastStoreSyncedAt: "2026-09-04T12:00:00.000Z",
      fullOrderHistoryAuthorized: true,
      fullOrderHistory: true,
      orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 10, recordsWritten: 10, finishedAt: "2026-09-04T12:00:00.000Z", fullCoverageVerified: false },
    },
    meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-04T12:00:00.000Z" },
    inventoryMode: "TRUSTED",
  },
};

const performance = {
  window: overview.window,
  methodology: {
    commerceDate: "SHOPIFY_ORDER_DATE_IN_MERCHANT_TIMEZONE",
    advertisingDate: "META_PROVIDER_REPORT_DATE",
    currency: "PERFORMANCE_ADVERTISING_FILTERED_TO_STORE_CURRENCY",
    mer: "SHOPIFY_CURRENT_ORDER_VALUE_DIVIDED_BY_SAME_CURRENCY_META_SPEND",
  },
  granularity: "DAY",
  currency: "USD",
  advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
  excludedMetaCurrencies: [],
  alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
  summary: {
    commerce: overview.commerce.current,
    advertising: overview.advertising[0].current,
    blended: { mer: 5 },
  },
  points: [
    {
      date: "2026-09-02",
      commerce: { ...overview.commerce.current, orders: 1, units: 1, orderValue: 100, netOrderValue: 100 },
      advertising: { ...overview.advertising[0].current, spend: 20 },
      blended: { mer: 5 },
    },
    {
      date: "2026-09-03",
      commerce: { ...overview.commerce.current, orders: 0, units: 0, orderValue: 0, netOrderValue: 0 },
      advertising: { ...overview.advertising[0].current, spend: 10 },
      blended: { mer: 0 },
    },
    {
      date: "2026-09-04",
      commerce: { ...overview.commerce.current, orders: 2, units: 3, orderValue: 200, netOrderValue: 200 },
      advertising: { ...overview.advertising[0].current, spend: 30 },
      blended: { mer: 200 / 30 },
    },
  ],
};

function dashboard(
  performanceSection: { available: boolean; data: unknown },
  overviewData: unknown = overview,
) {
  return {
    overview: overviewData,
    sections: {
      intelligence: {
        available: true,
        data: { evaluatedAt: "2026-09-04T12:00:00.000Z", recommendations: [], highPriorityCount: 0 },
      },
      inventory: { available: true, data: { inventoryMode: "TRUSTED", items: [] } },
      recentOrders: { available: true, data: [] },
      performance: performanceSection,
    },
  };
}

async function installOverviewMock(
  page: Parameters<typeof installSignedInApiMock>[0],
  performanceJson: unknown = performance,
  overviewJson: unknown = overview,
) {
  const paid = unifiedHome(true);
  if ((overviewJson as typeof overview).profitability.current.cogs === null) { paid.blendedEconomics.current.evidenceAvailable = false; paid.blendedEconomics.current.contributionAfterAdvertising = null; }
  paid.blendedEconomics.current = { ...paid.blendedEconomics.current, compatiblePaidSpend: 60, mer: 5, contributionAfterAdvertising: (overviewJson as typeof overview).profitability.current.cogs === null ? null : 120 };
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: paid },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: paid },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      json: dashboard({ available: true, data: performanceJson }, overviewJson),
    },
  });
}

test("overview renders dashboard-owned daily performance without another business request", async ({ page }) => {
  const businessRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/v1/stores/store_test_1/")) {
      businessRequests.push(`${request.method()} ${url.pathname}`);
    }
  });
  await installOverviewMock(page);

  await page.goto("/app/overview/classic");

  await expect(page.getByRole("heading", { name: "Know what changed before you decide what to do." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revenue and commerce trend" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Revenue daily trend" })).toBeVisible();
  await expect(page.getByText("$300.00").first()).toBeVisible();
  await expect(page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) })).toContainText("$60.00");
  await expect(page.getByText("5.00×").first()).toBeVisible();
  await expect(page.getByText("Sep 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Sep 4", { exact: true })).toBeVisible();
  expect(businessRequests.filter((key) => !key.endsWith("/billing")).sort()).toEqual([
    "GET /v1/stores/store_test_1/analytics/dashboard",
    "GET /v1/stores/store_test_1/analytics/unified/home",
    "GET /v1/stores/store_test_1/analytics/unified/decisions",
    "GET /v1/stores/store_test_1/analytics/advertising/unified",
  ].sort());
  expect(businessRequests.some((key) => key.includes("/performance"))).toBe(false);
});

test("performance points expose keyboard-accessible daily operating context", async ({ page }) => {
  await installOverviewMock(page);
  await page.goto("/app/overview/classic");

  const chart = page.getByRole("group", { name: /Revenue chart/ });
  await chart.focus(); await page.keyboard.press("Home");
  await expect(chart.locator('[aria-live="polite"]')).toContainText("Wed, Sep 2");
  await expect(chart.locator('[aria-live="polite"]')).toContainText("$100.00 revenue");
  await page.keyboard.press("ArrowRight");
  await expect(chart.locator('[aria-live="polite"]')).toContainText("Thu, Sep 3");
});

test("negative net order value stays inside the chart instead of rendering below the SVG", async ({ page }) => {
  const negativePerformance = {
    ...performance,
    summary: {
      ...performance.summary,
      commerce: { ...performance.summary.commerce, netOrderValue: 250, orderValue: 250 },
      blended: { mer: 250 / 60 },
    },
    points: performance.points.map((point) =>
      point.date === "2026-09-03"
        ? {
            ...point,
            commerce: { ...point.commerce, netOrderValue: -50, orderValue: -50 },
            blended: { mer: -5 },
          }
        : point,
    ),
  };
  await installOverviewMock(page, negativePerformance);

  await page.goto("/app/overview/classic");

  await page.getByRole("group", { name: /Revenue chart/ }).focus();
  await page.keyboard.press("Home"); await page.keyboard.press("ArrowRight");
  const point = page.locator('circle[data-performance-date="2026-09-03"]');
  await expect(point).toBeVisible();
  const cy = Number(await point.getAttribute("cy"));
  expect(cy).toBeGreaterThanOrEqual(18);
  expect(cy).toBeLessThanOrEqual(266);
});

test("profitability bridge withholds contribution when product costs are incomplete", async ({ page }) => {
  const incompleteOverview = {
    ...overview,
    profitability: {
      ...overview.profitability,
      current: {
        ...overview.profitability.current,
        cogs: null,
        costCoverage: 0.42,
        contributionBeforeAds: null,
        contributionAfterAds: null,
      },
    },
  };
  await installOverviewMock(page, performance, incompleteOverview);

  await page.goto("/app/overview/classic");

  await expect(page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) })).toContainText("Unavailable");
  await expect(page.getByText(/Requires compatible paid and cost evidence/).first()).toBeVisible();
});

test("a performance-series failure is isolated inside the dashboard response", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      json: dashboard({ available: false, data: null }),
    },
  });

  await page.goto("/app/overview/classic");

  await expect(page.getByText("Performance trend is temporarily unavailable.")).toBeVisible();
  await expect(page.getByText("Shopify net revenue", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What deserves attention" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
});
