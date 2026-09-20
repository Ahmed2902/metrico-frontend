import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const currentMeta = {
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

const comparisonMeta = {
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

const dashboard = {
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
      current: { orders: 90, units: 130, netOrderValue: 12_500 },
      comparison: { orders: 80, units: 112, netOrderValue: 10_000 },
      change: { orders: 0.125, units: 0.161, netOrderValue: 0.25 },
    },
    profitability: {
      current: { contributionAfterAds: 3_200, costCoverage: 0.95, adSpend: 562.18 },
      comparison: { contributionAfterAds: 4_000, costCoverage: 0.94, adSpend: 434.3 },
      change: { contributionAfterAds: -0.2, costCoverage: 0.01, adSpend: 0.29 },
      excludedMetaCurrencies: [],
    },
    advertising: [{
      currency: "USD",
      current: currentMeta,
      comparison: comparisonMeta,
      change: {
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
      },
    }],
    blended: {
      current: { mer: 4.4, metaSpend: 562.18 },
      comparison: { mer: 5.2, metaSpend: 434.3 },
      change: { mer: -0.154, metaSpend: 0.29 },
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
          recordsRead: 1000,
          recordsWritten: 1000,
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
          category: "CAMPAIGN_EFFICIENCY",
          severity: "HIGH",
          entityId: "campaign_1",
          title: "Campaign efficiency weakened while spend increased",
          suggestedAction: "Reduce or cap further spend while you investigate.",
          decisionAction: "REDUCE",
          decisionMessage: "Reduce or cap further spend while you investigate the efficiency deterioration.",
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
          available: 6,
          incoming: 0,
          unitsSoldInWindow: 30,
          unitsPerDay: 1,
          daysCover: 6,
        }],
      },
    },
    recentOrders: { available: false, data: null },
    performance: { available: false, data: null },
  },
};

test("Insights explains verified business movement in merchant language", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");

  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revenue is growing, but the economics underneath it weakened" })).toBeVisible();
  await expect(page.getByText(/Net revenue increased 25\.0% to \$12,500\.00/)).toBeVisible();
  await expect(page.getByText(/Revenue grew, but contribution after ads fell 20\.0%/)).toBeVisible();
  await expect(page.getByText("Campaign efficiency weakened while spend increased", { exact: true })).toBeVisible();
  await expect(page.getByText(/Hero Product.*6\.0d/)).toBeVisible();
  await expect(page.getByText("Facts calculated by Stride", { exact: true })).toBeVisible();
  await expect(page.getByText("No LLM required for V1", { exact: true })).toBeVisible();
});

test("Ask Stride translates raw Meta deltas into a direct explanation", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  await page.getByRole("button", { name: "How are my ads performing?" }).click();

  const chat = page.locator(".v3-chat-stride");
  await expect(chat.getByRole("heading", { name: "Paid efficiency weakened while spend increased" })).toBeVisible();
  await expect(chat).toContainText("Meta spend increased 29.0%");
  await expect(chat).toContainText("provider ROAS fell 82.0%");
  await expect(chat).toContainText("CPA is $24.00");
  await expect(chat).toContainText("Meta provider attribution");
  await expect(chat).toContainText("does not prove the underlying cause");
});

test("Ask Stride answers typed priority questions from deterministic decisions", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/insights");
  const input = page.getByLabel("Ask a question about this store");
  await input.fill("What should I focus on first?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();

  const chat = page.locator(".v3-chat-stride");
  await expect(chat.getByRole("heading", { name: "Start with: Campaign efficiency weakened while spend increased" })).toBeVisible();
  await expect(chat).toContainText("highest-ranked deterministic recommendation");
  await expect(chat.getByRole("link", { name: "Review decision →" })).toBeVisible();
});

test("Insights appears as a first-class workspace destination", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");
  const sidebar = page.locator(".app-sidebar");
  const insights = sidebar.getByRole("link", { name: /Insights/ });
  await expect(insights).toBeVisible();
  await insights.click();
  await expect(page).toHaveURL(/\/app\/insights$/);
  await expect(page.getByRole("heading", { name: "Insights" })).toBeVisible();
});
