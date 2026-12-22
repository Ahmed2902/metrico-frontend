import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";
import { startLive } from "./helpers/live";

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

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

