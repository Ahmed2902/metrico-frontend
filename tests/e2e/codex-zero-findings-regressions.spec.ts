import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture, unifiedRecommendationFixture } from "./helpers/unified-intelligence";

const canonicalMetaAccountTwo = "22222222-2222-4222-8222-222222222222";

const metaWindow = {
  days: 30,
  current: { from: "2026-08-27", to: "2026-09-25" },
  comparison: { from: "2026-07-28", to: "2026-08-26" },
};

const metaMetrics = {
  spend: 100,
  impressions: 10_000,
  clicks: 250,
  purchases: 8,
  purchaseValue: 400,
  providerRoas: 4,
  cpa: 12.5,
  ctr: 0.025,
  cpc: 0.4,
  cpm: 10,
  averageDailyFrequency: null,
};

const metaReport = {
  window: metaWindow,
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 2,
  entityCounts: { campaigns: 1, ads: 2 },
  lastInsightsSyncedAt: "2026-09-25T08:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [{
    currency: "USD",
    current: metaMetrics,
    comparison: metaMetrics,
    change: Object.fromEntries(Object.keys(metaMetrics).map((key) => [key, 0])),
  }],
};

const metaStatus = {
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
    lastSyncedAt: "2026-09-25T08:00:00.000Z",
  },
  adAccounts: [
    { metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" },
    { metaAccountId: "act_2", name: "Meta Secondary", status: "ACTIVE", currency: "USD" },
  ],
  catalogs: [],
};

const unifiedMetaOverview = {
  ...unifiedOverviewFixture,
  filters: { provider: "META", accountId: null, currency: null },
  accounts: [
    { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" },
    { id: canonicalMetaAccountTwo, provider: "META", providerEntityId: "act_2", name: "Meta Secondary", currency: "USD" },
  ],
  counts: { ...unifiedOverviewFixture.counts, accounts: 2 },
};

const collectionWindow = {
  days: 30,
  current: { from: "2026-08-27", to: "2026-09-25" },
  comparison: { from: "2026-07-28", to: "2026-08-26" },
};

const collectionMetrics = {
  orderCount: 4,
  soldUnits: 6,
  refundedUnits: 0,
  netUnits: 6,
  productRevenue: 360,
  refunds: 0,
  netProductRevenue: 360,
};

const collectionList = {
  window: collectionWindow,
  currency: "USD",
  methodology: "SHOPIFY_ORDER_COHORT_WITH_CURRENT_COLLECTION_MEMBERSHIP",
  membershipSnapshot: "CURRENT",
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
  items: [{
    collection: {
      id: "collection-1",
      shopifyCollectionId: "gid://shopify/Collection/1",
      title: "Fall winners",
      handle: "fall-winners",
      imageUrl: null,
      productCount: 51,
    },
    current: collectionMetrics,
    comparison: collectionMetrics,
    change: { orderCount: 0, soldUnits: 0, refundedUnits: 0, netUnits: 0, productRevenue: 0, refunds: 0, netProductRevenue: 0 },
  }],
};

const collectionMembership = {
  collection: {
    id: "collection-1",
    shopifyCollectionId: "gid://shopify/Collection/1",
    title: "Fall winners",
    handle: "fall-winners",
    descriptionHtml: "<p>Fall winners</p>",
    imageUrl: null,
    sortOrder: "MANUAL",
    shopifyUpdatedAt: "2026-09-25T08:00:00.000Z",
    productCount: 51,
  },
  membershipSnapshot: "CURRENT",
  pagination: { page: 1, limit: 50, total: 51, totalPages: 2 },
  products: [
    { position: 1, id: "product-1", shopifyProductId: "gid://shopify/Product/1", title: "Classic hoodie", handle: "classic-hoodie", productType: "Hoodie", vendor: "Metrico", status: "ACTIVE", totalInventory: 12, tracksInventory: true, publishedAt: "2026-09-01T00:00:00.000Z" },
    { position: 2, id: "product-2", shopifyProductId: "gid://shopify/Product/2", title: "Everyday tee", handle: "everyday-tee", productType: "T-shirt", vendor: "Metrico", status: "ACTIVE", totalInventory: 3, tracksInventory: true, publishedAt: "2026-09-01T00:00:00.000Z" },
  ],
};

const collectionPerformance = {
  window: collectionWindow,
  currency: "USD",
  membershipSnapshot: "CURRENT",
  collection: { id: "collection-1", title: "Fall winners" },
  current: collectionMetrics,
  comparison: collectionMetrics,
  change: { orderCount: 0, soldUnits: 0, refundedUnits: 0, netUnits: 0, productRevenue: 0, refunds: 0, netProductRevenue: 0 },
  daily: [],
  topProducts: [],
};

test("Meta account selector translates provider account IDs to canonical unified scope", async ({ page }) => {
  const unifiedRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": { json: metaReport },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/campaigns": { json: { window: metaWindow, pagination: { page: 1, limit: 8, total: 0, totalPages: 0 }, items: [] } },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": (request) => {
      unifiedRequests.push(new URL(request.url()));
      return { json: unifiedMetaOverview };
    },
  });

  await page.goto("/app/ads?provider=META&days=7");
  await expect(page.getByLabel("Advertising account")).toBeVisible();
  await page.getByLabel("Advertising account").selectOption(canonicalMetaAccountTwo);

  await expect(page).toHaveURL(new RegExp(`accountId=${canonicalMetaAccountTwo}`));
  await expect(page).not.toHaveURL(/accountId=act_2/);
  await expect.poll(() => unifiedRequests.some((url) => url.searchParams.get("accountId") === canonicalMetaAccountTwo)).toBe(true);

  const marketingViews = page.getByRole("navigation", { name: "Marketing views" });
  const campaignsHref = await marketingViews.getByRole("link", { name: "Campaigns", exact: true }).getAttribute("href");
  const campaignsUrl = new URL(campaignsHref!, "http://stride.test");
  expect(campaignsUrl.searchParams.get("accountId")).toBe(canonicalMetaAccountTwo);
  expect(campaignsUrl.searchParams.get("days")).toBe("7");
});

