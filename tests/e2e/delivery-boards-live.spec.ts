import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* AHM-312 Right now and AHM-311 Why parcels come back, on real data. */
const scope = "/v1/stores/store_test_1";
const group = (key: string, label: string, count: number, over: Record<string, unknown> = {}) => ({ group: key, label, hint: `${label} hint`, count, oldestDays: count ? 3 : null, olderThanLimit: count > 2 ? 2 : 0, olderThanDays: 1, cashToCollect: { amount: count * 500, shipmentsWithAmount: count, shipmentsWithoutAmount: 0, currency: "EGP" }, ...over });
const rightNow = { courierConnected: true, checkedAt: "2026-12-16T09:00:00.000Z", basis: "COURIER", open: 22, mayBeIncomplete: false, groups: [group("IN_TRANSIT", "In transit", 9), group("OUT_FOR_DELIVERY", "Out for delivery", 6), group("NOT_PICKED_UP", "Not picked up yet", 4), group("WAITING_ON_YOU", "Waiting on you", 3, { cashToCollect: { amount: 1500, shipmentsWithAmount: 2, shipmentsWithoutAmount: 1, currency: "EGP" } }), group("COMING_BACK", "Coming back", 0)] };
const rightNowNone = { courierConnected: false, checkedAt: "2026-12-16T09:00:00.000Z", basis: "SHOPIFY_FULFILMENT", note: "Connect a courier to see where your parcels are. Until then this is Shopify fulfilment only, which says nothing about delivery.", shopify: { unfulfilled: 12, partiallyFulfilled: 3 } };
const why = [["NOT_ANSWERING", 20], ["REJECTED_AT_DOOR", 12], ["WRONG_ADDRESS", 6], ["CHANGED_MIND", 0], ["STORE_ISSUE", 2], ["COURIER_ISSUE", 0], ["OTHER", 0], ["UNKNOWN", 0]].map(([reason, n]) => ({ reason, count: n, sharePercent: Math.round(((n as number) / 40) * 1000) / 10, previousSharePercent: reason === "NOT_ANSWERING" ? 40 : null }));
const returns = (over: Record<string, unknown> = {}) => ({
  courierConnected: true, label: "Reasons are read from the courier's own wording and are built against sample data.", currency: "EGP", window: { from: "2026-11-16", to: "2026-12-15" }, closedParcels: 200, returned: 40, returnRate: 20, previousReturnRate: 24,
  why, who: [{ side: "CUSTOMER", count: 38, sharePercent: 95 }, { side: "STORE", count: 2, sharePercent: 5 }, { side: "COURIER", count: 0, sharePercent: 0 }, { side: "UNKNOWN", count: 0, sharePercent: 0 }],
  cost: { total: 2400, knownTotal: 2400, perReturn: 60, returnsWithBothFees: 40, returns: 40 },
  areas: { storeReturnRate: 20, minParcels: 10, hiddenForTooFewParcels: 3, rows: [{ area: "Delta", parcels: 30, returned: 9, returnRate: 30, previousReturnRate: 25, vsStore: 10 }, { area: "Cairo", parcels: 80, returned: 12, returnRate: 15, previousReturnRate: null, vsStore: -5 }] },
  districts: { storeReturnRate: 20, minParcels: 10, hiddenForTooFewParcels: 1, rows: [{ area: "Cairo, Nasr City", parcels: 20, returned: 5, returnRate: 25, previousReturnRate: null, vsStore: 5 }] },
  drivers: { state: "NOT_AVAILABLE", reason: "The courier driver is not stored yet, so returns cannot be ranked by driver." }, mayBeIncomplete: false, ...over,
});
const noReturns = { courierConnected: false, note: "Connect a courier to see why parcels come back." };

