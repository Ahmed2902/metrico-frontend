import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { money } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";

/* Shapes the real server sends that once broke a page or showed a wrong figure. Each answer below is copied in form from the running backend. */
const scope = "/v1/stores/store_test_1";
const ORDER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
async function live(page: Page, url: string, routes: Record<string, unknown>) {
  await setupApproved(page, routes as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto(url);
}

test("Connections opens when a sync run has no start time", async ({ page }) => {
  const run = (id: string, startedAt: string | null, finishedAt: string | null) => ({ id, provider: "SHOPIFY", resourceType: "OrdersRefunds", mode: "INITIAL", status: "SUCCEEDED", recordsRead: 30, recordsWritten: 30, startedAt, finishedAt, lastError: null });
  await live(page, "/app/integrations", { [`GET ${scope}/integrations/sync-runs`]: { json: { syncRuns: [run("a", null, "2026-12-18T10:00:00.000Z"), run("b", null, null), run("c", "2026-12-17T10:00:00.000Z", "2026-12-17T10:05:00.000Z")] } } });
  await expect(page.locator(".report-table tbody tr")).toHaveCount(3);
});

test("an order opens when its evidence was recorded without a channel or click ids", async ({ page }) => {
  const version = { version: 1, reason: "INITIAL", computedAt: "2026-12-03T09:00:00Z", supersededAt: null, model: "LAST_NON_DIRECT", modelVersion: 1, lookbackDays: 7, orderPlacedAt: "2026-12-02T12:00:00Z", state: "ATTRIBUTED", channel: "PAID_SOCIAL", provider: "TIKTOK", paid: true, basis: null, winningIndex: 0, touches: [{ provider: "TIKTOK", campaignExternalId: "c", adGroupExternalId: "g", adExternalId: "a" }] };
  await live(page, `/app/orders?orderId=${ORDER}`, { [`GET ${scope}/pixel/orders/${ORDER}/attribution`]: { json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "RECORDED", current: version, versions: [version], providerReported: { included: false, note: "n" }, notes: [] } } });
  await expect(page.getByTestId("attribution-panel").getByTestId("attribution-headline")).toHaveText("Paid social · TikTok · paid");
});

test("Finance names the courier the server says is connected, whatever demo store was last picked", async ({ page }) => {
  await live(page, "/app/money", { [`GET ${scope}/business-performance/money`]: { json: money({}, true) } });
  await expect(page.getByTestId("money-screen")).toBeVisible();
  await expect(page.getByTestId("money-screen")).not.toContainText("no courier connected");
});

test("what to do next shows the amount at stake and says codes as words", async ({ page }) => {
  await live(page, "/app/overview", {
    [`GET ${scope}/business-performance/money`]: { json: { ...money(), metrics: { netRevenue: { value: 100, knownValue: 100, state: "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY_ORDER_LINES", "SHOPIFY_REFUND_LINES"], coverage: null } } } },
    [`GET ${scope}/tracking/attribution`]: { json: { contractVersion: "1", range: { from: "2026-11-23", to: "2026-12-22" }, currency: "EGP", firstParty: { label: "x", model: { name: "LAST_NON_DIRECT", note: "n" }, orders: 180, ordersWithEvidence: 180, coverage: 1, states: { attributed: 180, directOnly: 0, noTouches: 0, noEvidence: 0 }, sources: [{ key: "t", label: "TikTok ads", channel: "PAID_SOCIAL", provider: "TIKTOK", paid: true, orders: 180, revenue: 1, share: 1 }], paths: { state: "AVAILABLE", items: [] } }, platformReported: { label: "x", note: "n", channels: [] }, notes: [] } },
    [`GET ${scope}/advisor/actions`]: { json: { items: [
      { rank: 1, source: "RECOMMENDATION", action: "HOLD", subject: null, why: "Slow stock.", valueAtStake: { low: 109860, high: 109860, expected: 109860, currency: "EGP", state: "PARTIAL" } },
      { rank: 2, source: "RECOMMENDATION", action: "RESTOCK", subject: "Wool scarf", why: "One left.", valueAtStake: { low: 1000, high: 3000, expected: 2000, currency: "EGP", state: "KNOWN" } },
    ] } },
  });
  const next = page.getByTestId("next-actions");
  await expect(next).toContainText("1. Hold");
  await expect(next).toContainText("At stake: EGP 109,860 · Recommendation");
  await expect(next).toContainText("At stake: EGP 1,000 to 3,000");
  // The server's share is a fraction: one source with every order is 100%, not 1%.
  await expect(page.getByTestId("home-channels")).toContainText("100%");
  // Two Shopify sources are one connection.
  await expect(page.getByTestId("home-kpis").getByRole("list", { name: "Sources: Shopify", exact: true }).first()).toBeAttached();
});

test("return rates by area are percents already: 26.9 reads 26.9%, never 2690%", async ({ page }) => {
  const outcomes = { orders: 180, funnel: { NO_SHIPMENT: 0, IN_PROGRESS: 23, DELIVERED: 138, PARTIALLY_DELIVERED: 0, RETURNED: 18, FAILED: 0, CANCELLED: 0, UNKNOWN: 1 }, byProduct: [], byRegion: [], returnToOriginRate: { state: "AVAILABLE", value: 0.115, of: 157 }, deliveryRate: { state: "AVAILABLE", value: 0.88, of: 157 } };
  await live(page, "/app/orders?tab=delivery", {
    [`GET ${scope}/delivery/overview`]: { json: { range: { from: "2026-11-23", to: "2026-12-22", timezone: "UTC" }, courierMode: "bosta", shopify: { orders: 180, cancelled: 0, refunded: 0, partiallyRefunded: 0, fulfilled: 180, partiallyFulfilled: 0, unfulfilled: 0, other: 0, unknown: 0 }, courier: { outcomes } } },
    [`GET ${scope}/shipments/returns`]: { json: { courierConnected: true, label: "x", currency: "EGP", window: { from: "2026-11-23", to: "2026-12-22" }, closedParcels: 158, returned: 22, returnRate: 12.2, previousReturnRate: 15.2, why: [], who: [], cost: { total: 2362.98, knownTotal: 2362.98, perReturn: 107.41, returnsWithBothFees: 22, returns: 22 }, areas: { storeReturnRate: 12.2, minParcels: 10, hiddenForTooFewParcels: 0, rows: [{ area: "Assiut", parcels: 26, returned: 7, returnRate: 26.9, previousReturnRate: 20, vsStore: 14.7 }] }, drivers: { state: "NOT_AVAILABLE", reason: "x" }, mayBeIncomplete: false } },
  });
  await expect(page.getByTestId("delivery-areas")).toContainText("26.9%");
  await expect(page.locator("body")).not.toContainText("2690");
});
