import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const accountId = "11111111-1111-4111-8111-111111111111";
const productId = "22222222-2222-4222-8222-222222222222";
const currentWindow = {
  current: { from: "2026-08-26", to: "2026-09-24" },
  comparison: { from: "2026-07-27", to: "2026-08-25" },
  days: 30,
};

const emptyAdvertisingOverview = {
  schemaVersion: "2.0",
  truthModel: {
    commerce: "SHOPIFY",
    paidMedia: "PROVIDER_REPORTED_ATTRIBUTION",
    storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED",
    intelligence: "DETERMINISTIC",
  },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: currentWindow,
  accounts: [],
  counts: { accounts: 0 },
  providerEvidence: [],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 90 }, comparison: { netOrderValue: 0 }, change: { netOrderValue: null } },
  blendedEconomics: {
    currency: "USD",
    current: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 60, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] },
    comparison: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: 0, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] },
    change: {},
    limitations: ["No selected advertising account is available for this scope; paid-media totals are unavailable."],
  },
  dataQuality: {
    confidence: "LOW",
    items: [{ code: "NO_SELECTED_ADVERTISING_ACCOUNT", status: "WARNING", surface: "PAID_MEDIA", message: "No selected advertising account is available for this scope." }],
  },
  capabilities: {
    reach: { available: false, reason: "Period reach is unavailable." },
    providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." },
  },
  methodology: {},
};

const noAccountItem = {
  product: { id: productId, shopifyProductId: "gid://shopify/Product/1", title: "Shopify-only product", status: "ACTIVE" },
  mapping: {
    confidence: 0,
    merchantConfirmed: false,
    exactMappedAdCount: 0,
    limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT", "NO_ACTIVE_PRODUCT_MAPPING"],
    evidence: [],
  },
  current: {
    commerce: { evidenceAvailable: true, orderCount: 1, netProductRevenue: 90, contributionBeforeAds: 60, netUnits: 3, costCoverage: 1 },
    advertising: { evidenceAvailable: false, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] },
    storefront: { available: true, metrics: { sessions: 20, checkoutStartSessions: 6, checkoutAbandonmentRate: null } },
    inventory: { evidenceAvailable: false, available: null, unitsPerDay: null, daysCover: null, state: "UNAVAILABLE" },
    intelligence: { contributionAfterAds: null, inventoryPressure: "UNAVAILABLE", inefficientPaidDemand: null, profitableDemand: null, confidence: "LOW", limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT"] },
  },
  comparison: {
    commerce: { netProductRevenue: 0, contributionBeforeAds: 0, netUnits: 0 },
    advertising: { evidenceAvailable: false, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] },
    storefront: { available: false, metrics: null },
    intelligence: { contributionAfterAds: null },
  },
  change: {
    commerce: { netProductRevenue: null, netUnits: null, contributionBeforeAds: null },
    advertising: { spend: null, impressions: null, clicks: null },
    contributionAfterAds: null,
  },
};

function noAccountProductAdsList() {
  return {
    schemaVersion: "2.0",
    filters: { provider: "ALL", accountId: null, currency: null },
    window: currentWindow,
    currency: "USD",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
    mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
    methodology: { contributionAfterAds: "Shopify contribution before ads minus exact mapped same-currency spend when paid-media evidence is available." },
    summary: {
      currency: "USD",
      current: { evidenceAvailable: false, compatiblePaidSpend: null, exactMappedSpend: 0, sharedSpend: 0, unmappedSpend: null, ambiguousObservedSpend: 0, mappingCoverage: null, missingAccountIds: [], exactMappedSpendByProvider: [] },
      comparison: {},
      change: { compatiblePaidSpend: null },
      limitations: ["No selected advertising account is available for this scope; paid-media totals are unavailable.", "Shared and ambiguous spend is never allocated to Shopify products."],
    },
    dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: false },
    items: [noAccountItem],
    pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  };
}

