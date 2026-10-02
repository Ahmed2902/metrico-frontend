import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const dashboard = {
  overview: {
    window: { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } },
    currency: "USD",
    methodology: { commerce: "SHOPIFY_ORDERS", productEconomics: "SHOPIFY_PRODUCTS", advertising: "META_PROVIDER", blendedMer: "STORE_CURRENCY_ONLY", profitLabel: "CONTRIBUTION_AFTER_ADS" },
    commerce: {
      current: { orders: 20, units: 30, orderValue: 2100, refunds: 100, netOrderValue: 2000, discounts: 0, aov: 100, newOrders: 12, returningOrders: 8, unknownCustomerOrders: 0 },
      comparison: { orders: 18, units: 27, orderValue: 1900, refunds: 100, netOrderValue: 1800, discounts: 0, aov: 100, newOrders: 11, returningOrders: 7, unknownCustomerOrders: 0 },
      change: { orders: 0.111, units: 0.111, orderValue: 0.105, refunds: 0, netOrderValue: 0.111, discounts: 0, aov: 0, newOrders: 0.091, returningOrders: 0.143, unknownCustomerOrders: 0 },
    },
    profitability: { current: { netProductRevenue: 2000, cogs: 900, costCoverage: 1, contributionBeforeAds: 900, adSpend: 100, contributionAfterAds: 800 }, comparison: { netProductRevenue: 1800, cogs: 800, costCoverage: 1, contributionBeforeAds: 800, adSpend: 90, contributionAfterAds: 710 }, change: { netProductRevenue: 0.111, cogs: 0.125, costCoverage: 0, contributionBeforeAds: 0.125, adSpend: 0.111, contributionAfterAds: 0.127 }, excludedMetaCurrencies: [] },
    advertising: [],
    blended: { current: { mer: null, metaSpend: 0 }, comparison: { mer: null, metaSpend: 0 }, change: { mer: null, metaSpend: null } },
    availability: {
      shopify: { connected: true, lastSyncedAt: "2026-09-23T07:00:00.000Z", lastStoreSyncedAt: "2026-09-23T07:00:00.000Z", fullOrderHistoryAuthorized: true, fullOrderHistory: true, orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 100, recordsWritten: 100, finishedAt: "2026-09-23T07:00:00.000Z", fullCoverageVerified: true } },
      meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-23T07:00:00.000Z" },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: { available: true, data: { evaluatedAt: "2026-09-23T07:00:00.000Z", highPriorityCount: 0, recommendations: [] } },
    inventory: { available: true, data: { inventoryMode: "TRUSTED", items: [] } },
    recentOrders: { available: true, data: [] },
    topProducts: { available: true, data: [] },
    performance: { available: true, data: { window: { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } }, methodology: {}, granularity: "DAY", currency: "USD", advertisingCurrencyScope: "STORE_CURRENCY_ONLY", excludedMetaCurrencies: [], alignment: "LOCAL", summary: {}, points: [{ date: "2026-09-22", commerce: { orders: 10, units: 15, orderValue: 1000, refunds: 40, netOrderValue: 960, discounts: 0, aov: 96, newOrders: 6, returningOrders: 4, unknownCustomerOrders: 0 }, advertising: { spend: 0 }, blended: { mer: null } }, { date: "2026-09-23", commerce: { orders: 20, units: 30, orderValue: 2100, refunds: 100, netOrderValue: 2000, discounts: 0, aov: 100, newOrders: 12, returningOrders: 8, unknownCustomerOrders: 0 }, advertising: { spend: 0 }, blended: { mer: null } }] } },
  },
};

function unifiedHome(available: boolean) {
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: "ALL", accountId: null, currency: null },
    window: { current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" }, days: 30 },
    accounts: [
      { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "meta", name: "Meta", currency: "USD" },
      { id: "22222222-2222-4222-8222-222222222222", provider: "GOOGLE_ADS", providerEntityId: "google", name: "Google", currency: "USD" },
    ],
    counts: { accounts: 2 },
    providerEvidence: [
      { provider: "META", currency: "USD", accountIds: ["11111111-1111-4111-8111-111111111111"], current: { evidenceAvailable: true, sourceRows: 1, spend: 120, impressions: 10000, clicks: 400, ctr: 0.04, cpc: 0.3, cpm: 12, providerConversions: 20, providerConversionValue: 800, providerRoas: 6.67, reach: null }, comparison: { evidenceAvailable: true, sourceRows: 1, spend: 100, impressions: 9000, clicks: 350, ctr: 0.039, cpc: 0.286, cpm: 11.11, providerConversions: 18, providerConversionValue: 700, providerRoas: 7, reach: null }, change: {}, absoluteChange: {} },
      { provider: "GOOGLE_ADS", currency: "USD", accountIds: ["22222222-2222-4222-8222-222222222222"], current: { evidenceAvailable: available, sourceRows: available ? 1 : 0, spend: available ? 180 : null, impressions: available ? 12000 : null, clicks: available ? 500 : null, ctr: available ? 0.0417 : null, cpc: available ? 0.36 : null, cpm: available ? 15 : null, providerConversions: available ? 25 : null, providerConversionValue: available ? 900 : null, providerRoas: available ? 5 : null, reach: null }, comparison: { evidenceAvailable: true, sourceRows: 1, spend: 150, impressions: 10000, clicks: 420, ctr: 0.042, cpc: 0.357, cpm: 15, providerConversions: 22, providerConversionValue: 800, providerRoas: 5.33, reach: null }, change: {}, absoluteChange: {} },
    ],
    accountEvidence: [],
    commerce: { current: { netOrderValue: 2000 }, comparison: { netOrderValue: 1800 }, change: { netOrderValue: 0.111 } },
    blendedEconomics: {
      currency: "USD",
      current: { compatiblePaidSpend: available ? 300 : null, mer: available ? 6.6667 : null, adSpendRatio: available ? 0.15 : null, contributionBeforeAdvertising: 900, contributionAfterAdvertising: available ? 600 : null, evidenceAvailable: available, missingAccountIds: available ? [] : ["22222222-2222-4222-8222-222222222222"] },
      comparison: { compatiblePaidSpend: 250, mer: 7.2, adSpendRatio: 0.139, contributionBeforeAdvertising: 800, contributionAfterAdvertising: 550, evidenceAvailable: true, missingAccountIds: [] },
      change: { compatiblePaidSpend: available ? 0.2 : null, mer: available ? -0.074 : null, adSpendRatio: available ? 0.079 : null, contributionBeforeAdvertising: 0.125, contributionAfterAdvertising: available ? 0.091 : null },
      limitations: available ? [] : ["Required selected-account paid-media evidence is incomplete."],
    },
    dataQuality: { confidence: available ? "HIGH" : "LOW", items: available ? [] : [{ code: "MISSING_PAID_MEDIA_EVIDENCE", status: "BLOCKED", surface: "PAID_MEDIA", message: "Google Ads evidence is missing for the selected period.", provider: "GOOGLE_ADS", accountId: "22222222-2222-4222-8222-222222222222" }] },
    capabilities: { reach: { available: false, reason: "Unavailable" }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Not Shopify revenue" } },
    methodology: {},
  };
}