async function open(page: Page, rn: unknown, rt: unknown, role?: string) {
  await setupApproved(page, { [`GET ${scope}/shipments/right-now`]: { json: rn }, [`GET ${scope}/shipments/returns`]: { json: rt } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  void role;
}

test("the real Delivery tab shows the same board as the sample data, with the detail under it", async ({ page }) => {
  const line = { amount: 1000, knownAmount: 1000, state: "KNOWN", coverage: null, sources: [], notes: [] };
  const statement = { orders: 10, revenue: { shippingCharged: line }, costs: { shippingCost: line } };
  const overview = {
    range: { from: "2026-11-16", to: "2026-12-15", timezone: "UTC" }, courierMode: "none",
    shopify: { orders: 10, unfulfilled: 2, partiallyFulfilled: 1, fulfilled: 6, other: 0, unknown: 0, cancelled: 1, refunded: 0, partiallyRefunded: 0, timeToFulfil: { state: "NEEDS_COURIER", message: "x" } },
    courier: { deliveryRate: { state: "NEEDS_COURIER", message: "x" }, refusalRate: { state: "NEEDS_COURIER", message: "x" }, returnToOriginRate: { state: "NEEDS_COURIER", message: "x" }, averageDeliveryDays: { state: "NEEDS_COURIER", message: "x" }, outcomes: null },
  };
  await setupApproved(page, {
    [`GET ${scope}/shipments/right-now`]: { json: rightNowNone }, [`GET ${scope}/shipments/returns`]: { json: noReturns },
    [`GET ${scope}/delivery/overview`]: { json: overview },
    [`GET ${scope}/business-performance/money`]: { json: { range: overview.range, currency: "EGP", total: statement, buckets: [], comparison: null } },
    [`GET ${scope}/costs/payment-fees/gateways`]: { json: { gateways: [{ gatewayName: "Cash on delivery", orders: 6, amount: 5000 }] } },
  } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  await expect(page.getByTestId("delivery-board")).toBeVisible();
  await expect(page.getByTestId("delivery-top")).toBeVisible();
  await expect(page.getByTestId("delivery-pay")).toContainText("Cash on delivery");
  await expect(page.getByTestId("right-now").first()).toBeVisible();
});

test("right now: waiting on you first, how long the oldest waited and the cash to collect", async ({ page }) => {
  await open(page, rightNow, noReturns);
  const board = page.getByTestId("right-now");
  const tiles = board.getByTestId("right-now-tiles").locator("li");
  await expect(tiles).toHaveCount(5);
  await expect(tiles.first()).toHaveAttribute("data-group", "WAITING_ON_YOU");
  await expect(tiles.first()).toContainText("Waiting on you");
  await expect(board.getByTestId("oldest-WAITING_ON_YOU")).toContainText("oldest 3 days, 2 over 1");
  await expect(board.getByTestId("cash-WAITING_ON_YOU")).toContainText("EGP 1,500 to collect, 1 with no amount");
  await expect(tiles.last()).toContainText("Coming back");
  await expect(board.getByTestId("oldest-COMING_BACK")).toHaveCount(0);
  await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("right now without a courier says it is Shopify fulfilment only and asks to connect one", async ({ page }) => {
  await open(page, rightNowNone, noReturns);
  const board = page.getByTestId("right-now-no-courier");
  await expect(board).toContainText("says nothing about delivery");
  await expect(board).toContainText("12");
  await expect(board.getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
});

test("returns: the rate against the previous period, the reasons, who, the cost and the areas", async ({ page }) => {
  await open(page, rightNow, returns());
  const board = page.getByTestId("returns-board");
  await expect(board.getByTestId("returns-rate")).toContainText("Return rate 20%");
  await expect(board.getByTestId("returns-rate")).toContainText("▼ 4 pts");
  await expect(board.getByTestId("returns-label")).toContainText("sample data");
  const reasons = board.getByTestId("returns-why").locator("li");
  await expect(reasons).toHaveCount(4);
  await expect(reasons.first()).toContainText("Customer not answering");
  await expect(reasons.first()).toContainText("50%, was 40%");
  await board.getByRole("tab", { name: "Store or courier" }).click();
  await expect(page).toHaveURL(/returns=who/);
  await expect(board.getByTestId("returns-who").locator("li[data-side='STORE']")).toContainText("5%");
  await board.getByRole("tab", { name: "Cost" }).click();
  await expect(board.getByTestId("returns-cost-total")).toHaveText("EGP 2,400");
  await expect(board.getByTestId("returns-cost-per")).toHaveText("EGP 60");
  await board.getByRole("tab", { name: "Areas" }).click();
  const areas = board.getByTestId("returns-areas");
  await expect(areas.locator("li").first()).toContainText("Delta");
  await expect(areas.locator("li").first()).toContainText("+10 pts against the store");
  await expect(areas).toContainText("3 cities have too few parcels to judge (under 10)");
  await expect(board.getByTestId("returns-districts").locator("li")).toContainText(["Cairo, Nasr City"]);
  await expect(board.getByTestId("returns-drivers")).toContainText("By driver: not available.");
});

test("an Unknown return cost stays Unknown, never the smaller known part as a total", async ({ page }) => {
  await open(page, rightNow, returns({ cost: { total: null, knownTotal: 1200, perReturn: null, returnsWithBothFees: 20, returns: 40 } }));
  const board = page.getByTestId("returns-board");
  await board.getByRole("tab", { name: "Cost" }).click();
  await expect(board.getByTestId("returns-cost-total")).toHaveText("Unknown");
  await expect(board.getByTestId("returns-cost-per")).toHaveText("Unknown");
  await expect(board.getByTestId("returns-cost")).toContainText("20 of 40");
  await expect(board.getByTestId("returns-cost")).not.toContainText("1,200");
});

test("returns without a courier says Connect a courier to see this", async ({ page }) => {
  await open(page, rightNowNone, noReturns);
  await expect(page.getByTestId("returns-board")).toContainText("Connect a courier to see this");
  await expect(page.getByTestId("returns-board").getByRole("tablist")).toHaveCount(0);
});

test("screenshots at 375 and 1440, with and without a courier", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  await open(page, rightNow, returns());
  await expect(page.getByTestId("returns-board")).toBeVisible();
  await page.screenshot({ path: `artifacts/visual/delivery-boards-${testInfo.project.name}-bosta.png`, fullPage: true });
  await open(page, rightNowNone, noReturns);
  await expect(page.getByTestId("right-now-no-courier")).toBeVisible();
  await page.screenshot({ path: `artifacts/visual/delivery-boards-${testInfo.project.name}-no-courier.png`, fullPage: true });
});
