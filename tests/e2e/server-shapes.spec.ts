import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { money } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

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

const deliveryRoutes = () => {
  const outcomes = {
    range: { from: "2026-11-23", to: "2026-12-22", timezone: "UTC" }, courierConnectedSince: null, truncated: false, unmatchedShipments: 0, orders: 180, final: 157, delivered: 138, returnedToOrigin: 18, returnedAfterDelivery: 0,
    funnel: { NO_SHIPMENT: 0, IN_PROGRESS: 23, DELIVERED: 138, PARTIALLY_DELIVERED: 0, RETURNED: 18, FAILED: 0, CANCELLED: 0, UNKNOWN: 1 },
    deliveryRate: { state: "AVAILABLE", value: 0.88, of: 157 }, returnToOriginRate: { state: "AVAILABLE", value: 0.115, of: 157 }, postDeliveryReturnRate: { state: "AVAILABLE", value: 0, of: 138 },
    averageDeliveryDays: { state: "AVAILABLE", value: 3, sample: 20, withoutDates: 0 }, cashAtRisk: { byCurrency: [], shipmentsWithoutAmount: 0, shipmentsWithoutCurrency: 0 }, byRegion: [], byProduct: [],
  };
  return {
    [`GET ${scope}/delivery/overview`]: { json: { range: { from: "2026-11-23", to: "2026-12-22", timezone: "UTC" }, courierMode: "bosta", shopify: { orders: 180, cancelled: 0, refunded: 0, partiallyRefunded: 0, fulfilled: 180, partiallyFulfilled: 0, unfulfilled: 0, other: 0, unknown: 0, timeToFulfil: { state: "DATA_NOT_SYNCED", message: "x" } }, courier: { deliveryRate: outcomes.deliveryRate, refusalRate: { state: "DATA_NOT_SYNCED", message: "x" }, returnToOriginRate: outcomes.returnToOriginRate, averageDeliveryDays: { state: "AVAILABLE", value: 3, sample: 20 }, outcomes } } },
    [`GET ${scope}/shipments/returns`]: { json: { courierConnected: true, label: "x", currency: "EGP", window: { from: "2026-11-23", to: "2026-12-22" }, closedParcels: 158, returned: 22, returnRate: 12.2, previousReturnRate: 15.2, why: [], who: [], cost: { total: 2362.98, knownTotal: 2362.98, perReturn: 107.41, returnsWithBothFees: 22, returns: 22 }, areas: { storeReturnRate: 12.2, minParcels: 10, hiddenForTooFewParcels: 0, rows: [{ area: "Assiut", parcels: 26, returned: 7, returnRate: 26.9, previousReturnRate: 20, vsStore: 14.7 }] }, drivers: { state: "NOT_AVAILABLE", reason: "x" }, mayBeIncomplete: false } },
    [`GET ${scope}/shipments/right-now`]: { json: { courierConnected: true, groups: [] } },
    [`GET ${scope}/business-performance/money`]: { json: money({}, true) },
    [`GET ${scope}/costs/payment-fees/gateways`]: { json: { gateways: [] } },
  };
};

test("return rates by area are percents already: 26.9 reads 26.9%, never 2690%", async ({ page }) => {
  await live(page, "/app/orders?tab=delivery", deliveryRoutes());
  await expect(page.getByTestId("delivery-areas")).toContainText("26.9%");
  await expect(page.locator("body")).not.toContainText("2690");
});

