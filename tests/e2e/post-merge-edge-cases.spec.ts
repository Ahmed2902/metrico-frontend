import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const zeroProductId = "33333333-3333-4333-8333-333333333333";
const incompleteProductId = "44444444-4444-4444-8444-444444444444";
const currentWindow = {
  current: { from: "2026-08-26", to: "2026-09-24" },
  comparison: { from: "2026-07-27", to: "2026-08-25" },
  days: 30,
};

const truthModel = {
  commerce: "SHOPIFY",
  paidMedia: "PROVIDER_REPORTED_ATTRIBUTION",
  storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED",
  intelligence: "DETERMINISTIC",
};

const advertisingOverview = {
  schemaVersion: "2.0",
  truthModel,
  filters: { provider: "ALL", accountId: null, currency: null },
  window: currentWindow,
  accounts: [],
  counts: { accounts: 0 },
  providerEvidence: [],
  accountEvidence: [],
  commerce: { current: { netOrderValue: 0 }, comparison: { netOrderValue: 0 }, change: { netOrderValue: null } },
  blendedEconomics: {
    currency: "USD",
    current: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: null, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] },
    comparison: { compatiblePaidSpend: null, mer: null, adSpendRatio: null, contributionBeforeAdvertising: null, contributionAfterAdvertising: null, evidenceAvailable: false, missingAccountIds: [] },
    change: {},
    limitations: ["No selected advertising account is available for this scope; paid-media totals are unavailable."],
  },
  dataQuality: { confidence: "LOW", items: [] },
  capabilities: {
    reach: { available: false, reason: "Period reach is unavailable." },
    providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." },
  },
  methodology: {},
};

function productItem({ id, title, commerceEvidence, revenue }: { id: string; title: string; commerceEvidence: boolean; revenue: number | null }) {
  return {
    product: { id, shopifyProductId: `gid://shopify/Product/${id}`, title, status: "ACTIVE" },
    mapping: { confidence: 0, merchantConfirmed: false, exactMappedAdCount: 0, limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT", "NO_ACTIVE_PRODUCT_MAPPING"], evidence: [] },
    current: {
      commerce: { evidenceAvailable: commerceEvidence, orderCount: commerceEvidence ? 0 : null, netProductRevenue: revenue, contributionBeforeAds: revenue, netUnits: commerceEvidence ? 0 : null, costCoverage: commerceEvidence ? 1 : null },
      advertising: { evidenceAvailable: false, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] },
      storefront: { available: false, metrics: null },
      inventory: { evidenceAvailable: false, available: null, unitsPerDay: null, daysCover: null, state: "UNAVAILABLE" },
      intelligence: { contributionAfterAds: null, inventoryPressure: "UNAVAILABLE", inefficientPaidDemand: null, profitableDemand: null, confidence: "LOW", limitations: ["NO_SELECTED_ADVERTISING_ACCOUNT"] },
    },
    comparison: {
      commerce: { netProductRevenue: null, contributionBeforeAds: null, netUnits: null },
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
}

const productList = {
  schemaVersion: "2.0",
  filters: { provider: "ALL", accountId: null, currency: null },
  window: currentWindow,
  currency: "USD",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED" },
  mappingPolicy: { minimumAutomaticConfidence: 0.7, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: { contributionAfterAds: "Backend owned" },
  summary: {
    currency: "USD",
    current: { evidenceAvailable: false, compatiblePaidSpend: null, exactMappedSpend: 0, sharedSpend: 0, unmappedSpend: null, ambiguousObservedSpend: 0, mappingCoverage: null, missingAccountIds: [], exactMappedSpendByProvider: [] },
    comparison: {},
    change: { compatiblePaidSpend: null },
    limitations: ["No selected advertising account is available for this scope; paid-media totals are unavailable."],
  },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: false },
  items: [
    productItem({ id: zeroProductId, title: "Complete zero-sales product", commerceEvidence: true, revenue: 0 }),
    productItem({ id: incompleteProductId, title: "Incomplete-history product", commerceEvidence: false, revenue: null }),
  ],
  pagination: { page: 1, limit: 50, total: 2, totalPages: 1 },
};

function recommendation(occurrenceKey: string, state = "OPEN", updatedAt: string | null = null) {
  return {
    ruleId: "custom_window_rule",
    ruleVersion: "1",
    category: "PAID_MEDIA_EFFICIENCY",
    severity: "MEDIUM",
    entityType: "CAMPAIGN",
    entityId: "campaign_custom",
    externalEntityId: "provider_campaign_custom",
    entityName: "Custom window campaign",
    title: "Custom-window decision",
    summary: "A scoped deterministic finding.",
    suggestedAction: "Review the scoped evidence.",
    impactScore: 0.5,
    confidenceScore: 0.7,
    urgencyScore: 0.4,
    evidenceQuality: "MEDIUM",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [],
    observationStart: "2026-09-01T00:00:00.000Z",
    observationEnd: "2026-09-15T23:59:59.999Z",
    comparisonStart: "2026-08-17T00:00:00.000Z",
    comparisonEnd: "2026-08-31T23:59:59.999Z",
    evidence: { provider: "META", current: { spend: 10 }, comparison: { spend: 9 } },
    priority: 0.5,
    decisionAction: "HOLD",
    decisionConfidence: "MEDIUM",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Inspect before changing spend.",
    occurrenceKey,
    lifecycleState: state,
    lifecycleUpdatedAt: updatedAt,
  };
}

function decisions(items: ReturnType<typeof recommendation>[], window = currentWindow) {
  return {
    schemaVersion: "2.0",
    generatedAt: "2026-09-24T12:00:00.000Z",
    truthModel,
    filters: { provider: "ALL", accountId: null, currency: null },
    window,
    recommendations: items,
    confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "Limited", MEDIUM: "Usable with limitations", HIGH: "Complete evidence" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
    dataQuality: { confidence: "MEDIUM", items: [] },
    evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
    limitations: [],
  };
}

test("Product × Ads distinguishes factual Shopify zero from incomplete Shopify history when paid evidence is unavailable", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: advertisingOverview },
    "GET /v1/stores/store_test_1/analytics/product-ads/unified": { json: productList },
  });

  await page.goto("/app/intelligence/product-ads?provider=ALL");

  const zeroRow = page.getByRole("row").filter({ has: page.getByText("Complete zero-sales product", { exact: true }) });
  await expect(zeroRow).toContainText("$0.00");
  await expect(zeroRow).toContainText("Paid-media evidence unavailable");

  const incompleteRow = page.getByRole("row").filter({ has: page.getByText("Incomplete-history product", { exact: true }) });
  await expect(incompleteRow).toContainText("Unavailable");
  await expect(incompleteRow).not.toContainText("$0.00");
});

