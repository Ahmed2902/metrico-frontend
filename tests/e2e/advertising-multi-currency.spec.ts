import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const usdAccount = { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_usd", name: "US Account", currency: "USD" };
const egpAccount = { id: "22222222-2222-4222-8222-222222222222", provider: "GOOGLE_ADS", providerEntityId: "google_egp", name: "Egypt Account", currency: "EGP" };
const window = { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } };
const change = { spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, providerConversions: 0, providerConversionValue: 0, providerRoas: 0, reach: null };

function metrics(spend: number, impressions: number) {
  return { evidenceAvailable: true, sourceRows: 1, spend, impressions, clicks: 100, ctr: 100 / impressions, cpc: spend / 100, cpm: spend / impressions * 1000, providerConversions: 10, providerConversionValue: spend * 4, providerRoas: 4, reach: null, latestSyncedAt: "2026-09-23T07:00:00.000Z" };
}

function overview(currency: string | null = null, accountId: string | null = null) {
  const providerEvidence = [
    { provider: "META", currency: "USD", accountIds: [usdAccount.id], current: metrics(100, 10_000), comparison: metrics(90, 9_000), change, absoluteChange: change },
    { provider: "GOOGLE_ADS", currency: "EGP", accountIds: [egpAccount.id], current: metrics(8_000, 20_000), comparison: metrics(7_000, 18_000), change, absoluteChange: change },
  ].filter((row) => (!currency || row.currency === currency) && (!accountId || row.accountIds.includes(accountId)));
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: "ALL", accountId, currency },
    window,
    accounts: [usdAccount, egpAccount],
    counts: { accounts: 2, campaigns: 2, groups: 2, ads: 2, creatives: 2 },
    providerEvidence,
    accountEvidence: [],
    commerce: { current: { netOrderValue: 1000 }, comparison: { netOrderValue: 900 }, change: { netOrderValue: 0.111 } },
    blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: 100, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 500, contributionAfterAdvertising: 400, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [egpAccount.id] }, comparison: { compatiblePaidSpend: 90, mer: 10, adSpendRatio: 0.1, contributionBeforeAdvertising: 450, contributionAfterAdvertising: 360, evidenceAvailable: true, missingAccountIds: [], excludedCurrencyAccountIds: [egpAccount.id] }, change: { compatiblePaidSpend: 0.111, mer: 0, adSpendRatio: 0, contributionBeforeAdvertising: 0.111, contributionAfterAdvertising: 0.111 }, limitations: ["EGP provider evidence is kept separate from USD Shopify economics."] },
    dataQuality: { confidence: "MEDIUM", items: [{ code: "CURRENCY_MISMATCH", status: "WARNING", surface: "PAID_MEDIA", message: "EGP evidence remains separate from USD economics.", provider: "GOOGLE_ADS", accountId: egpAccount.id }] },
    capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution can overlap." } },
    methodology: {},
  };
}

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
      return { json: overview(url.searchParams.get("currency"), url.searchParams.get("accountId")) };
    },
  });
  await page.goto("/app/ads?provider=ALL");
  await page.getByLabel("Advertising account").selectOption(egpAccount.id);
  await expect.poll(() => requests.at(-1)?.searchParams.get("accountId")).toBe(egpAccount.id);
  await page.getByLabel("Advertising currency").selectOption("EGP");
  await expect.poll(() => requests.at(-1)?.searchParams.get("currency")).toBe("EGP");
  await expect(page.getByRole("cell", { name: "EGP", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "USD", exact: true })).toHaveCount(0);
});