function noAccountProductAdsDetail() {
  const list = noAccountProductAdsList();
  return {
    ...list,
    ...noAccountItem,
    current: {
      ...noAccountItem.current,
      commerce: { ...noAccountItem.current.commerce, orderCount: 0, netProductRevenue: 0, contributionBeforeAds: 0, netUnits: 0 },
    },
    comparison: {
      ...noAccountItem.comparison,
      commerce: { netProductRevenue: 0, contributionBeforeAds: 0, netUnits: 0 },
    },
  };
}

function recommendation(occurrenceKey: string, lifecycleState = "OPEN", lifecycleUpdatedAt: string | null = null) {
  return {
    ruleId: "unified_campaign_efficiency",
    ruleVersion: "1",
    category: "PAID_MEDIA_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "campaign_1",
    externalEntityId: "provider_campaign_1",
    entityName: "Campaign one",
    title: "Provider efficiency deteriorated",
    summary: "Provider spend increased while provider efficiency deteriorated.",
    suggestedAction: "Review the campaign before changing budget.",
    impactScore: 0.8,
    confidenceScore: 0.9,
    urgencyScore: 0.8,
    evidenceQuality: "HIGH",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [],
    observationStart: "2026-08-26T00:00:00.000Z",
    observationEnd: "2026-09-24T23:59:59.999Z",
    comparisonStart: "2026-07-27T00:00:00.000Z",
    comparisonEnd: "2026-08-25T23:59:59.999Z",
    evidence: { provider: "META", currency: "EUR", current: { spend: 120, providerRoas: 2 }, comparison: { spend: 100, providerRoas: 3 } },
    priority: 0.8,
    decisionAction: "HOLD",
    decisionConfidence: "HIGH",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Hold further scaling and inspect the deterioration.",
    occurrenceKey,
    lifecycleState,
    lifecycleUpdatedAt,
  };
}

function decisionResponse(items: ReturnType<typeof recommendation>[], filters = { provider: "ALL", accountId: null as string | null, currency: null as string | null }) {
  return {
    schemaVersion: "2.0",
    generatedAt: "2026-09-24T12:00:00.000Z",
    truthModel: emptyAdvertisingOverview.truthModel,
    filters,
    window: currentWindow,
    recommendations: items,
    confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited", MEDIUM: "Usable with limitations", HIGH: "Complete evidence" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
    dataQuality: { confidence: "HIGH", items: [] },
    evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
    limitations: [],
  };
}

function metaOverview() {
  return {
    ...emptyAdvertisingOverview,
    filters: { provider: "META", accountId: null, currency: null },
    accounts: [{ id: accountId, provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" }],
    counts: { accounts: 1 },
  };
}

test("Product × Ads keeps Shopify commerce visible without an advertising account and does not turn missing paid evidence into zero", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: emptyAdvertisingOverview },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: noAccountProductAdsList() },
  });

  await page.goto("/app/intelligence/product-ads?provider=ALL");
  await expect(page.getByText("Shopify-only product", { exact: true })).toBeVisible();
  const row = page.getByRole("row").filter({ has: page.getByText("Shopify-only product", { exact: true }) });
  await expect(row).toContainText("$90.00");
  await expect(row).toContainText("Unavailable");
  await expect(row).not.toContainText("$0.00");

  const exactSummary = page.locator(".v1-hierarchy-summary > div").filter({ hasText: "Exact mapped spend" });
  await expect(exactSummary).toContainText("Unavailable");
  await expect(page.getByText("Total Product × Ads accounting is unavailable.", { exact: true })).toBeVisible();
});