test("collection quick view uses period-scoped active decisions and labels bounded inventory truthfully", async ({ page }) => {
  const decisionRequests: URL[] = [];
  const active = unifiedRecommendationFixture({
    entityType: "COLLECTION",
    entityId: "collection-1",
    entityName: "Fall winners",
    title: "Active collection action",
    occurrenceKey: "occ_collection_active",
    lifecycleState: "OPEN",
  });
  const resolved = unifiedRecommendationFixture({
    entityType: "COLLECTION",
    entityId: "collection-1",
    entityName: "Fall winners",
    title: "Resolved collection action",
    occurrenceKey: "occ_collection_resolved",
    lifecycleState: "RESOLVED",
  });

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/collections": { json: collectionList },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1": { json: collectionMembership },
    "GET /v1/stores/store_test_1/analytics/collections/collection-1/performance": { json: collectionPerformance },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionRequests.push(new URL(request.url()));
      return { json: unifiedDecisionResponse([active, resolved]) };
    },
  });

  await page.goto("/app/collections");
  await page.getByLabel("Analytics period").selectOption("LAST_7");
  await page.getByRole("button", { name: "Fall winners" }).click();

  const drawer = page.getByRole("dialog", { name: "Fall winners" });
  await expect(drawer).toBeVisible();
  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("days")).toBe("7");
  await expect.poll(() => decisionRequests.at(-1)?.searchParams.get("provider")).toBe("ALL");
  await expect(drawer.getByText("Active collection action", { exact: true })).toBeVisible();
  await expect(drawer.getByText("Resolved collection action", { exact: true })).toHaveCount(0);
  await expect(drawer.getByRole("heading", { name: "Lowest stock on loaded membership page", exact: true })).toBeVisible();
  await expect(drawer.getByText(/first 50 current members; it is not a collection-wide ranking/i)).toBeVisible();

  const decisionsHref = await drawer.getByRole("link", { name: "All decisions →" }).getAttribute("href");
  const decisionsUrl = new URL(decisionsHref!, "http://stride.test");
  expect(decisionsUrl.searchParams.get("provider")).toBe("ALL");
  expect(decisionsUrl.searchParams.get("days")).toBe("7");
});
