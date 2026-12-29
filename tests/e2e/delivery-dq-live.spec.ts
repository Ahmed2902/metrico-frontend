import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const rate = (value: number | null, of: number, state = value === null ? "NO_FINAL_ORDERS" : "AVAILABLE") => ({ state, value, of });
const group = (key: string, label: string, over: Record<string, unknown> = {}) => ({ key, label, orders: 40, final: 30, delivered: 24, returnedToOrigin: 4, returnedAfterDelivery: 2, deliveryRate: rate(0.8, 30), returnToOriginRate: rate(0.1333, 30), lowSample: false, ...over });
const outcomes = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, courierConnectedSince: "2026-11-01T00:00:00.000Z", truncated: false, unmatchedShipments: 3,
  orders: 120, funnel: { NO_SHIPMENT: 10, IN_PROGRESS: 20, DELIVERED: 60, PARTIALLY_DELIVERED: 2, RETURNED: 8, FAILED: 5, CANCELLED: 10, UNKNOWN: 5 }, final: 75, delivered: 60, returnedToOrigin: 8, returnedAfterDelivery: 3,
  deliveryRate: rate(0.8, 75), returnToOriginRate: rate(0.1067, 75), postDeliveryReturnRate: rate(0.05, 60),
  averageDeliveryDays: { state: "AVAILABLE", value: 3.4, sample: 52, withoutDates: 8 },
  cashAtRisk: { byCurrency: [{ currencyCode: "EGP", amount: 18500 }], shipmentsWithoutAmount: 4, shipmentsWithoutCurrency: 2 },
  byRegion: [group("EG-C", "Cairo"), group("EG-ALX", "Alexandria", { orders: 4, final: 3, lowSample: true }), group("UNKNOWN", "Unknown", { orders: 6, final: 0, delivered: 0, deliveryRate: rate(null, 0), returnToOriginRate: rate(null, 0) })],
  byProduct: [group("p1", "Linen shirt")], ...over,
});
const overview = (courier: boolean, over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, courierMode: courier ? "bosta" : "none",
  shopify: { orders: 130, unfulfilled: 12, partiallyFulfilled: 3, fulfilled: 100, other: 2, unknown: 1, cancelled: 12, refunded: 4, partiallyRefunded: 6, timeToFulfil: { state: "DATA_NOT_SYNCED", message: "Shopify fulfilment times are not collected yet" } },
  courier: courier
    ? { deliveryRate: { state: "AVAILABLE", value: 0.8, sample: 75 }, refusalRate: { state: "DATA_NOT_SYNCED", message: "Bosta does not report refusals separately from other returns, so returns to origin are shown instead" }, returnToOriginRate: { state: "AVAILABLE", value: 0.1067, sample: 75 }, averageDeliveryDays: { state: "AVAILABLE", value: 3.4, sample: 52 }, outcomes: outcomes() }
    : { deliveryRate: { state: "NEEDS_COURIER", message: "Connect a courier to see this" }, refusalRate: { state: "NEEDS_COURIER", message: "Connect a courier to see this" }, returnToOriginRate: { state: "NEEDS_COURIER", message: "Connect a courier to see this" }, averageDeliveryDays: { state: "NEEDS_COURIER", message: "Connect a courier to see this" }, outcomes: null },
  ...over,
});
const lostStuck = { courierConnected: false, note: "Connect a courier to see lost and stuck parcels.", items: [], total: 0 };
const rightNow = { courierConnected: false, checkedAt: "2026-12-06T09:00:00.000Z", basis: "SHOPIFY_FULFILMENT", note: "Connect a courier to see where your parcels are.", shopify: { unfulfilled: 0, partiallyFulfilled: 0 } };
const returnsNone = { courierConnected: false, note: "Connect a courier to see why parcels come back." };
const health = { checkedAt: "2026-12-06T09:00:00.000Z", courierConnected: false, thresholds: {}, items: [], note: "No courier is connected." };

async function openDelivery(page: Page, answer: () => { status?: number; json: unknown }) {
  await setupApproved(page, { [`GET ${scope}/delivery/overview`]: answer, [`GET ${scope}/shipments/health`]: { json: health }, [`GET ${scope}/shipments/lost-stuck`]: { json: lostStuck }, [`GET ${scope}/shipments/right-now`]: { json: rightNow }, [`GET ${scope}/shipments/returns`]: { json: returnsNone }, [`GET ${scope}/integrations/bosta/status`]: { json: { connected: false, status: "NOT_CONNECTED", verification: "UNVERIFIED", verifiedAt: null, connectedAt: null, lastSyncedAt: null, webhook: null } } });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  await expect(page.getByTestId("delivery-live")).toBeVisible();
}

