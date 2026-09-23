import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const account = { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Test account", currency: "USD" };
const window = { days: 30, current: { from: "2026-08-25", to: "2026-09-23" }, comparison: { from: "2026-07-26", to: "2026-08-24" } };
const overview = {
  schemaVersion: "2.0",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "META", accountId: null, currency: null },
  window,
  accounts: [account], counts: { accounts: 1 }, providerEvidence: [], accountEvidence: [],
  commerce: { current: { netOrderValue: 0 }, comparison: { netOrderValue: 0 }, change: { netOrderValue: null } },
  blendedEconomics: { currency: "USD", current: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: null, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [account.id] }, comparison: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: null, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [account.id] }, change: {}, limitations: [] },
  dataQuality: { confidence: "LOW", items: [] },
  capabilities: { reach: { available: false, reason: "Unavailable" }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Not Shopify revenue" } }, methodology: {},
};

function creativeList(name: string) {
  const metrics = { evidenceAvailable: true, sourceRows: 1, spend: 100, impressions: 10_000, clicks: 200, ctr: 0.02, cpc: 0.5, cpm: 10, providerConversions: 8, providerConversionValue: 320, providerRoas: 3.2 };
  const change = { spend: 0.1, impressions: 0, clicks: 0, ctr: 0, cpc: 0, cpm: 0, providerConversions: 0, providerConversionValue: 0, providerRoas: 0 };
  return {
    schemaVersion: "2.0", entityKind: "CREATIVE", filters: { provider: "META", accountId: null, currency: null }, window, attributionMeaning: "Provider reported", pagination: { page: 1, limit: 50, total: 1, totalPages: 1 }, capabilities: { groupVocabulary: "GROUP", groupKinds: ["AD_SET"], providerSpecificCreativeEvidence: true, pmaxFakeAdsCreated: false },
    items: [{ entity: { id: "creative-1", providerEntityId: "meta-creative-1", kind: "CREATIVE", name, status: null, effectiveStatus: null, account, metadata: { thumbnailUrl: "https://example.test/creative.jpg", callToActionType: "SHOP_NOW" } }, currency: "USD", current: metrics, comparison: metrics, change, intelligence: { confidence: "HIGH", signals: [], limitations: [] } }],
  };
}

test("unified hierarchy exposes a retryable error instead of masquerading as disconnected", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/campaigns": { status: 503, json: { message: "Unified campaign read unavailable", code: "ANALYTICS_UNAVAILABLE" } },
  });
  await page.goto("/app/ads/campaigns?provider=META");
  await expect(page.getByText("Campaigns could not be loaded.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByText(/disconnected/i)).toHaveCount(0);
});

test("creative workspace recovers in place after a transient unified read failure", async ({ page }) => {
  let reads = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: overview },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/creatives": () => {
      reads += 1;
      if (reads === 1) return { status: 503, json: { message: "Creative read unavailable", code: "ANALYTICS_UNAVAILABLE" } };
      return { json: creativeList("Creative A") };
    },
  });
  await page.goto("/app/ads/creatives?provider=META");
  await expect(page.getByText("Creatives / Assets could not be loaded.")).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => reads).toBe(2);
  await expect(page.getByText("Creative A", { exact: true })).toBeVisible();
  await expect(page.getByText("Creatives / Assets could not be loaded.")).toHaveCount(0);
});
