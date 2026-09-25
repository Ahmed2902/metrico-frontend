import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testBillingState, testStore } from "./helpers/mock-api";
import {
  unifiedAccount,
  unifiedDecisionResponse,
  unifiedOverviewFixture,
  unifiedRecommendationFixture,
  unifiedWindow,
} from "./helpers/unified-intelligence";

// Exact-head Codex zero-finding gate: these regressions lock cross-provider entitlement and evidence-scope behavior.
const metaStatusDisconnected = {
  connected: false,
  status: "DISCONNECTED",
  configured: false,
  connection: null,
  adAccounts: [],
  catalogs: [],
};

const metaStatusActive = {
  connected: true,
  status: "ACTIVE",
  configured: true,
  connection: {
    id: "meta_connection_1",
    metaUserId: "meta_user_1",
    metaBusinessId: null,
    scopes: ["ads_read"],
    apiVersion: "v24.0",
    tokenExpiresAt: null,
    lastSyncedAt: "2026-09-24T12:00:00.000Z",
  },
  adAccounts: [{ metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

const window = {
  days: 16,
  current: { from: "2026-09-05", to: "2026-09-20" },
  comparison: { from: "2026-08-20", to: "2026-09-04" },
};

const metrics = {
  spend: 25,
  impressions: 1000,
  clicks: 50,
  purchases: 2,
  purchaseValue: 100,
  providerRoas: 4,
  cpa: 12.5,
  ctr: 0.05,
  cpc: 0.5,
  cpm: 25,
  averageDailyFrequency: 1.2,
};
const change = Object.fromEntries(Object.keys(metrics).map((key) => [key, 0]));
const campaignEntity = {
  id: "campaign_internal_1",
  metaCampaignId: "238400000001",
  name: "Scoped Campaign",
  effectiveStatus: "ACTIVE",
  configuredStatus: "ACTIVE",
  objective: "OUTCOME_SALES",
  buyingType: "AUCTION",
  bidStrategy: "LOWEST_COST_WITHOUT_CAP",
  dailyBudgetMinor: "5000",
  lifetimeBudgetMinor: null,
};
const campaignList = {
  window,
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{ entity: campaignEntity, currency: "USD", current: metrics, comparison: metrics, change }],
};
const campaignDetail = {
  entity: campaignEntity,
  currency: "USD",
  current: metrics,
  comparison: metrics,
  change,
  window,
  daily: [],
  attributionSettings: ["7d_click_1d_view"],
};

const emptyUnifiedCampaigns = {
  schemaVersion: "2.0",
  entityKind: "CAMPAIGN",
  filters: { provider: "ALL", accountId: null, currency: null },
  window: unifiedWindow,
  attributionMeaning: "Provider evidence, not Shopify revenue.",
  items: [],
  pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
  capabilities: { groupVocabulary: "GROUP", groupKinds: [], providerSpecificCreativeEvidence: true, pmaxFakeAdsCreated: false },
};

const dataQuality = {
  schemaVersion: "2.0",
  filters: { provider: "META", accountId: unifiedAccount.id, currency: "USD" },
  window: unifiedWindow,
  confidence: "HIGH",
  items: [],
  evaluationBounds: { maxPerEntityType: 100, truncated: false },
  methodology: {
    missingEvidence: "Missing evidence remains unavailable instead of becoming zero.",
    attribution: "Provider attribution remains source-labelled.",
    confidence: "Confidence is a deterministic evidence rubric.",
  },
};

test("Essentials blocks Meta when Google Ads already occupies the one paid-channel entitlement", async ({ page }) => {
  let metaInstallCalls = 0;
  const store = {
    ...testStore,
    metaConnection: { status: "DISCONNECTED", lastSyncedAt: null },
    tiktokConnection: { status: "DISCONNECTED", lastSyncedAt: null },
  };
  const essentials = {
    ...testBillingState,
    effectivePlan: "ESSENTIALS",
    entitlements: { ...testBillingState.entitlements, maxAdChannels: 1 },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [store] } },
    "GET /v1/stores/store_test_1/billing": { json: essentials },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatusDisconnected },
    "GET /v1/stores/store_test_1/integrations/google-ads/status": {
      json: {
        id: "google_connection_1",
        status: "ACTIVE",
        selectedCustomerIds: ["1234567890"],
        scopes: ["https://www.googleapis.com/auth/adwords"],
        apiVersion: "v25",
        lastSyncedAt: "2026-09-24T12:00:00.000Z",
        lastSyncStatus: "SUCCEEDED",
        lastSyncError: null,
      },
    },
    "POST /v1/stores/store_test_1/integrations/meta/install": () => {
      metaInstallCalls += 1;
      return { json: { authorizationUrl: "https://example.test/meta" } };
    },
  });

  await page.goto("/app/integrations");
  const connectMeta = page.getByRole("button", { name: "Pro required for another channel" }).first();
  await expect(connectMeta).toBeDisabled();
  await expect(page.getByText(/Google Ads is already connected/).first()).toBeVisible();
  expect(metaInstallCalls).toBe(0);
});