test("with a courier: rates say what they are out of, delivery time its sample, and refusals say why there is no number", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(true) }));
  const c = page.getByTestId("delivery-courier");
  await expect(c).toContainText("75 have a final outcome");
  await expect(c).toContainText("80%");
  await expect(c).toContainText("of 75 orders with a final outcome");
  await expect(c).toContainText("10.7%");
  await expect(c).toContainText("3.4 days");
  await expect(c).toContainText("from 52 delivered orders (8 had no delivery date)");
  await expect(page.getByTestId("refusal-note")).toContainText("Bosta does not report refusals separately");
  await expect(page.getByTestId("time-to-fulfil")).toContainText("Shopify fulfilment times are not collected yet");
  await expect(page.getByTestId("delivery-shopify")).toContainText("100");
});

test("the funnel, cash at risk with what is missing, and the unmatched shipments are shown", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(true) }));
  await expect(page.getByTestId("delivery-funnel").getByRole("list", { name: "Orders by delivery outcome" })).toContainText("On its way");
  await expect(page.getByTestId("delivery-funnel")).toContainText("Returned after delivery");
  const cash = page.getByTestId("delivery-cash");
  await expect(cash).toContainText("EGP 18,500");
  await expect(page.getByTestId("cash-unknown")).toContainText("4 shipments have no cash amount and 2 have no currency");
  await expect(page.getByTestId("cash-unknown")).toContainText("never added together");
  await expect(page.getByTestId("delivery-unmatched")).toContainText("3 shipments");
});

test("regions and products flag few orders as not a signal, and an empty rate is Unknown, never 0%", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(true) }));
  const t = page.getByRole("table", { name: "Delivery by region" });
  await expect(t.getByRole("row", { name: /Cairo/ })).toContainText("80%");
  await expect(t.getByRole("row", { name: /Alexandria/ })).toContainText("few orders, not a signal");
  const unknownRow = t.getByRole("row", { name: /Unknown region/ });
  await expect(unknownRow.locator(".mx-unknown").first()).toHaveAttribute("title", /final outcome/);
  await expect(unknownRow).not.toContainText("0%");
  await expect(page.getByRole("table", { name: "Delivery by product" })).toContainText("Linen shirt");
});

test("refused parcels show their courier fees per product; a parcel with no fee reads at least, and nothing known is Unknown", async ({ page }) => {
  const fees = (byCurrency: { currencyCode: string; amount: number }[], parcelsWithoutFee: number) => ({ refusalFees: { byCurrency, parcelsWithoutFee } });
  const byProduct = [group("p1", "Linen shirt", fees([{ currencyCode: "EGP", amount: 540 }], 0)), group("p2", "Sun hat", fees([{ currencyCode: "EGP", amount: 200 }], 2)), group("p3", "Wool scarf", fees([], 3))];
  await openDelivery(page, () => ({ json: overview(true, { courier: { ...(overview(true).courier as object), outcomes: outcomes({ byProduct }) } }) }));
  await expect(page.getByTestId("refusal-fees-p1")).toHaveText("EGP 540");
  await expect(page.getByTestId("refusal-fees-p2")).toHaveText("At least EGP 200");
  await expect(page.getByTestId("refusal-fees-p3")).toContainText("Unknown");
  await expect(page.getByTestId("refusal-fees-p3")).toHaveAttribute("data-known", "false");
});

test("a server that sends no refusal fees (a viewer) adds no column", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(true, { courier: { ...(overview(true).courier as object), outcomes: outcomes() } }) }));
  await expect(page.getByTestId("delivery-products")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Refusal fees" })).toHaveCount(0);
});

test("with no courier every courier metric is Unknown and a Connect a courier prompt is shown", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(false) }));
  const n = page.getByTestId("delivery-needs-courier");
  await expect(n).toContainText("Connect a courier to see this.");
  await expect(n).toContainText("come from your courier");
  await expect(n.getByRole("link", { name: "Open Bosta in Connections" })).toHaveAttribute("href", "/app/integrations#bosta");
  // The Bosta card itself is on this page, with the no-courier state explained and the connect form.
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  await expect(card.getByTestId("bosta-no-courier")).toContainText("Without a courier, delivery numbers stay Assumed");
  await expect(page.getByTestId("delivery-courier")).toHaveCount(0);
  await expect(page.getByTestId("delivery-shopify")).toContainText("130");
});