test("a role that may not see money still gets the delivery board, without the money", async ({ page }) => {
  const refused = { status: 403, json: { code: "FORBIDDEN", message: "Forbidden" } };
  await live(page, "/app/orders?tab=delivery", { ...deliveryRoutes(), "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } }, [`GET ${scope}/business-performance/money`]: refused, [`GET ${scope}/costs/payment-fees/gateways`]: refused });
  await expect(page.getByTestId("delivery-areas")).toContainText("26.9%");
  await expect(page.getByTestId("delivery-pay")).toHaveText("Not available for your role");
  await expect(page.getByTestId("delivery-board").getByTestId("delivery-cash")).toContainText("Not available for your role");
  await expect(page.getByTestId("delivery-board").getByTestId("delivery-cash")).not.toContainText("EGP");
  await expect(page.getByText("Could not load the delivery summary")).toHaveCount(0);
});

test("Delivery opens for a Viewer when the server sends no cash block at all", async ({ page }) => {
  const refused = { status: 403, json: { code: "FORBIDDEN", message: "Forbidden" } };
  const base = deliveryRoutes() as Record<string, { json: Record<string, unknown> }>;
  const overview = structuredClone(base[`GET ${scope}/delivery/overview`]) as { json: { courier: { outcomes: { cashAtRisk: unknown } } } };
  overview.json.courier.outcomes.cashAtRisk = null;
  const groups = [{ group: "OUT_FOR_DELIVERY", label: "Out for delivery", hint: "With a driver today.", count: 4, oldestDays: 0, olderThanLimit: 0, olderThanDays: 2, cashToCollect: null }];
  await live(page, "/app/orders?tab=delivery", {
    ...base, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } }, [`GET ${scope}/delivery/overview`]: overview,
    [`GET ${scope}/shipments/right-now`]: { json: { courierConnected: true, checkedAt: "2026-12-22T10:00:00Z", basis: "COURIER", groups, open: 4, mayBeIncomplete: false } },
    [`GET ${scope}/business-performance/money`]: refused, [`GET ${scope}/costs/payment-fees/gateways`]: refused,
  });
  await expect(page.getByTestId("delivery-areas")).toContainText("26.9%");
  await expect(page.getByText("Out for delivery").first()).toBeVisible();
  await expect(page.getByText(/could not be shown/)).toHaveCount(0);
});

/* The server takes money out of a Viewer's answers: a money block is null, and an older server sends dates as {}. The pages still open. */
const viewer = { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } };

test("Connections opens for a Viewer when the dates cannot be read", async ({ page }) => {
  const run = (id: string) => ({ id, provider: "SHOPIFY", resourceType: "OrdersRefunds", mode: "INITIAL", status: "SUCCEEDED", recordsRead: 30, recordsWritten: 30, startedAt: null, finishedAt: {}, createdAt: {}, lastError: null });
  await live(page, "/app/integrations", { ...viewer, [`GET ${scope}/integrations/sync-runs`]: { json: { syncRuns: [run("a"), run("b")] } } });
  await expect(page.locator(".report-table tbody tr")).toHaveCount(2);
  await expect(page.locator("body")).not.toContainText("Invalid Date");
});

test("Home opens for a Viewer, with money not available instead of an error", async ({ page }) => {
  const refused = { status: 403, json: { error: { code: "FORBIDDEN", message: "Insufficient store permissions" } } };
  const finding = { kind: "FINDING", id: "f1", area: "INVENTORY", ruleId: "inventory_reorder_now", category: "x", severity: "WARNING", subject: { type: "VARIANT", id: null, name: "Linen shirt" }, title: "Time to reorder", why: "40 units left.", impact: null, confidence: { level: "HIGH", score: 90, limitations: [] }, nextCheck: "x", freshness: { observationStart: "2026-11-23", observationEnd: "2026-12-22", comparisonStart: null, comparisonEnd: null, evaluatedAt: "2026-12-22T10:00:00Z" }, courierMode: "none", firstSeenAt: "2026-12-20T10:00:00Z", lastSeenAt: "2026-12-22T10:00:00Z", status: "NEW", resolvedAt: null, seasonIds: [], rank: { impactScore: 0, boost: 0, score: 1, reasons: [] }, evidenceCount: 1 };
  await live(page, "/app/overview", { ...viewer, [`GET ${scope}/business-performance/money`]: refused, [`GET ${scope}/business-performance/overview`]: refused, [`GET ${scope}/findings`]: { json: { page: 1, pageSize: 50, total: 1, items: [finding], counts: { NEW: 1, SEEN: 0, DONE: 0, DISMISSED: 0, SNOOZED: 0, RESOLVED: 0 }, courierMode: "none", context: { goals: null, rules: [], seasons: [] } } } });
  await expect(page.getByTestId("restricted-state").first()).toContainText("Not available for your role");
  await expect(page.getByText(/Could not load (Home|the business overview)|could not be shown/)).toHaveCount(0);
});
