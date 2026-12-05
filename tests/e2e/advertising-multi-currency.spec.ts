import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const usdAccount = { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_usd", name: "US Account", currency: "USD" };
const egpAccount = { id: "22222222-2222-4222-8222-222222222222", provider: "GOOGLE_ADS", providerEntityId: "google_egp", name: "Egypt Account", currency: "EGP" };
const window = { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } };
const change = { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, providerConversions: 0, providerConversionValue: 0, providerRoas: 0, reach: null };

function metrics(spend: number, impressions: number) {
  return { evidenceAvailable: true, sourceRows: 1, spend, impressions, clicks: 100, ctr: 100 / impressions, cpc: spend / 100, cpm: spend / impressions * 1000, providerConversions: 10, providerConversionValue: spend * 4, providerRoas: 4, reach: null, latestSyncedAt: "2026-09-23T07:00:00.000Z" };
}

function overview(currency: string | null = null, accountId: string | null = null, provider: string | null = null) {
  const providerEvidence = [
    { provider: "META", currency: "USD", accountIds: [usdAccount.id], current: metrics(100, 10_000), comparison: metrics(90, 9_000), change, absoluteChange: change },
    { provider: "GOOGLE_ADS", currency: "EGP", accountIds: [egpAccount.id], current: metrics(8_000, 20_000), comparison: metrics(7_000, 18_000), change, absoluteChange: change },
  ].filter((row) => (!currency || row.currency === currency) && (!accountId || row.accountIds.includes(accountId)) && (!provider || provider === "ALL" || row.provider === provider));
  const accounts = [usdAccount, egpAccount].filter((account) => (!provider || provider === "ALL" || account.provider === provider));
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: provider ?? "ALL", accountId, currency },
    window,
    accounts,
    counts: { accounts: accounts.length, campaigns: 2, groups: 2, ads: 2, creatives: 2 },
    providerEvidence,
    accountEvidence: [],
    commerce: { current: { netOrderValue: 1000 }, comparison: { netOrderValue: 900 }, change: { netOrderValue: 0.111 } },
    blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: 100, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 500, contributionAfterAdvertising: 400, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [egpAccount.id] }, comparison: { compatiblePaidSpend: 90, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 450, contributionAfterAdvertising: 360, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [egpAccount.id] }, change: { compatiblePaidSpend: 0.111, mer: 0, adSpendRatio: 0, contributionBeforeAdvertising: 0.111, contributionAfterAdvertising: 0.111 }, limitations: ["EGP provider evidence is kept separate from USD Shopify economics."] },
    dataQuality: { confidence: "MEDIUM", items: [{ code: "CURRENCY_MISMATCH", status: "WARNING", surface: "PAID_MEDIA", message: "EGP evidence remains separate from USD economics.", provider: "GOOGLE_ADS", accountId: egpAccount.id }] },
    capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution can overlap." } },
    methodology: {},
  };
}

const commerce = {
  orders: 7,
  units: 9,
  orderValue: 1000,
  refunds: 0,
  netOrderValue: 1000,
  discounts: 0,
  aov: 1000 / 7,
  newOrders: 4,
  returningOrders: 3,
  unknownCustomerOrders: 0,
};
const commerceChange = Object.fromEntries(Object.keys(commerce).map((key) => [key, 0]));
const dashboard = {
  overview: {
    window,
    currency: "USD",
    methodology: {},
    commerce: { current: commerce, comparison: commerce, change: commerceChange },
    profitability: {
      current: { netProductRevenue: 1000, cogs: 400, costCoverage: 1, contributionBeforeAds: 600, adSpend: 100, contributionAfterAds: 500 },
      comparison: { netProductRevenue: 900, cogs: 360, costCoverage: 1, contributionBeforeAds: 540, adSpend: 90, contributionAfterAds: 450 },
      change: { netProductRevenue: 0.111, cogs: 0.111, costCoverage: 0, contributionBeforeAds: 0.111, adSpend: 0.111, contributionAfterAds: 0.111 },
      excludedMetaCurrencies: [],
    },
    advertising: [],
    blended: { current: { mer: 10, metaSpend: 100 }, comparison: { mer: 10, metaSpend: 90 }, change: { mer: 0, metaSpend: 0.111 } },
    availability: {
      shopify: { connected: true, lastSyncedAt: "2026-09-23T07:00:00.000Z", lastStoreSyncedAt: "2026-09-23T07:00:00.000Z", fullOrderHistoryAuthorized: true, fullOrderHistory: true, orderHistory: { authorization: "ALL_ORDERS", syncReady: true, latestAttemptStatus: "SUCCEEDED", recordsRead: 100, recordsWritten: 100, finishedAt: "2026-09-23T07:00:00.000Z", fullCoverageVerified: true } },
      meta: { connected: true, selectedAdAccounts: 1, lastInsightsSyncedAt: "2026-09-23T07:00:00.000Z" },
      inventoryMode: "TRUSTED",
    },
  },
  sections: {
    intelligence: { available: true, data: { evaluatedAt: "2026-09-23T07:00:00.000Z", recommendations: [], highPriorityCount: 0 } },
    inventory: { available: true, data: { inventoryMode: "TRUSTED", items: [] } },
    recentOrders: { available: true, data: [] },
    topProducts: { available: true, data: [] },
    performance: { available: true, data: { points: [] } },
  },
};

const decisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-23T07:00:00.000Z",
  truthModel: overview().truthModel,
  filters: { provider: "GOOGLE_ADS", accountId: null, currency: "EGP" },
  window,
  recommendations: [],
  dataQuality: { confidence: "MEDIUM", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

const emptyDaily = {
  window,
  provider: "GOOGLE_ADS",
  accounts: [egpAccount],
  points: [],
  methodology: "CANONICAL_PROVIDER_DAILY_FACTS_NO_CURRENCY_CONVERSION",
};

test("Advertising keeps mixed provider currencies separate and never silently converts them", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview() },
  });
  await page.goto("/app/ads?provider=ALL");
  await expect(page.getByRole("cell", { name: "USD", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "EGP", exact: true })).toBeVisible();
  await expect(page.getByText("$100.00", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/EGP\s*8,000\.00/).first()).toBeVisible();
  await expect(page.getByText("EGP evidence remains separate from USD economics.")).toBeVisible();
  await expect(page.getByText("$8,000.00", { exact: true })).toHaveCount(0);
});

test("Advertising forwards account and currency scope to the unified backend", async ({ page }) => {
  const requests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      const url = new URL(request.url());
      requests.push(url);
      return { json: overview(url.searchParams.get("currency"), url.searchParams.get("accountId"), url.searchParams.get("provider")) };
    },
  });
  await page.goto("/app/ads?provider=ALL");
  await page.getByLabel("Advertising account").selectOption(egpAccount.id);
  await expect.poll(() => requests.findLast((url) => url.searchParams.get("accountId"))?.searchParams.get("accountId")).toBe(egpAccount.id);
  await page.getByLabel("Advertising currency").selectOption("EGP");
  await expect.poll(() => requests.findLast((url) => url.searchParams.get("accountId") === egpAccount.id && url.searchParams.get("currency"))?.searchParams.get("currency")).toBe("EGP");
  await expect(page.getByRole("cell", { name: "EGP", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "USD", exact: true })).toHaveCount(0);
});

test("Home honors an EGP paid-media scope while Shopify commerce remains USD", async ({ page }) => {
  const homeRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": (request) => {
      const url = new URL(request.url());
      homeRequests.push(url);
      return { json: overview(url.searchParams.get("currency"), url.searchParams.get("accountId"), url.searchParams.get("provider")) };
    },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: decisions },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      const url = new URL(request.url());
      return { json: overview(url.searchParams.get("currency"), url.searchParams.get("accountId"), url.searchParams.get("provider")) };
    },
  });

  await page.goto("/app/overview/classic?provider=GOOGLE_ADS&currency=EGP&days=30");
  await expect.poll(() => homeRequests.at(-1)?.searchParams.get("currency")).toBe("EGP");
  await expect(page.getByText(/EGP\s*8,000\.00/).first()).toBeVisible();
  await expect(page.getByText("Paid-media scope is EGP; Shopify commerce remains USD.")).toBeVisible();
  await expect(page.getByText("$8,000.00", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Blended MER", { exact: true })).toBeVisible();
  await expect(page.getByText("Unavailable", { exact: true })).toHaveCount(2);
});

test("Analytics honors EGP paid scope and keeps cross-currency blended metrics unavailable", async ({ page }) => {
  const unifiedRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      const url = new URL(request.url());
      unifiedRequests.push(url);
      return { json: overview(url.searchParams.get("currency"), url.searchParams.get("accountId"), url.searchParams.get("provider")) };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/daily": { json: emptyDaily },
  });

  await page.goto("/app/analytics?provider=GOOGLE_ADS&currency=EGP&days=30");
  await expect.poll(() => unifiedRequests.some((url) => url.searchParams.get("currency") === "EGP")).toBe(true);
  await expect(page.getByRole("heading", { name: "Performance analytics" })).toBeVisible();
  await expect(page.getByText(/EGP\s*8,000\.00/).first()).toBeVisible();
  await expect(page.getByText(/Shopify commerce remains USD/).first()).toBeVisible();
  await expect(page.getByText("$8,000.00", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Unavailable", { exact: true })).toHaveCount(2);
});
