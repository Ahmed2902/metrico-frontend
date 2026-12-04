import { expect, test } from "@playwright/test";
import { installSignedInApiMock, openWorkspaceNavigation } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";

const performance = {
  contractVersion: 1,
  range: { from: "2026-11-04", to: "2026-12-03", timezone: "America/New_York" },
  currency: "USD",
  orders: { total: 4, demandEligible: 3, demandUnknown: 1, excludedTest: 0, otherCurrency: 1 },
  revenue: {
    byState: {
      ASSUMED: { orders: 3, amount: 300, unknownAmountOrders: 0 },
      UNKNOWN: { orders: 1, amount: 0, unknownAmountOrders: 1 },
    },
    expected: { amount: 300, unknownAmountOrders: 0 },
  },
  series: {
    event: [],
    cohort: [
      { date: "2026-11-10", byState: { ASSUMED: { orders: 2, amount: 200, unknownAmountOrders: 0 } }, expectedAmount: 200, expectedUnknownAmountOrders: 0 },
      { date: "2026-11-11", byState: { ASSUMED: { orders: 1, amount: 100, unknownAmountOrders: 0 } }, expectedAmount: 100, expectedUnknownAmountOrders: 0 },
    ],
  },
};

const syncHealth = {
  day: "2026-12-03",
  integrations: [
    { provider: "SHOPIFY", connectionStatus: "ACTIVE", freshness: "STALE", lastSuccessAt: "2026-12-01T10:00:00.000Z", suppressRecommendations: true, bytesToday: 4096, alerts: ["STALE"] },
  ],
  supabase: { status: "UNKNOWN", databaseBytes: null, storageBytes: null, egressBytes: null, reason: "NO_OFFICIAL_TELEMETRY" },
  alertCount: 1,
};

const flags = (on: boolean) => ({ json: { flags: { "canonical-finance-read": on } } });

test("flag on: sidebar link and Business performance show Assumed revenue, Unknown and sync health", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${scope}/feature-flags`]: flags(true),
    [`GET ${scope}/business-performance`]: { json: performance },
    [`GET ${scope}/sync-health`]: { json: syncHealth },
  });
  await page.goto("/app/business-performance");
  const root = page.getByTestId("business-performance");
  await expect(root.getByText("Expected revenue", { exact: true }).first()).toBeVisible();
  await expect(root.getByText("$300.00").first()).toBeVisible();
  await expect(root.getByText(/other currency/)).toBeVisible();
  await expect(root.getByText(/Assumed from Shopify order dates/).first()).toBeVisible();
  // A state whose amounts are all missing reads Unknown, never $0.
  const unknownRow = root.locator('tr[data-state="UNKNOWN"]');
  await expect(unknownRow).toContainText("Unknown");
  await expect(unknownRow).not.toContainText("$0");
  const health = page.getByTestId("sync-health");
  await expect(health).toContainText("Shopify");
  await expect(health).toContainText("Data is more than 26 hours old");
  await expect(health).toContainText("Database and storage usage: Unknown");
  await openWorkspaceNavigation(page);
  await expect(page.getByRole("link", { name: "Business performance" }).first()).toBeVisible();
});

test("period buttons request the chosen number of days", async ({ page }) => {
  const days: string[] = [];
  await installSignedInApiMock(page, {
    [`GET ${scope}/feature-flags`]: flags(true),
    [`GET ${scope}/business-performance`]: (request) => {
      days.push(new URL(request.url()).searchParams.get("days") ?? "");
      return { json: performance };
    },
    [`GET ${scope}/sync-health`]: { json: syncHealth },
  });
  await page.goto("/app/business-performance");
  await expect(page.getByTestId("business-performance").getByText("Expected revenue").first()).toBeVisible();
  await page.getByRole("button", { name: "7 days" }).click();
  await expect.poll(() => days).toContain("7");
});

test("flag off: the API says not enabled, so a calm message shows and the sidebar has no link", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${scope}/feature-flags`]: flags(false),
    [`GET ${scope}/business-performance`]: { status: 404, json: { message: "Business performance is not enabled for this store", code: "NOT_ENABLED" } },
  });
  await page.goto("/app/business-performance");
  await expect(page.getByText("Business Performance is not enabled for this store yet.")).toBeVisible();
  await expect(page.getByTestId("sync-health")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Business performance" })).toHaveCount(0);
});

test("API errors can be retried", async ({ page }) => {
  let calls = 0;
  await installSignedInApiMock(page, {
    [`GET ${scope}/feature-flags`]: flags(true),
    [`GET ${scope}/business-performance`]: () => (++calls === 1 ? { status: 500, json: { message: "boom", code: "INTERNAL" } } : { json: performance }),
    [`GET ${scope}/sync-health`]: { json: syncHealth },
  });
  await page.goto("/app/business-performance");
  await expect(page.getByText("Business Performance could not be loaded.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("business-performance").getByText("$300.00").first()).toBeVisible();
});

test("Meta beta request card is visible for everyone on Connections", async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${scope}/integrations/tiktok/status`]: { json: { status: "DISCONNECTED", selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [] } },
    [`GET ${scope}/integrations/meta/status`]: { json: { connected: false, configured: false, status: "DISCONNECTED", connection: null, adAccounts: [], catalogs: [] } },
    [`GET ${scope}/integrations/meta/beta-access`]: { json: { mode: "manual_beta", request: { status: "PENDING", facebookId: "100012345678901", message: "Your request was sent.", submittedAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-02T00:00:00.000Z" } } },
  });
  await page.goto("/app/integrations");
  const card = page.getByTestId("meta-beta-access");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Pending");
  // Connect Meta stays available while pending, and so does sending another ID to switch accounts.
  await expect(page.getByRole("button", { name: "Connect Meta", exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Send another request" })).toBeVisible();
});