test("nonexistent or wrong-store Product × Ads detail remains not found instead of fabricating an empty product", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/product-ads/unified/wrong_store_product": {
      status: 404,
      json: { code: "PRODUCT_NOT_FOUND", message: "Product not found for this store." },
    },
  });

  await page.goto("/app/intelligence/product-ads/wrong_store_product?provider=ALL&days=30");
  await expect(page.getByText("Product evidence could not be loaded.", { exact: true })).toBeVisible();
  await expect(page.getByText(/Product not found for this store/)).toBeVisible();
});

test("custom from/to lifecycle mutation sends the exact backend-issued opaque occurrence handle", async ({ page }) => {
  const initialHandle = "opaque|relative|handle|must-not-be-parsed";
  const customHandle = "opaque|ALL|||2026-09-01|2026-09-15||canonical|custom|with|pipes";
  let state = "OPEN";
  let updatedAt: string | null = null;
  const decisionRequests: URL[] = [];
  const writes: Array<{ occurrenceKey: string; state: string }> = [];

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { json: advertisingOverview },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      const url = new URL(request.url());
      decisionRequests.push(url);
      const isCustom = url.searchParams.get("from") === "2026-09-01" && url.searchParams.get("to") === "2026-09-15";
      const window = isCustom ? {
        current: { from: "2026-09-01", to: "2026-09-15" },
        comparison: { from: "2026-08-17", to: "2026-08-31" },
        days: 15,
      } : currentWindow;
      return { json: decisions([recommendation(isCustom ? customHandle : initialHandle, state, updatedAt)], window) };
    },
    "PATCH /v1/stores/store_test_1/intelligence/recommendations/lifecycle": (request) => {
      const body = request.postDataJSON() as { occurrenceKey: string; state: string };
      writes.push(body);
      state = body.state;
      updatedAt = "2026-09-24T12:30:00.000Z";
      return { json: { occurrenceKey: body.occurrenceKey, state: body.state, reviewedAt: updatedAt, dismissedAt: null, resolvedAt: null, reopenedAt: null, updatedAt } };
    },
  });

  await page.goto("/app/intelligence?provider=ALL");
  await page.getByLabel("Analytics period").selectOption("CUSTOM");
  const custom = page.getByRole("group", { name: "Custom analytics date range" });
  await custom.getByLabel("From").fill("2026-09-01");
  await custom.getByLabel("To").fill("2026-09-15");
  await custom.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("from")).toBe("2026-09-01");
  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("to")).toBe("2026-09-15");
  expect(decisionRequests.at(-1)?.searchParams.has("days")).toBe(false);

  await expect(page.getByText("Custom-window decision", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0]).toEqual({ occurrenceKey: customHandle, state: "REVIEWED" });
});
