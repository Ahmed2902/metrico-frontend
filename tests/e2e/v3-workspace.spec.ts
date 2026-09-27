import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const commerce = {
  orders: 90,
  units: 130,
  orderValue: 13_000,
  refunds: 500,
  netOrderValue: 12_500,
  discounts: 300,
  aov: 138.89,
  newOrders: 60,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const comparisonCommerce = {
  orders: 80,
  units: 112,
  orderValue: 10_400,
  refunds: 400,
  netOrderValue: 10_000,
  discounts: 240,
  aov: 125,
  newOrders: 50,
  returningOrders: 25,
  unknownCustomerOrders: 5,
};
const commerceChange = {
  orders: 0.125,
  units: 0.161,
  orderValue: 0.25,
  refunds: 0.25,
  netOrderValue: 0.25,
  discounts: 0.25,
  aov: 0.111,
  newOrders: 0.2,
  returningOrders: 0,
  unknownCustomerOrders: 0,
};
const meta = { spend: 2_500, impressions: 100_000 };

const customerSegment = (current: typeof commerce, comparison: typeof commerce, change: typeof commerceChange) => ({
  current,
  comparison,
  change,
});

const dashboard = {
  overview: {
    window: {
      days: 30,
      current: { from: "2026-08-22", to: "2026-09-20" },
      comparison: { from: "2026-07-23", to: "2026-08-21" },
    },
    currency: "USD",
    commerce: {
      current: commerce,
      comparison: comparisonCommerce,
      change: commerceChange,
    },
    profitability: {
      current: { contributionAfterAds: 5_000, costCoverage: 0.95 },
      comparison: { contributionAfterAds: 3_900, costCoverage: 0.9 },
      change: { contributionAfterAds: 0.282 },
      sameCurrencyAdSpendAvailable: true,
      excludedMetaCurrencies: [],
    },
    advertising: [{
      currency: "USD",
      current: meta,
      comparison: { spend: 2_000, impressions: 90_000 },
      change: { spend: 0.25 },
    }],
    blended: {
      current: { mer: 5, metaSpend: 2_500 },
      comparison: { mer: 5, metaSpend: 2_000 },
      change: { mer: 0, metaSpend: 0.25 },
      sameCurrencySpendAvailable: true,
    },
    availability: {
      shopify: {
        connected: true,
        lastStoreSyncedAt: "2026-09-20T09:00:00.000Z",
        orderHistory: { syncReady: true },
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
          title: "Campaign efficiency weakened",
          suggestedAction: "Review the campaign.",
          decisionAction: "REDUCE",
          decisionMessage: "Cap further spend while you investigate.",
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
          available: 12,
          incoming: 0,
          unitsSoldInWindow: 45,
          unitsPerDay: 1.5,
          daysCover: 8,
        }],
      },
    },
    recentOrders: { available: false, data: null },
    performance: {
      available: true,
      data: {
        points: [
          { date: "2026-09-18", commerce: { netOrderValue: 380, refunds: 12, orders: 28, units: 39 }, advertising: { spend: 80 }, blended: { mer: 4.75 } },
          { date: "2026-09-19", commerce: { netOrderValue: 450, refunds: 8, orders: 31, units: 45 }, advertising: { spend: 90 }, blended: { mer: 5 } },
          { date: "2026-09-20", commerce: { netOrderValue: 520, refunds: 10, orders: 35, units: 51 }, advertising: { spend: 105 }, blended: { mer: 4.95 } },
        ],
      },
    },
    topProducts: {
      available: true,
      data: [
        { product: { id: "product_1", title: "Hero Product" }, orderCount: 40, netUnits: 52, netRevenue: 6_800 },
        { product: { id: "product_2", title: "Runner-up Product" }, orderCount: 22, netUnits: 28, netRevenue: 3_400 },
      ],
    },
    customers: {
      available: true,
      data: {
        window: {
          days: 30,
          current: { from: "2026-08-22", to: "2026-09-20" },
          comparison: { from: "2026-07-23", to: "2026-08-21" },
        },
        currency: "USD",
        methodology: "SHOPIFY_CUSTOMER_ORDER_CLASSIFICATION",
        coverage: { current: 85 / 90, comparison: 75 / 80 },
        total: customerSegment(commerce, comparisonCommerce, commerceChange),
        segments: {
          new: customerSegment(
            { ...commerce, orders: 60, units: 84, netOrderValue: 8_100, aov: 135 },
            { ...comparisonCommerce, orders: 50, units: 70, netOrderValue: 6_400, aov: 128 },
            { ...commerceChange, orders: 0.2, units: 0.2, netOrderValue: 0.266, aov: 0.055 },
          ),
          returning: customerSegment(
            { ...commerce, orders: 25, units: 40, netOrderValue: 3_900, aov: 156 },
            { ...comparisonCommerce, orders: 25, units: 37, netOrderValue: 3_200, aov: 128 },
            { ...commerceChange, orders: 0, units: 0.081, netOrderValue: 0.219, aov: 0.219 },
          ),
          unknown: customerSegment(
            { ...commerce, orders: 5, units: 6, netOrderValue: 500, aov: 100 },
            { ...comparisonCommerce, orders: 5, units: 5, netOrderValue: 400, aov: 80 },
            { ...commerceChange, orders: 0, units: 0.2, netOrderValue: 0.25, aov: 0.25 },
          ),
        },
      },
    },
    acquisitionSources: {
      available: true,
      data: {
        methodology: "FIRST_TOUCH_PAID_PLATFORM",
        items: [
          { platform: "FACEBOOK", currentSessions: 2_600, comparisonSessions: 2_200, change: 0.1818 },
          { platform: "GOOGLE", currentSessions: 2_100, comparisonSessions: 1_900, change: 0.1053 },
          { platform: "INSTAGRAM", currentSessions: 1_600, comparisonSessions: 1_500, change: 0.0667 },
          { platform: "META", currentSessions: 300, comparisonSessions: 250, change: 0.2 },
        ],
      },
    },
  },
};