test("a courier with no final outcome yet shows Unknown rates, not 0%", async ({ page }) => {
  await openDelivery(page, () => ({ json: overview(true, { courier: { deliveryRate: { state: "COURIER_DATA_PENDING", message: "No orders in this range have a final courier outcome yet" }, refusalRate: { state: "DATA_NOT_SYNCED", message: "Bosta does not report refusals separately" }, returnToOriginRate: { state: "COURIER_DATA_PENDING", message: "n" }, averageDeliveryDays: { state: "COURIER_DATA_PENDING", message: "n" }, outcomes: outcomes({ final: 0, delivered: 0, deliveryRate: rate(null, 0), returnToOriginRate: rate(null, 0), postDeliveryReturnRate: rate(null, 0), averageDeliveryDays: { state: "NO_DELIVERED_ORDERS", value: null, sample: 0, withoutDates: 0 }, cashAtRisk: { byCurrency: [], shipmentsWithoutAmount: 0, shipmentsWithoutCurrency: 0 }, unmatchedShipments: 0 }) } }) }));
  const c = page.getByTestId("delivery-courier");
  await expect(c).toContainText("No order has a final outcome yet");
  await expect(c).not.toContainText("0%");
  await expect(page.getByTestId("delivery-cash")).toContainText("No cash amount is known");
  await expect(page.getByTestId("delivery-unmatched")).toContainText("Every courier shipment in this range is linked");
});

// The Delivery tab also shows cost per delivered order; with nothing delivered it has no figure, so only the delivery panel fails here.
const costless = { range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", courier: { connected: false }, basis: { formula: "f", delivered: "d", deliveredBasis: "ASSUMED", packaging: "p", returnLoss: "r", unknown: "u" }, total: { orders: 0, deliveredOrders: 0, components: {}, knownTotal: 0, value: null, knownValue: null, state: "NO_DELIVERED_ORDERS", missing: [] }, byRegion: [], byProduct: [], comparison: null, dataQuality: [] };

test("a failed delivery load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/delivery/overview`]: () => (fail ? { status: 500, json: { message: "Could not read delivery", code: "INTERNAL" } } : { json: overview(false) }), [`GET ${scope}/shipments/health`]: { json: health }, [`GET ${scope}/shipments/lost-stuck`]: { json: lostStuck }, [`GET ${scope}/shipments/right-now`]: { json: rightNow }, [`GET ${scope}/shipments/returns`]: { json: returnsNone }, [`GET ${scope}/shipments/unmatched`]: { json: { items: [], nextCursor: null, total: 0 } }, [`GET ${scope}/business-performance/cost-per-order`]: { json: costless } });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  await expect(page.getByText("Could not load delivery")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("delivery-live")).toBeVisible();
});

const dqItem = (area: string, code: string, severity: string, over: Record<string, unknown> = {}) => ({ id: `${area}:${code}`, area, code, severity, title: `${code} title`, message: `${code} message`, count: 25, unit: "orders", moneyAffected: null, fix: { label: "Fix it", path: "/app/settings?tab=costs" }, ...over });
const dq = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-06", to: "2026-12-05" }, courierMode: "bosta", overallScore: 62,
  areas: [
    { area: "COSTS", state: "AVAILABLE", reason: null, score: 40, items: 1 }, { area: "PAYMENT_FEES", state: "AVAILABLE", reason: null, score: 100, items: 0 }, { area: "SHIPPING", state: "AVAILABLE", reason: null, score: 80, items: 1 },
    { area: "SYNC", state: "UNAVAILABLE", reason: "Sync health could not be read", score: null, items: 0 }, { area: "FX", state: "AVAILABLE", reason: null, score: 100, items: 0 }, { area: "ADVERTISING", state: "AVAILABLE", reason: null, score: 100, items: 1 }, { area: "DELIVERY", state: "AVAILABLE", reason: null, score: 80, items: 1 }, { area: "REGIONS", state: "AVAILABLE", reason: null, score: 100, items: 0 },
  ],
  items: [
    dqItem("COSTS", "COGS_MISSING", "CRITICAL", { count: 320, unit: "units", moneyAffected: { amount: 4200.5, currencyCode: "EGP" } }),
    dqItem("SHIPPING", "COURIER_FEE_MISSING", "WARNING", { fix: { label: "Review shipments", path: "/app/delivery?tab=health" } }),
    dqItem("DELIVERY", "UNMATCHED", "WARNING", { count: 3, unit: "shipments", fix: { label: "Link shipments", path: "/app/delivery?tab=unmatched" } }),
    dqItem("ADVERTISING", "GOOGLE_ADS_NO_VIDEO_HOOK_HOLD", "INFO", { count: null, unit: null, fix: { label: "Connections", path: "/app/settings?tab=integrations" } }),
  ],
  counts: { critical: 1, warning: 2, info: 1 }, ...over,
});