test("Product × Ads detail preserves factual Shopify zero while paid metrics and product checkout abandonment remain unavailable", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET /v1/stores/store_test_1/analytics/product-ads/unified/${productId}`]: { json: noAccountProductAdsDetail() },
  });

  await page.goto(`/app/intelligence/product-ads/${productId}?provider=ALL&days=30`);
  const revenue = page.locator(".v1-hierarchy-summary > div").filter({ hasText: "Shopify revenue" });
  const spend = page.locator(".v1-hierarchy-summary > div").filter({ hasText: "Exact mapped spend" });
  const contribution = page.locator(".v1-hierarchy-summary > div").filter({ hasText: "Contribution after ads" });
  await expect(revenue).toContainText("$0.00");
  await expect(spend).toContainText("Unavailable");
  await expect(contribution).toContainText("Unavailable");

  const abandonment = page.getByText("Checkout Abandonment Rate", { exact: true }).locator("..");
  await expect(abandonment).toContainText("Unavailable");
  await expect(abandonment).not.toContainText("100%");
});

test("unified Decisions does not try to bypass the backend entitlement cap with a frontend limit query", async ({ page }) => {
  const requests: URL[] = [];
  const opaque = "u1|ALL|||2026-08-26|2026-09-24|30|canonical-occurrence";
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: emptyAdvertisingOverview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      requests.push(new URL(request.url()));
      return { json: decisionResponse([recommendation(opaque)]) };
    },
  });

  await page.goto("/app/intelligence?provider=ALL");
  await expect(page.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests.at(-1)?.searchParams.has("limit")).toBe(false);
});

test("lifecycle treats a relative-window scoped occurrenceKey as opaque, sends it unchanged for every action, and refetches after successful writes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-12T12:00:00Z") });
  const opaque = "u1|META|11111111-1111-4111-8111-111111111111|EUR|2026-08-26|2026-09-24|30|canonical|key|with|pipes";
  let lifecycleState = "OPEN";
  let lifecycleUpdatedAt: string | null = null;
  let decisionReads = 0;
  const writes: Array<{ occurrenceKey: string; state: string }> = [];

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: metaOverview() },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionReads += 1;
      const url = new URL(request.url());
      expect(url.searchParams.get("provider")).toBe("META");
      expect(url.searchParams.get("accountId")).toBe(accountId);
      expect(url.searchParams.get("currency")).toBe("EUR");
      expect(url.searchParams.get("days")).toBe("30");
      expect(url.searchParams.get("from")).toBe("2026-09-13");
      expect(url.searchParams.get("to")).toBe("2026-10-12");
      return { json: decisionResponse([recommendation(opaque, lifecycleState, lifecycleUpdatedAt)], { provider: "META", accountId, currency: "EUR" }) };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      writes.push(body);
      lifecycleState = body.state;
      lifecycleUpdatedAt = `2026-09-24T12:0${writes.length}:00.000Z`;
      return { json: { occurrenceKey: body.occurrenceKey, state: body.state, reviewedAt: body.state === "REVIEWED" ? lifecycleUpdatedAt : null, dismissedAt: body.state === "DISMISSED" ? lifecycleUpdatedAt : null, resolvedAt: body.state === "RESOLVED" ? lifecycleUpdatedAt : null, reopenedAt: body.state === "OPEN" ? lifecycleUpdatedAt : null, updatedAt: lifecycleUpdatedAt } };
    },
  });

  await page.goto(`/app/intelligence?provider=META&accountId=${accountId}&currency=EUR`);
  await expect(page.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();
  const initialReads = decisionReads;

  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect.poll(() => decisionReads).toBeGreaterThan(initialReads);
  await expect(page.getByText("Reviewed", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  await page.getByRole("button", { name: /Dismissed · 1/ }).click();
  await expect(page.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Resolve", exact: true }).click();
  await page.getByRole("button", { name: /Resolved · 1/ }).click();
  await expect(page.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Reopen", exact: true }).click();
  await page.getByRole("button", { name: /Active · 1/ }).click();
  await expect(page.getByText("Provider efficiency deteriorated", { exact: true })).toBeVisible();

  expect(writes.map((write) => write.state)).toEqual(["REVIEWED", "DISMISSED", "RESOLVED", "OPEN"]);
  expect(writes.every((write) => write.occurrenceKey === opaque)).toBe(true);
});