function unifiedHome(available = true) {
  return {
    schemaVersion: "2.0",
    truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
    filters: { provider: "ALL", accountId: null, currency: null },
    window: dashboard.overview.window,
    accounts: [{ id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" }],
    counts: { accounts: 1 },
    providerEvidence: [{
      provider: "META",
      currency: "USD",
      accountIds: ["11111111-1111-4111-8111-111111111111"],
      current: { evidenceAvailable: available, sourceRows: available ? 1 : 0, spend: available ? 2_500 : null, impressions: available ? 100_000 : null, clicks: available ? 2_000 : null, ctr: available ? 0.02 : null, cpc: available ? 1.25 : null, cpm: available ? 25 : null, providerConversions: available ? 23.42 : null, providerConversionValue: available ? 5_500 : null, providerRoas: available ? 2.2 : null, reach: null },
      comparison: { evidenceAvailable: true, sourceRows: 1, spend: 2_000, impressions: 90_000, clicks: 1_800, ctr: 0.02, cpc: 1.111, cpm: 22.22, providerConversions: 20, providerConversionValue: 5_000, providerRoas: 2.5, reach: null },
      change: { spend: 0.25, impressions: 0.111, clicks: 0.111, ctr: 0, cpc: 0.125, cpm: 0.125, providerConversions: 0.171, providerConversionValue: 0.1, providerRoas: -0.12, reach: null },
      absoluteChange: {},
    }],
    accountEvidence: [],
    commerce: { current: { netOrderValue: 12_500 }, comparison: { netOrderValue: 10_000 }, change: { netOrderValue: 0.25 } },
    blendedEconomics: {
      currency: "USD",
      current: { compatiblePaidSpend: available ? 2_500 : null, mer: available ? 5 : null, adSpendRatio: available ? 0.2 : null, contributionBeforeAdvertising: 7_500, contributionAfterAdvertising: available ? 5_000 : null, evidenceAvailable: available, missingAccountIds: available ? [] : ["11111111-1111-4111-8111-111111111111"] },
      comparison: { compatiblePaidSpend: 2_000, mer: 5, adSpendRatio: 0.2, contributionBeforeAdvertising: 5_900, contributionAfterAdvertising: 3_900, evidenceAvailable: true, missingAccountIds: [] },
      change: { compatiblePaidSpend: available ? 0.25 : null, mer: available ? 0 : null, adSpendRatio: available ? 0 : null, contributionBeforeAdvertising: 0.271, contributionAfterAdvertising: available ? 0.282 : null },
      limitations: available ? [] : ["Required selected-account paid-media evidence is incomplete."],
    },
    dataQuality: { confidence: available ? "HIGH" : "LOW", items: available ? [] : [{ code: "CURRENCY_MISMATCH", status: "BLOCKED", surface: "PAID_MEDIA", message: "USD paid-media evidence is unavailable for the selected scope.", provider: "META", accountId: "11111111-1111-4111-8111-111111111111" }] },
    capabilities: { reach: { available: false, reason: "Period reach is unavailable." }, providerAttribution: { canSumAsUniqueRevenue: false, reason: "Provider attribution is not Shopify revenue." } },
    methodology: {},
  };
}

const unifiedDecisions = {
  schemaVersion: "2.0",
  generatedAt: "2026-09-20T09:00:00.000Z",
  truthModel: { commerce: "SHOPIFY", paidMedia: "PROVIDER_REPORTED_ATTRIBUTION", storefront: "STRIDE_PIXEL_FIRST_PARTY_OBSERVED", intelligence: "STRIDE_DETERMINISTIC_RULES" },
  filters: { provider: "ALL", accountId: null, currency: null },
  window: dashboard.overview.window,
  recommendations: [{
    ruleId: "campaign_efficiency_deterioration",
    ruleVersion: "1",
    category: "CAMPAIGN_EFFICIENCY",
    severity: "HIGH",
    entityType: "CAMPAIGN",
    entityId: "campaign_1",
    externalEntityId: "provider_campaign_1",
    entityName: "Campaign 1",
    title: "Campaign efficiency weakened",
    summary: "Provider efficiency weakened.",
    suggestedAction: "Review the campaign.",
    impactScore: 0.8,
    confidenceScore: 0.8,
    urgencyScore: 0.8,
    evidenceQuality: "HIGH",
    attributionPrecision: "PROVIDER_REPORTED",
    limitations: [],
    evidence: { provider: "META", current: { spend: 2_500, providerRoas: 2.2 }, comparison: { spend: 2_000, providerRoas: 2.5 } },
    priority: 0.8,
    decisionAction: "REDUCE",
    decisionConfidence: "HIGH",
    decisionBasis: "DETERMINISTIC_RULE",
    decisionMessage: "Cap further spend while you investigate.",
    occurrenceKey: "campaign_efficiency_deterioration:campaign_1",
    lifecycleState: "OPEN",
    lifecycleUpdatedAt: "2026-09-20T09:00:00.000Z",
  }],
  confidenceModel: { type: "DETERMINISTIC_ENUM", levels: ["LOW", "MEDIUM", "HIGH"], criteria: { LOW: "limited", MEDIUM: "usable", HIGH: "sufficient" }, rankingCompatibilityWeights: { LOW: 0.35, MEDIUM: 0.65, HIGH: 0.9 }, weightsAreProbabilities: false },
  dataQuality: { confidence: "HIGH", items: [] },
  evaluationBounds: { campaigns: 100, groups: 100, ads: 100, products: 100, truncated: false },
  limitations: [],
};

test("V3 Home prioritizes comparisons, charts, decisions and merchant trust", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisions },
  });

  await page.goto("/app/overview");

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.locator(".v3-metric-card")).toHaveCount(8);

  const revenueCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Net revenue", { exact: true }),
  });
  await expect(revenueCard).toContainText("$12,500.00");
  await expect(revenueCard).toContainText("↑ 25.0%");

  const unitsCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Units sold", { exact: true }) });
  await expect(unitsCard).toContainText("130");
  const aovCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Avg. order value", { exact: true }) });
  await expect(aovCard).toContainText("$138.89");

  const spendCard = page.locator(".v3-metric-card").filter({
    has: page.getByText("Paid spend", { exact: true }),
  });
  await expect(spendCard).toContainText("$2,500.00");
  await expect(spendCard).toContainText("↑ 25.0%");
  await expect(spendCard.locator(".v3-delta-bad")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Revenue & refunds" })).toBeVisible();
  await expect(page.locator(".v3-line-chart")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Provider distribution" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Conversion funnel" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What needs attention" })).toBeVisible();
  await expect(page.getByText("Campaign efficiency weakened", { exact: true })).toBeVisible();
  const sourceCard = page.locator(".v3-chart-card").filter({ has: page.getByRole("heading", { name: "Paid sessions by platform" }) });
  await expect(sourceCard).toBeVisible();
  await expect(sourceCard.getByText("Facebook", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("2,600", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("Instagram", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("1,600", { exact: true })).toBeVisible();
  await expect(sourceCard.getByText("Meta (surface unknown)", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "New vs returning order mix" })).toBeVisible();
  await page.getByText("View customer breakdown", { exact: true }).click();
  await expect(page.getByText("$8,100.00", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top products by net revenue" })).toBeVisible();
  await expect(page.getByText("Runner-up Product", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Products closest to stock pressure" })).toBeVisible();
  await expect(page.getByText("Hero Product", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Can Stride trust the inputs?" })).toBeVisible();
});

test("Home date picker requests presets and explicit custom ranges", async ({ page }) => {
  const requests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": (request) => {
      requests.push(new URL(request.url()));
      return { json: dashboard };
    },
  });

  await page.goto("/app/overview");
  await expect.poll(() => requests.length).toBeGreaterThan(0);

  const period = page.getByLabel("Analytics period");
  await period.selectOption("LAST_14");
  await expect.poll(() => requests.at(-1)?.searchParams.get("days")).toBe("14");

  await period.selectOption("CUSTOM");
  await page.getByLabel("Custom analytics date range").getByLabel("From").fill("2026-08-01");
  await page.getByLabel("Custom analytics date range").getByLabel("To").fill("2026-08-14");
  await page.getByRole("button", { name: "Apply" }).click();

  await expect.poll(() => requests.at(-1)?.searchParams.get("from")).toBe("2026-08-01");
  expect(requests.at(-1)?.searchParams.get("to")).toBe("2026-08-14");
});

test("V3 primary navigation exposes consolidated merchant jobs and Commerce workspace tabs", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");
  const sidebar = page.locator(".app-sidebar");
  for (const job of ["Home", "Commerce", "Analytics", "Marketing", "Intelligence"]) {
    await expect(sidebar.getByRole("link", { name: job, exact: true })).toBeVisible();
  }
  await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).toHaveCount(0);

  await sidebar.getByRole("link", { name: "Commerce", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/products$/);
  await expect(sidebar.getByRole("link", { name: "Collections", exact: true })).toHaveCount(0);

  const commerceViews = page.getByRole("navigation", { name: "Commerce views" });
  for (const view of ["Products", "Collections", "Inventory", "Orders", "Locations"]) {
    await expect(commerceViews.getByRole("link", { name: view, exact: true })).toBeVisible();
  }
  await expect(commerceViews.getByRole("link", { name: "Products", exact: true })).toHaveAttribute("aria-current", "page");
});

test("V3 mobile shell keeps the stacked sidebar full width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
  });

  await page.goto("/app/overview");
  const sidebarBox = await page.locator(".app-sidebar").boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(sidebarBox!.width).toBeGreaterThanOrEqual(380);
});

test("Home reference layout preserves themes, funnel values and responsive bounds", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat/i.test(message.text())) errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, pixelInstallation: { status: "ACTIVE" } }] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(true) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: unifiedDecisions },
    "GET /v1/stores/store_test_1/pixel/analytics/overview": { json: {
      current: { sessions: 1000, productViewSessions: 700, addToCartSessions: 180, checkoutStartSessions: 100, linkedPurchaseSessions: 40, linkedPurchaseRate: 0.04 },
      understanding: { current: { checkoutAbandonmentRate: 0.6 } },
    } },
  });
  await page.goto("/app/overview");
  await expect(page.locator(".home-session-step")).toHaveCount(5);
  await expect(page.locator(".home-session-step").last()).toContainText("4%");
  await expect(page.locator(".home-session-step").last()).toContainText("40");

  for (const theme of ["light", "dark"] as const) {
    if (theme === "dark") await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-stride-theme", theme);
    await expect(page.locator(".home-kpi-grid .v3-metric-card").first()).toHaveCSS("background-color", theme === "dark" ? "rgb(36, 37, 34)" : "rgb(255, 255, 255)");
    await page.locator(".brand-lockup").evaluate((image) => (image as HTMLImageElement).decode());
    await page.screenshot({ path: testInfo.outputPath(`home-${theme}-desktop.png`), fullPage: true });
  }
  await page.reload();
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  await expect(page.locator(".home-session-step")).toHaveCount(5);

  for (const width of [1280, 1024, 899, 821, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const chart = await page.locator(".home-revenue-card").boundingBox();
    const funnel = await page.locator(".home-funnel-card").boundingBox();
    expect(chart).not.toBeNull();
    expect(funnel).not.toBeNull();
    if (width >= 768) expect(Math.abs(chart!.y - funnel!.y)).toBeLessThan(2);
    else expect(funnel!.y).toBeGreaterThan(chart!.y + chart!.height);
    if (width < 900) expect((await page.locator(".app-sidebar").boundingBox())!.height).toBeLessThan(230);
  }
  await page.screenshot({ path: testInfo.outputPath("home-dark-mobile.png"), fullPage: true });
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.screenshot({ path: testInfo.outputPath("home-light-mobile.png"), fullPage: true });
  expect(errors).toEqual([]);
});