test("Google Ads connect remains disabled until another-channel entitlement resolves", async ({ page }) => {
  let releaseBilling!: () => void;
  const billingGate = new Promise<void>((resolve) => { releaseBilling = resolve; });
  const essentials = {
    ...testBillingState,
    effectivePlan: "ESSENTIALS",
    entitlements: { ...testBillingState.entitlements, maxAdChannels: 1 },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/google-ads/status": {
      json: { id: "google_connection_1", status: "DISCONNECTED", selectedCustomerIds: [], scopes: [], apiVersion: "v25", lastSyncedAt: null, lastSyncStatus: null, lastSyncError: null },
    },
    "GET /v1/stores/store_test_1/billing": async () => {
      await billingGate;
      return { json: essentials };
    },
  });

  await page.goto("/app/integrations");
  const checking = page.getByRole("button", { name: "Checking plan…", exact: true });
  await expect(checking).toBeVisible();
  await expect(checking).toBeDisabled();

  releaseBilling();
  const blocked = page.getByRole("button", { name: "Pro required for another channel", exact: true }).last();
  await expect(blocked).toBeVisible();
  await expect(blocked).toBeDisabled();
});

test("Meta full-detail navigation and detail requests preserve the selected custom evidence window", async ({ page }) => {
  const detailRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatusActive },
    "GET /v1/stores/store_test_1/analytics/campaigns": { json: campaignList },
    "GET /v1/stores/store_test_1/analytics/campaigns/campaign_internal_1": (request) => {
      detailRequests.push(new URL(request.url()));
      return { json: campaignDetail };
    },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/campaigns": { json: emptyUnifiedCampaigns },
  });

  await page.goto("/app/ads/campaigns?provider=META");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-05");
  await custom.getByLabel("To").fill("2026-09-20");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect(page).toHaveURL(/from=2026-09-05/);
  await expect(page).toHaveURL(/to=2026-09-20/);
  const advertisingViews = page.getByRole("navigation", { name: "Advertising views" });
  const groupsHref = await advertisingViews.getByRole("link", { name: "Groups", exact: true }).getAttribute("href");
  expect(groupsHref).toContain("from=2026-09-05");
  expect(groupsHref).toContain("to=2026-09-20");

  await page.goto("/app/ads/campaigns/campaign_internal_1?from=2026-09-05&to=2026-09-20&days=16");
  await expect.poll(() => detailRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(detailRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(detailRequests.at(-1)?.searchParams.get("days")).toBe("16");
  await expect(page.getByText("2026-09-05 → 2026-09-20", { exact: true })).toBeVisible();
});

test("Advertising hierarchy period changes survive provider-neutral tab navigation", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/campaigns": { json: emptyUnifiedCampaigns },
  });

  await page.goto("/app/ads/campaigns?provider=ALL");
  await page.getByLabel("Analytics period").selectOption("LAST_7");
  await expect(page).toHaveURL(/days=7/);
  const advertisingViews = page.getByRole("navigation", { name: "Advertising views" });
  const href = await advertisingViews.getByRole("link", { name: "Groups", exact: true }).getAttribute("href");
  const parsed = new URL(href!, "http://stride.test");
  expect(parsed.searchParams.get("provider")).toBe("ALL");
  expect(parsed.searchParams.get("days")).toBe("7");
});

test("Decision view navigation keeps provider account currency and custom date scope", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisionResponse([unifiedRecommendationFixture()]) },
  });

  await page.goto(`/app/intelligence?provider=META&accountId=${unifiedAccount.id}&currency=USD&from=2026-09-05&to=2026-09-20&days=16`);
  for (const label of ["All decisions", "Opportunities", "Risks"]) {
    const href = await page.getByRole("link", { name: label, exact: true }).getAttribute("href");
    const parsed = new URL(href!, "http://stride.test");
    expect(parsed.searchParams.get("provider")).toBe("META");
    expect(parsed.searchParams.get("accountId")).toBe(unifiedAccount.id);
    expect(parsed.searchParams.get("currency")).toBe("USD");
    expect(parsed.searchParams.get("from")).toBe("2026-09-05");
    expect(parsed.searchParams.get("to")).toBe("2026-09-20");
    expect(parsed.searchParams.get("days")).toBe("16");
  }

  await page.getByLabel("Analytics period").selectOption("LAST_7");
  await expect(page).toHaveURL(/days=7/);
  const risksHref = await page.getByRole("link", { name: "Risks", exact: true }).getAttribute("href");
  expect(new URL(risksHref!, "http://stride.test").searchParams.get("days")).toBe("7");
});

test("Data Quality initializes from and updates the URL evidence period", async ({ page }) => {
  const qualityRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: unifiedOverviewFixture },
    "GET /v1/stores/store_test_1/analytics/unified/data-quality": (request) => {
      qualityRequests.push(new URL(request.url()));
      return { json: dataQuality };
    },
  });

  await page.goto(`/app/settings/data-quality?provider=META&accountId=${unifiedAccount.id}&currency=USD&days=7`);
  await expect(page.getByLabel("Analytics period")).toHaveValue("LAST_7");
  await expect.poll(() => qualityRequests.at(-1)?.searchParams.get("days")).toBe("7");

  await page.getByLabel("Analytics period").selectOption("LAST_14");
  await expect(page).toHaveURL(/days=14/);
  await expect.poll(() => qualityRequests.at(-1)?.searchParams.get("days")).toBe("14");
});

test("Product Ads initializes its backend request from a scoped URL period", async ({ page }) => {
  const requests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": (request) => {
      requests.push(new URL(request.url()));
      return { status: 503, json: { message: "Fixture intentionally stops after request capture", code: "TEST_CAPTURE" } };
    },
  });

  await page.goto("/app/intelligence/product-ads?provider=ALL&from=2026-09-05&to=2026-09-20");
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests.at(-1)?.searchParams.get("from")).toBe("2026-09-05");
  expect(requests.at(-1)?.searchParams.get("to")).toBe("2026-09-20");
  expect(requests.at(-1)?.searchParams.get("days")).toBe("16");
});
