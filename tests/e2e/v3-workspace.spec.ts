import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const commerce = {
  orders: 90,
  units: 130,
  orderValue: 13_500,
  refunds: 1_000,
  netOrderValue: 12_500,
  discounts: 500,
  aov: 138.89,
  newOrders: 60,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};

const previousCommerce = {
  ...commerce,
  orders: 80,
  units: 112,
  orderValue: 11_800,
  netOrderValue: 10_000,
};

const meta = {
  spend: 2_500,
  impressions: 100_000,
  clicks: 2_500,
  purchases: 50,
  purchaseValue: 7_500,
  providerRoas: 3,
  cpa: 50,
  ctr: 0.025,
  cpc: 1,
  cpm: 25,
  averageDailyFrequency: 1.8,
};

const dashboard = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-22", to: "2026-09-20" },
      comparison: { from: "2026-07-23", to: "2026-08-21" },
    },
    currency: "USD",
    methodology: {
      commerce: "SHOPIFY_CURRENT_ORDER_VALUE_BY_ORDER_COHORT",
      productEconomics: "SHOPIFY_PRODUCT_ORDER_COHORT_NET_OF_LINKED_REFUNDS",
      advertising: "META_PROVIDER_ATTRIBUTION_GROUPED_BY_CURRENCY",
      blendedMer: "SHOPIFY_ORDER_VALUE_DIVIDED_BY_META_SPEND",
      profitLabel: "CONTRIBUTION_AFTER_ADS_NOT_NET_PROFIT",
    },
    commerce: {
      current: commerce,
      comparison: previousCommerce,
      change: {
        orders: 0.125,
        units: 0.161,
        orderValue: 0.144,
        refunds: 0,
        netOrderValue: 0.25,
        discounts: 0,
        aov: 0.111,
        newOrders: 0.2,
        returningOrders: 0,
        unknownCustomerOrders: 0,
      },
    },
    profitability: {
      current: {
        netProductRevenue: 11_500,
        cogs: 4_000,
        costCoverage: 0.95,
        contributionBeforeAds: 7_500,
        adSpend: 2_500,
        contributionAfterAds: 5_000,
      },
      comparison: {
        netProductRevenue: 9_500,
        cogs: 3_600,
        costCoverage: 0.9,
        contributionBeforeAds: 5_900,
        adSpend: 2_000,
        contributionAfterAds: 3_900,
      },
      change: {
        netProductRevenue: 0.211,
        cogs: 0.111,
        costCoverage: 0.056,
        contributionBeforeAds: 0.271,
        adSpend: 0.25,
        contributionAfterAds: 0.282,
      },
      excludedMetaCurrencies: [],
    },
    advertising: [{
      currency: "USD",
      current: meta,
      comparison: { ...meta, spend: 2_000, providerRoas: 3.4, cpa: 44 },
      change: {
        spend: 0.25,
        impressions: 0.1,
        clicks: 0.05,
        purchases: 0.02,
        purchaseValue: 0.03,
        providerRoas: -0.118,
        cpa: 0.136,
        ctr: -0.045,
        cpc: 0.19,
        cpm: 0.14,
        averageDailyFrequency: 0.08,
      },
    }],
    blended: {
      current: { mer: 5, metaSpend: 2_500 },
      comparison: { mer: 5, metaSpend: 2_000 },
      change: { mer: 0, metaSpend: 0.25 },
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
          recordsRead: 100,
          recordsWritten: 100,
          finishedAt: "2026-09-20T09:00:00.000Z",
          fullCoverageVerified: true,
        },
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
          ruleVersion: "2",
          category: "CAMPAIGN_EFFICIENCY",
          severity: "HIGH",
          entityType: "CAMPAIGN",
          entityId: "campaign_1",
          externalEntityId: "meta_campaign_1",
          entityName: "Efficiency alert",
          title: "Campaign efficiency weakened",
          summary: "Spend increased while efficiency weakened.",
          suggestedAction: "Review the campaign.",
          impactScore: 0.8,
          confidenceScore: 0.9,
          urgencyScore: 0.7,
          evidenceQuality: "HIGH",
          attributionPrecision: "META_PROVIDER",
          limitations: [],
          observationStart: "2026-09-14T00:00:00.000Z",
          observationEnd: "2026-09-20T00:00:00.000Z",
          comparisonStart: "2026-09-07T00:00:00.000Z",
          comparisonEnd: "2026-09-13T00:00:00.000Z",
          evidence: {},
          priority: 0.5,
          decisionAction: "REDUCE",
          decisionConfidence: "HIGH",
          decisionBasis: "DETERMINISTIC_RULE",
          decisionMessage: "Cap further spend while you investigate.",
          occurrenceKey: "campaign-efficiency:1",
          lifecycleState: "OPEN",
          lifecycleUpdatedAt: null,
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
        window: {
          days: 30,
          current: { from: "2026-08-22", to: "2026-09-20" },
          comparison: { from: "2026-07-23", to: "2026-08-21" },
        },
        methodology: {
          commerceDate: "SHOPIFY_MERCHANT_LOCAL_DATE",
          advertisingDate: "META_PROVIDER_REPORT_DATE",
          currency: "STORE_CURRENCY_ONLY",
          mer: "SHOPIFY_ORDER_VALUE_DIVIDED_BY_META_SPEND",
        },
        granularity: "DAY",
        currency: "USD",
        advertisingCurrencyScope: "STORE_CURRENCY_ONLY",
        excludedMetaCurrencies: [],
        alignment: "SHOPIFY_MERCHANT_LOCAL_DATE_WITH_META_PROVIDER_REPORT_DATE",
        summary: { commerce, advertising: meta, blended: { mer: 5 } },
        points: [
          { date: "2026-09-18", commerce: { ...commerce, netOrderValue: 380 }, advertising: { ...meta, spend: 80 }, blended: { mer: 4.75 } },
          { date: "2026-09-19", commerce: { ...commerce, netOrderValue: 450 }, advertising: { ...meta, spend: 90 }, blended: { mer: 5 } },
          { date: "2026-09-20", commerce: { ...commerce, netOrderValue: 520 }, advertising: { ...meta, spend: 105 }, blended: { mer: 4.95 } },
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

  const revenueCard = page.locator(".v3-metric-card").filter({ hasText: "Net revenue" });
  await expect(revenueCard).toContainText("$12,500.00");
  await expect(revenueCard).toContainText("↑ 25.0%");

  const spendCard = page.locator(".v3-metric-card").filter({ hasText: "Meta spend" });
  await expect(spendCard).toContainText("↑ 25.0%");
  await expect(spendCard.locator(".v3-delta-bad")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Revenue and paid spend" })).toBeVisible();
  await expect(page.locator(".v3-line-chart")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion funnel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needs attention" })).toBeVisible();
  await expect(page.getByText("Campaign efficiency weakened", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Products closest to stock pressure" })).toBeVisible();
  await expect(page.getByText("Hero Product", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Data health" })).toBeVisible();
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
