import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture, unifiedRecommendationFixture } from "./helpers/unified-intelligence";

const commerce = {
  orders: 10,
  units: 12,
  orderValue: 1000,
  refunds: 0,
  netOrderValue: 1000,
  discounts: 0,
  aov: 100,
  newOrders: 6,
  returningOrders: 4,
  unknownCustomerOrders: 0,
};

const dashboard = {
  overview: {
    window: { days: 30, current: { from: "2026-08-27", to: "2026-09-25" }, comparison: { from: "2026-07-28", to: "2026-08-26" } },
    currency: "USD",
    methodology: {},
    commerce: { current: commerce, comparison: commerce, change: Object.fromEntries(Object.keys(commerce).map((key) => [key, 0])) },
    profitability: { current: {}, comparison: {}, change: {}, excludedMetaCurrencies: [] },
    advertising: [],
    blended: { current: { mer: null, metaSpend: 0 }, comparison: { mer: null, metaSpend: 0 }, change: { mer: null, metaSpend: null } },
    availability: {
      shopify: {
        connected: true,
        lastSyncedAt: "2026-09-25T08:00:00.000Z",
        lastStoreSyncedAt: "2026-09-25T08:00:00.000Z",
        fullOrderHistoryAuthorized: true,
        fullOrderHistory: true,
        orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 10, recordsWritten: 10, finishedAt: "2026-09-25T08:00:00.000Z", fullCoverageVerified: true },
      },
      meta: { connected: false, selectedAdAccounts: 0, lastInsightsSyncedAt: null },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    inventory: { available: true, data: { inventoryMode: "TRUSTED", items: [] } },
    performance: { available: true, data: { points: [] } },
    topProducts: { available: true, data: [] },
    customers: { available: false },
    acquisitionSources: { available: false },
  },
};

const metaAdvertising = {
  window: { days: 30, current: { from: "2026-08-27", to: "2026-09-25" }, comparison: { from: "2026-07-28", to: "2026-08-26" } },
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 1,
  lastInsightsSyncedAt: "2026-09-25T08:00:00.000Z",
  entityCounts: { campaigns: 1, adSets: 1, ads: 1, creatives: 1 },
  attributionSettings: [],
  currencies: [],
};

test("an applied custom analytics period can be reopened and edited", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/ads?provider=META");

  const period = page.getByLabel("Analytics period");
  await period.selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect(page.getByRole("button", { name: "Edit dates" })).toBeVisible();
  await page.getByRole("button", { name: "Edit dates" }).click();
  const reopened = page.getByRole("group", { name: "Custom analytics date range" });
  await expect(reopened.getByLabel("From")).toHaveValue("2026-09-05");
  await expect(reopened.getByLabel("To")).toHaveValue("2026-09-20");
});

test("Home Storefront drilldown preserves the exact selected period", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview/classic");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  const storefront = page.getByRole("link", { name: "Open Pixels →" });
  await expect(storefront).toHaveAttribute("href", /\/app\/behavior\?/);
  await expect(storefront).toHaveAttribute("href", /from=2026-09-05/);
  await expect(storefront).toHaveAttribute("href", /to=2026-09-20/);
  await expect(storefront).toHaveAttribute("href", /days=16/);
});

test("Meta overview attention decisions use the active unified evidence window", async ({ page }) => {
  const decisionRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": { json: metaAdvertising },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: { ...unifiedOverviewFixture, filters: { provider: "META", accountId: null, currency: null } } },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionRequests.push(new URL(request.url()));
      return { json: unifiedDecisionResponse([unifiedRecommendationFixture({ category: "PAID_MEDIA_EFFICIENCY", lifecycleState: "OPEN" })]) };
    },
  });

  await page.goto("/app/ads?provider=META");
  await expect.poll(() => decisionRequests.length).toBeGreaterThan(0);
  expect(decisionRequests.at(-1)?.searchParams.get("provider")).toBe("META");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("30");

  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("16");
  expect(decisionRequests.at(-1)?.searchParams.get("provider")).toBe("META");
  await expect(page.getByText("Paid-media efficiency deteriorated", { exact: true })).toBeVisible();
});
