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