test("V3 Home fails closed when same-currency paid-media evidence is unavailable", async ({ page }) => {
  const foreignCurrencyDashboard = structuredClone(dashboard);
  foreignCurrencyDashboard.overview.advertising = [{
    currency: "EUR",
    current: { spend: 1_900, impressions: 88_000 },
    comparison: { spend: 1_700, impressions: 82_000 },
    change: { spend: 0.118 },
  }];

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: foreignCurrencyDashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { json: unifiedHome(false) },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { json: { ...unifiedDecisions, dataQuality: { confidence: "LOW", items: [] } } },
  });

  await page.goto("/app/overview");
  const spendCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  await expect(spendCard).toContainText("Unavailable");
  await expect(spendCard).toContainText("Missing or unknown-currency evidence is not treated as zero");
  await expect(spendCard).not.toContainText("€");
  const contributionCard = page.locator(".v3-metric-card").filter({ has: page.getByText("Contribution after advertising", { exact: true }) });
  await expect(contributionCard).toContainText("Unavailable");
  await expect(contributionCard).toContainText("Unavailable when required paid-media or cost evidence is incomplete");
});

test("V3 advertising preserves fractional Meta attributed purchases", async ({ page }) => {
  const current = {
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
  const comparison = {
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
  const change = {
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
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": {
      json: {
        window: dashboard.overview.window,
        connection: { connected: true, status: "ACTIVE", configured: true },
        selectedAdAccounts: 1,
        entityCounts: { campaigns: 4, ads: 18 },
        lastInsightsSyncedAt: "2026-09-20T09:00:00.000Z",
        attributionSettings: ["7d_click_1d_view"],
        currencies: [{ currency: "USD", current, comparison, change }],
      },
    },
  });

  await page.goto("/app/ads");
  const funnel = page.locator(".v3-chart-card").filter({ has: page.getByRole("heading", { name: "Delivery → attributed purchase" }) });
  await expect(funnel.getByText("23.42", { exact: true })).toBeVisible();
});