const decisions = { schemaVersion: "2.0", generatedAt: "2026-09-23T07:00:00.000Z", truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" }, filters: { provider: "ALL", accountId: null, currency: null }, window: { current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" }, days: 30 }, recommendations: [], confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "limited", MEDIUM: "usable", HIGH: "sufficient" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false }, dataQuality: { confidence: "HIGH", items: [] }, evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false }, limitations: [] };

test("Overview uses unified same-currency economics and a provider-neutral paid-media snapshot", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
  });
  await page.goto("/app/overview");

  const paidSpend = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  const mer = page.locator(".v3-metric-card").filter({ has: page.getByText("Blended MER", { exact: true }) });
  const contribution = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) });
  await expect(paidSpend).toContainText("$300.00");
  await expect(mer).toContainText("6.67×");
  await expect(contribution).toContainText("$600.00");

  await expect(page.getByRole("heading", { name: "Revenue and commerce trend" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What deserves attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Paid media" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Revenue" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Orders" }).click();
  await expect(page.getByRole("img", { name: "Orders daily trend" })).toBeVisible();

  const paidMedia = page.locator(".home-paid-media-card");
  await expect(paidMedia.getByText("Meta", { exact: true })).toBeVisible();
  await expect(paidMedia.getByText("Google Ads", { exact: true })).toBeVisible();
  await expect(paidMedia).toContainText("$120.00");
  await expect(paidMedia).toContainText("$180.00");
  await expect(paidMedia).toContainText("6.67×");
  await expect(paidMedia).toContainText("5.00×");
  const google = paidMedia.locator(".home-provider-card").filter({ has: page.getByText("Google Ads", { exact: true }) });
  await expect(google).toHaveAttribute("href", /provider=GOOGLE_ADS/);
  await expect(google).toHaveAttribute("href", /currency=USD/);
  await expect(google).toHaveAttribute("href", /days=30/);
  await expect(page.getByText(/Confidence/i)).toHaveCount(0);
  await expect(page.getByText(/Evidence quality/i)).toHaveCount(0);
});

test("Overview keeps missing paid-media evidence unavailable and localizes the warning", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(false) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: { ...decisions, dataQuality: { confidence: "LOW", items: [] } } },
  });
  await page.goto("/app/overview");

  const paidSpend = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  const mer = page.locator(".v3-metric-card").filter({ has: page.getByText("Blended MER", { exact: true }) });
  const contribution = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after ads", { exact: true }) });
  await expect(paidSpend).toContainText("Unavailable");
  await expect(mer).toContainText("Unavailable");
  await expect(contribution).toContainText("Unavailable");

  const paidMedia = page.locator(".home-paid-media-card");
  const google = paidMedia.locator(".home-provider-card").filter({ has: page.getByText("Google Ads", { exact: true }) });
  await expect(google).toContainText("Unavailable");
  await expect(paidMedia.locator(".home-media-note")).toContainText("Google Ads evidence is missing for the selected period.");
  await expect(paidMedia.locator(".home-media-note")).toContainText("never treated as zero");
});

test("Overview preserves its custom evidence window when opening Intelligence", async ({ page }) => {
  const decisionRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionRequests.push(new URL(request.url()));
      return { json: decisions };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { status: 503, json: { message: "Not needed for scope assertion", code: "TEST_FIXTURE" } },
  });

  await page.goto("/app/overview");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("16");

  const openAll = page.getByRole("link", { name: "View all →" });
  expect(new URL((await openAll.getAttribute("href"))!, "https://stride.test").searchParams.get("provider") ?? "ALL").toBe("ALL");
  await expect(openAll).toHaveAttribute("href", /from=2026-09-05/);
  await expect(openAll).toHaveAttribute("href", /to=2026-09-20/);
  await openAll.click();

  await expect(page).toHaveURL(/\/app\/intelligence\?/);
  expect(new URL(page.url()).searchParams.get("provider") ?? "ALL").toBe("ALL");
  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(decisionRequests.at(-1)?.searchParams.get("days")).toBe("16");
});
