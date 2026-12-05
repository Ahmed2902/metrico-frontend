import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const storePrefix = "/v1/stores/store_test_1/";

const commerceCurrent = {
  orders: 2,
  units: 3,
  orderValue: 120,
  refunds: 0,
  netOrderValue: 120,
  discounts: 0,
  aov: 60,
  newOrders: 1,
  returningOrders: 1,
  unknownCustomerOrders: 0,
};

const commerceComparison = { ...commerceCurrent, orders: 1, units: 2, orderValue: 100, netOrderValue: 100, aov: 100, returningOrders: 0 };
const analyticsWindow = { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } };

const dashboardFixture = {
  overview: {
    window: analyticsWindow,
    currency: "USD",
    methodology: {},
    commerce: { current: commerceCurrent, comparison: commerceComparison, change: Object.fromEntries(Object.keys(commerceCurrent).map((key) => [key, 0])) },
    profitability: { current: { netProductRevenue: 120, cogs: 60, costCoverage: 1, contributionBeforeAds: 60, adSpend: 20, contributionAfterAds: 40 }, comparison: { netProductRevenue: 100, cogs: 50, costCoverage: 1, contributionBeforeAds: 50, adSpend: 20, contributionAfterAds: 30 }, change: { netProductRevenue: 0.2, cogs: 0.2, costCoverage: 0, contributionBeforeAds: 0.2, adSpend: 0, contributionAfterAds: 1 / 3 }, excludedMetaCurrencies: [] },
    advertising: [],
    blended: { current: { mer: null, metaSpend: 0 }, comparison: { mer: null, metaSpend: 0 }, change: { mer: null, metaSpend: null } },
    availability: { shopify: { connected: true, lastSyncedAt: "2026-09-23T07:00:00.000Z", lastStoreSyncedAt: "2026-09-23T07:00:00.000Z", fullOrderHistoryAuthorized: true, fullOrderHistory: true, orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 100, recordsWritten: 100, finishedAt: "2026-09-23T07:00:00.000Z", fullCoverageVerified: true } }, meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-23T07:00:00.000Z" }, inventoryMode: "DISABLED" },
  },
  sections: {
    intelligence: { available: true, data: { evaluatedAt: "2026-09-23T07:00:00.000Z", recommendations: [], highPriorityCount: 0 } },
    inventory: { available: true, data: { inventoryMode: "DISABLED", items: [] } },
    recentOrders: { available: true, data: [] },
    performance: { available: true, data: { points: [] } },
  },
};

const unifiedOverview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: analyticsWindow,
  accounts: [],
  counts: { accounts: 0, campaigns: 0, groups: 0, ads: 0, creatives: 0 },
  providerEvidence: [],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 120 }, comparison: { netOrderValue: 100 }, change: { netOrderValue: 0.2 } },
  blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 60, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] }, comparison: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 50, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] }, change: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 0.2, contributionAfterAdvertising: null }, limitations: ["No selected paid-media evidence."] },
  dataQuality: { confidence: "LOW", items: [{ code: "PROVIDER_NOT_SELECTED", status: "BLOCKED", surface: "PAID_MEDIA", message: "No provider account is selected." }] },
  capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider conversion value is not Shopify revenue." } },
  methodology: { missingEvidence: "Missing is not zero." },
};

const unifiedDecisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-23T07:00:00.000Z",
  truthModel: unifiedOverview.truthModel,
  filters: { provider: "ALL", accountId: null, currency: null },
  window: analyticsWindow,
  recommendations: [],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "limited", MEDIUM: "usable", HIGH: "sufficient" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "LOW", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

function requestCount(requests: string[], expected: string) {
  return requests.filter((request) => request === expected).length;
}

test("Advertising load and Refresh each issue one unified overview read", async ({ page }) => {
  let advertisingCalls = 0;
  let authRefreshCalls = 0;
  const businessRequests: string[] = [];
  const freshFlags: Array<string | null> = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith(storePrefix)) return;
    businessRequests.push(`${request.method()} ${url.pathname}`);
  });
  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => { authRefreshCalls += 1; return { json: testSession }; },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisions },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      advertisingCalls += 1;
      freshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: unifiedOverview };
    },
  });

  await page.goto("/app/ads?provider=ALL");
  await expect(page.getByRole("heading", { name: "Marketing overview" })).toBeVisible();
  await expect(page.getByText("No provider data exists for this scope and range.")).toBeVisible();
  expect(authRefreshCalls).toBe(0);
  expect(advertisingCalls).toBe(1);
  expect(freshFlags).toEqual([null]);
  expect(businessRequests.sort()).toEqual(["GET /v1/stores/store_test_1/analytics/advertising/unified", "GET /v1/stores/store_test_1/analytics/unified/decisions"]);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => advertisingCalls).toBe(2);
  expect(authRefreshCalls).toBe(0);
  expect(freshFlags).toEqual([null, "true"]);
  expect(requestCount(businessRequests, "GET /v1/stores/store_test_1/analytics/advertising/unified")).toBe(2);
});

test("Home load and Refresh use one request per authoritative resource plus paid-scope discovery", async ({ page }) => {
  let dashboardCalls = 0;
  let homeCalls = 0;
  let decisionCalls = 0;
  let scopeCalls = 0;
  let authRefreshCalls = 0;
  const businessRequests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith(storePrefix)) return;
    businessRequests.push(`${request.method()} ${url.pathname}`);
  });
  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => { authRefreshCalls += 1; return { json: testSession }; },
    "GET /v1/stores/store_test_1/analytics/dashboard": () => { dashboardCalls += 1; return { json: dashboardFixture }; },
    "GET /v1/stores/store_test_1/analytics/unified/home": () => { homeCalls += 1; return { json: { ...unifiedOverview, filters: { provider: "ALL", accountId: null, currency: null } } }; },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": () => { decisionCalls += 1; return { json: unifiedDecisions }; },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": () => { scopeCalls += 1; return { json: unifiedOverview }; },
  });

  await page.goto("/app/overview/classic");
  await expect(page.getByText("Shopify net revenue", { exact: true }).first()).toBeVisible();
  await expect.poll(() => dashboardCalls).toBe(1);
  expect(homeCalls).toBe(1);
  expect(decisionCalls).toBe(1);
  expect(scopeCalls).toBe(1);
  expect(authRefreshCalls).toBe(0);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/dashboard",
    "GET /v1/stores/store_test_1/analytics/unified/home",
    "GET /v1/stores/store_test_1/analytics/unified/decisions",
    "GET /v1/stores/store_test_1/analytics/advertising/unified",
  ]);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => dashboardCalls).toBe(2);
  await expect.poll(() => homeCalls).toBe(2);
  await expect.poll(() => decisionCalls).toBe(2);
  await expect.poll(() => scopeCalls).toBe(2);
  expect(authRefreshCalls).toBe(0);
  expect(requestCount(businessRequests, "GET /v1/stores/store_test_1/analytics/dashboard")).toBe(2);
  expect(requestCount(businessRequests, "GET /v1/stores/store_test_1/analytics/unified/home")).toBe(2);
  expect(requestCount(businessRequests, "GET /v1/stores/store_test_1/analytics/unified/decisions")).toBe(2);
  expect(requestCount(businessRequests, "GET /v1/stores/store_test_1/analytics/advertising/unified")).toBe(2);
});
