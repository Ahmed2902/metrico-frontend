import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* AHM-293 on real data: lost and stuck parcels on Delivery. Unknown costs are never 0, and the total is never the smaller known number on its own. */
const scope = "/v1/stores/store_test_1";
const item = (i: number, over: Record<string, unknown> = {}) => ({ kind: i % 2 ? "STUCK" : "LOST_OR_DAMAGED", shipmentId: `s${i}`, orderId: `o${i}`, orderName: `#10${i}`, trackingNumber: `TRK${i}`, status: "EXCEPTION", courierStatus: "On hold", daysStuck: 5 + i, currency: "EGP", codAmount: 1000, productCost: 400, amountAtStake: 1400, lastEvent: { occurredAt: "2026-12-10T10:00:00.000Z", label: "Delivery attempted" }, ...over });
const connected = (over: Record<string, unknown> = {}) => ({
  courierConnected: true, label: "Built against sample courier data.", totals: { parcels: 3, lostOrDamaged: 1, stuck: 2, amountAtStake: null, knownAmountAtStake: 2800, unknownParcels: 1, currency: "EGP" },
  items: [item(1), item(2), item(3, { productCost: null, amountAtStake: null })], total: 3, page: 1, hasMore: false, coverage: { mayBeIncomplete: false }, ...over,
});
const none = { courierConnected: false, note: "Connect a courier to see lost and stuck parcels.", items: [], total: 0 };

async function open(page: Page, answer: () => { status?: number; json: unknown }) {
  await setupApproved(page, { [`GET ${scope}/shipments/lost-stuck`]: answer });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  await expect(page.getByTestId("lost-stuck")).toBeVisible();
  return page.getByTestId("lost-stuck");
}

test("with a courier: totals, the rows, and an Unknown cost is never 0 or the smaller total", async ({ page }) => {
  const card = await open(page, () => ({ json: connected() }));
  await expect(card.getByTestId("lost-stuck-totals")).toContainText("Lost or damaged");
  await expect(card.getByTestId("lost-stuck-at-stake")).toHaveText("EGP 2,800 + 1 parcel with Unknown cost");
  await expect(card.getByTestId("lost-stuck-label")).toContainText("sample courier data");
  const rows = card.getByRole("table", { name: "Lost and stuck parcels" }).locator("tbody tr");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("EGP 1,400");
  await expect(rows.nth(2).getByTestId("at-stake-unknown")).toHaveText("Unknown");
  await expect(rows.nth(2)).not.toContainText("EGP 0");
  await expect(card.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("a total with every cost known reads as one amount; all costs unknown says so", async ({ page }) => {
  const known = await open(page, () => ({ json: connected({ totals: { parcels: 2, lostOrDamaged: 1, stuck: 1, amountAtStake: 2800, knownAmountAtStake: 2800, unknownParcels: 0, currency: "EGP" }, items: [item(1), item(2)], total: 2 }) }));
  await expect(known.getByTestId("lost-stuck-at-stake")).toHaveText("EGP 2,800");
});

test("all costs unknown reads Unknown with the number of parcels", async ({ page }) => {
  const card = await open(page, () => ({ json: connected({ totals: { parcels: 2, lostOrDamaged: 1, stuck: 1, amountAtStake: null, knownAmountAtStake: 0, unknownParcels: 2, currency: "EGP" }, items: [item(1, { productCost: null, amountAtStake: null }), item(2, { productCost: null, amountAtStake: null })], total: 2 }) }));
  await expect(card.getByTestId("lost-stuck-at-stake")).toHaveText("Unknown: 2 parcels have no known cost");
});

test("without a courier it says Connect a courier to see this", async ({ page }) => {
  const card = await open(page, () => ({ json: none }));
  await expect(card).toContainText("Connect a courier to see this");
  await expect(card.getByRole("table")).toHaveCount(0);
});

test("no lost or stuck parcels is an empty state, and a failure offers Try again", async ({ page }) => {
  const empty = await open(page, () => ({ json: connected({ totals: { parcels: 0, lostOrDamaged: 0, stuck: 0, amountAtStake: 0, knownAmountAtStake: 0, unknownParcels: 0, currency: "EGP" }, items: [], total: 0 }) }));
  await expect(empty).toContainText("No lost or stuck parcels");
});

test("a failed read says so and offers Try again", async ({ page }) => {
  const card = await open(page, () => ({ status: 500, json: { message: "Could not read parcels", code: "INTERNAL" } }));
  await expect(card).toContainText("Could not load lost and stuck parcels");
  await expect(card.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("paging asks for the next page, and a row opens its order", async ({ page }) => {
  const pages: string[] = [];
  await setupApproved(page, { [`GET ${scope}/shipments/lost-stuck`]: (r: Request) => { const p = new URL(r.url()).searchParams.get("page") ?? "1"; pages.push(p); return { json: connected({ page: Number(p), hasMore: p === "1", total: 25, items: [item(Number(p) * 10)] }) }; } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  const card = page.getByTestId("lost-stuck");
  await expect(card.getByTestId("lost-stuck-page")).toContainText("Page 1 · 25 parcels");
  await card.getByRole("button", { name: "Next" }).click();
  await expect(card.getByTestId("lost-stuck-page")).toContainText("Page 2");
  expect(pages).toContain("2");
  await card.getByRole("button", { name: "#1020" }).click();
  await expect(page).toHaveURL(/orderId=o20/);
});

test("screenshots at 375 and 1440, with and without a courier", async ({ page }, testInfo) => {
  const withCourier = await open(page, () => ({ json: connected() }));
  await withCourier.scrollIntoViewIfNeeded();
  await withCourier.screenshot({ path: `artifacts/visual/lost-stuck-${testInfo.project.name}-bosta.png` });
  const without = await open(page, () => ({ json: none }));
  await without.screenshot({ path: `artifacts/visual/lost-stuck-${testInfo.project.name}-no-courier.png` });
});