async function openDq(page: Page, answer: () => { status?: number; json: unknown }, urls: string[] = [], opts: { panel?: boolean } = {}) {
  await setupApproved(page, { [`GET ${scope}/data-quality`]: (r: { url(): string }) => { urls.push(r.url()); return answer(); } });
  await page.goto("/app/reports?tab=quality");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await goLive(page);
  if (opts.panel === false) return;
  await expect(page.getByTestId("data-quality-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("data quality shows the trust score with its formula, the counts and each area", async ({ page }) => {
  const urls: string[] = [];
  await openDq(page, () => ({ json: dq() }), urls);
  await expect.poll(() => urls[0] ?? "").toContain("days=30");
  await expect(page.getByTestId("dq-overall")).toContainText("Trust score: 62");
  await expect(page.getByTestId("dq-overall")).toContainText("7 of 8 areas checked");
  await expect(page.getByTestId("dq-formula")).toContainText("loses 40 for each critical item and 20 for each warning");
  await expect(page.getByTestId("dq-counts")).toContainText("1 critical");
  await expect(page.getByTestId("dq-score-COSTS")).toContainText("40");
  await page.getByLabel("Data quality period").selectOption("90");
  await expect.poll(() => urls.some((u) => u.includes("days=90"))).toBe(true);
});

test("an area that could not be read says Could not check with its reason, never a clean score", async ({ page }) => {
  await openDq(page, () => ({ json: dq() }));
  const a = page.getByTestId("dq-unavailable-SYNC");
  await expect(a).toContainText("Could not check");
  await expect(a).toContainText("Sync health could not be read");
  await expect(page.getByTestId("dq-score-SYNC")).toHaveCount(0);
});

test("items are listed most serious first with counts, money (Unknown unless known) and a fix link to the real route", async ({ page }) => {
  await openDq(page, () => ({ json: dq() }));
  const list = page.getByTestId("dq-items");
  await expect(list.locator("li").first()).toHaveAttribute("data-severity", "CRITICAL");
  const cogs = page.getByTestId("dq-COSTS:COGS_MISSING");
  await expect(cogs).toContainText("320 units");
  await expect(page.getByTestId("dq-money-COSTS:COGS_MISSING")).toContainText("EGP 4,201");
  await expect(cogs.getByRole("link", { name: "Fix it" })).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
  const ship = page.getByTestId("dq-SHIPPING:COURIER_FEE_MISSING");
  await expect(page.getByTestId("dq-money-SHIPPING:COURIER_FEE_MISSING")).toContainText("Unknown");
  await expect(ship.getByRole("link", { name: "Review shipments" })).toHaveAttribute("href", /\/app\/orders\?tab=delivery/);
  await expect(page.getByTestId("dq-DELIVERY:UNMATCHED").getByRole("link", { name: "Link shipments" })).toHaveAttribute("href", /\/app\/orders\?tab=delivery/);
  await expect(page.getByTestId("dq-ADVERTISING:GOOGLE_ADS_NO_VIDEO_HOOK_HOLD").getByRole("link", { name: "Connections" })).toHaveAttribute("href", /\/app\/integrations/);
});

test("with no area scored the trust score is Unknown, and nothing flagged says what was checked", async ({ page }) => {
  await openDq(page, () => ({ json: dq({ overallScore: null, items: [], counts: { critical: 0, warning: 0, info: 0 }, areas: dq().areas.map((a: { area: string }) => ({ area: a.area, state: "UNAVAILABLE", reason: "down", score: null, items: 0 })) }) }));
  await expect(page.getByTestId("dq-overall")).toContainText("Trust score: Unknown");
  await expect(page.getByTestId("dq-overall")).toContainText("no area could be checked");
  await expect(page.getByText("Nothing to flag")).toBeVisible();
  await expect(page.getByText("The areas that could be checked are clear")).toBeVisible();
});

test("without a courier it says delivery checks are off, and a failed load shows a retry", async ({ page }) => {
  let fail = true;
  await openDq(page, () => (fail ? { status: 500, json: { message: "Could not read quality", code: "INTERNAL" } } : { json: dq({ courierMode: "none" }) }), [], { panel: false });
  await expect(page.getByText("Could not load data quality")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Without a courier, delivery checks stay off")).toBeVisible();
});
