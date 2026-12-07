import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const win = (days: number, units: number, refused: number | null = 0) => ({ days, from: "2026-11-06", to: "2026-12-05", units, refundedUnits: 1, refusedUnits: refused });
const vel = (over: Record<string, unknown> = {}) => ({ days: 28, unitsPerDay: 2.5, unitsCounted: 70, daysCounted: 28, daysOutOfStock: 0, daysUnknown: 0, state: "KNOWN", reason: null, ...over });
const trio = <T,>(make: (d: 7 | 28 | 90) => T) => ({ "7": make(7), "28": make(28), "90": make(90) });
const item = (id: string, title: string, over: Record<string, unknown> = {}, refused: number | null = 2) => ({
  variantId: id, product: { id: `p-${id}`, title, status: "ACTIVE" }, variant: { title: "Default Title", displayName: title, sku: `SKU-${id}` }, tracked: true,
  stock: { state: "KNOWN", reason: null, counted: { onHand: 12, available: 9, committed: 3, incoming: 0 }, oversold: false },
  demand: trio((d) => win(d, d === 7 ? 18 : d === 28 ? 70 : 200, refused)), velocity: trio((d) => vel({ days: d })), ...over,
});
const season = [{ id: "s1", name: "Ramadan", startDate: "2026-12-10", endDate: "2027-01-08", expectedEffect: "Gift sales rise", timing: "UPCOMING" }, { id: "s2", name: "Black Friday", startDate: "2026-11-27", endDate: "2026-11-30", expectedEffect: null, timing: "PAST" }];
const common = (courier = true) => ({
  contractVersion: "1", range: { from: "2026-09-07", to: "2026-12-05", timezone: "America/New_York", windows: [7, 28, 90] },
  courier: courier ? { connected: true, mode: "COURIER_CONNECTED", note: "Refused units are units on orders whose shipment was returned or failed. They still count as demand." } : { connected: false, mode: "NO_COURIER", note: "Connect a courier to see refused units. They are Unknown, not zero." },
  seasonality: { label: "Your own calendar in the Business Brain (context only)", items: season }, notes: ["Velocity is units per day over the days the variant could be bought."],
});
const list = (items: unknown[], courier = true) => ({ ...common(courier), items, pagination: { page: 1, limit: 25, total: items.length } });
const inventoryList = { contractVersion: "1", summary: { variants: 0, byState: { KNOWN: 0, UNTRACKED: 0, NO_COUNTED_LOCATION: 0 }, known: { variants: 0, available: 0, onHand: 0, committed: 0, incoming: 0, oversoldVariants: 0 }, locationsNeedingReview: 0 }, locations: [], items: [], pagination: { page: 1, limit: 25, total: 0 }, notes: [] };
const daily = [
  { date: "2026-12-03", units: 3, refundedUnits: 0, refusedUnits: 1, stock: "IN_STOCK", available: 9 },
  { date: "2026-12-04", units: 0, refundedUnits: 0, refusedUnits: 0, stock: "OUT_OF_STOCK", available: 0 },
  { date: "2026-12-05", units: 0, refundedUnits: 0, refusedUnits: 0, stock: "UNKNOWN", available: null },
];

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventoryList }, [`GET ${scope}/inventory/demand`]: { json: list([item("v1", "Linen shirt")]) }, ...(routes as Record<string, never>) });
  await page.goto("/app/products?tab=inventory");
  await goLive(page);
  await expect(page.getByTestId("demand-live")).toBeVisible();
}

test("the table shows units ordered over 7, 28 and 90 days and the stock-out aware rate", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory/demand`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list([item("v1", "Linen shirt")]) }; } });
  const row = page.getByRole("table", { name: "Demand by variant" }).getByRole("row", { name: /Linen shirt/ });
  await expect(row).toContainText("18");
  await expect(row).toContainText("70");
  await expect(row).toContainText("200");
  await expect(row).toContainText("2.5/day");
  await expect(row).toContainText("2");
  expect(urls[0]).toContain("sort=units28_desc");
  expect(urls[0]).not.toContain("includeNoDemand");
});

test("a rate that is Unknown shows the reason, a partial rate shows a caveat, and a real zero stays 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/demand`]: { json: list([
    item("v1", "Always out", { velocity: trio((d) => vel({ days: d, unitsPerDay: null, daysCounted: 0, daysOutOfStock: d, state: "NO_DAYS_IN_STOCK", reason: "The variant was out of stock on every day of the window, so there is no demand rate to show." })) }),
    item("v2", "Partly known", { velocity: trio((d) => vel({ days: d, unitsPerDay: 1.2, state: "PARTIAL", daysUnknown: 5, reason: "Stock was not known on 5 of 28 days. Those days are counted as in stock." })) }),
    item("v3", "Not selling", { velocity: trio((d) => vel({ days: d, unitsPerDay: 0, unitsCounted: 0 })) }),
  ]) } });
  const t = page.getByRole("table", { name: "Demand by variant" });
  const out = t.getByRole("row", { name: /Always out/ });
  await expect(out).toContainText("Unknown");
  await expect(out.locator(".mx-unknown").first()).toHaveAttribute("title", /out of stock on every day/);
  const partial = t.getByRole("row", { name: /Partly known/ });
  await expect(partial).toContainText("1.2/day");
  await expect(partial).toContainText("Partly estimated");
  await expect(t.getByRole("row", { name: /Not selling/ })).toContainText("0/day");
});

test("with no courier refused units read Needs a courier, not 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/demand`]: { json: list([item("v1", "Linen shirt", {}, null)], false) } });
  await expect(page.getByTestId("demand-courier")).toContainText("Unknown, not zero");
  await expect(page.getByRole("table", { name: "Demand by variant" }).getByRole("row", { name: /Linen shirt/ })).toContainText("Needs a courier");
});

test("seasonality is the merchant's own calendar, as context only", async ({ page }) => {
  await open(page);
  const s = page.getByTestId("demand-seasonality");
  await expect(s).toContainText("Ramadan");
  await expect(s).toContainText("Coming up");
  await expect(s).toContainText("Gift sales rise");
  await expect(s).toContainText("Black Friday");
  await expect(s).toContainText("Metrico does not adjust any figure for them");
});

test("sort, search, include-no-orders and paging go to the server", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory/demand`]: (r: { url(): string }) => { urls.push(r.url()); return { json: { ...list([item("v1", "Linen shirt")]), pagination: { page: 1, limit: 25, total: 60 } } }; } });
  await page.getByLabel("Sort demand").selectOption("units90_desc");
  await expect.poll(() => urls.some((u) => u.includes("sort=units90_desc"))).toBe(true);
  await page.getByLabel("Include variants with no orders").check();
  await expect.poll(() => urls.some((u) => u.includes("includeNoDemand=true"))).toBe(true);
  await page.getByLabel("Search demand").fill("shirt");
  await page.getByLabel("Search demand").press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("search=shirt"))).toBe(true);
  await page.getByTestId("demand-pager").getByRole("button", { name: "Next" }).click();
  await expect.poll(() => urls.some((u) => u.includes("page=2"))).toBe(true);
});

test("a variant opens a panel with all three windows, out-of-stock days left out, refunded and refused units and the daily series", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/demand/v1`]: { json: { ...common(), item: { ...item("v1", "Linen shirt", { velocity: trio((d) => vel({ days: d, daysOutOfStock: d === 28 ? 4 : 0, daysCounted: d === 28 ? 24 : d })) }), daily }, pagination: { page: 1, limit: 1, total: 1 } } } });
  await page.getByTestId("demand-v1").click();
  const d = page.getByTestId("demand-drawer");
  await expect(d).toBeVisible();
  for (const w of ["7", "28", "90"]) await expect(d.getByTestId(`window-${w}`)).toBeVisible();
  const w28 = d.getByTestId("window-28");
  await expect(w28).toContainText("Refunded units");
  await expect(w28).toContainText("Out-of-stock days left out");
  await expect(w28.locator("div", { hasText: /^Out-of-stock days left out/ }).first()).toContainText("4");
  await expect(w28).toContainText("Days counted");
  await expect(d.getByTestId("demand-daily").locator("[data-stock='OUT_OF_STOCK']")).toHaveCount(1);
  await expect(d.getByTestId("demand-daily-summary")).toContainText("1 of 3 days were out of stock");
  await d.getByText("Every day").click();
  const days = d.getByRole("table", { name: "Demand by day" });
  await expect(days.getByRole("row", { name: /Dec 4/ })).toContainText("Out of stock");
  await expect(days.getByRole("row", { name: /Dec 5/ })).toContainText("Unknown");
  await expect(d.getByTestId("demand-seasonality")).toContainText("Ramadan");
});

test("an untracked variant reads Unknown with its reason in the panel", async ({ page }) => {
  const untracked = item("v9", "Gift card", { tracked: false, stock: { state: "UNTRACKED", reason: "Shopify does not track inventory for this variant, so there is no stock count.", counted: null, oversold: false }, velocity: trio((d) => vel({ days: d, state: "STOCK_UNKNOWN", reason: "Stock levels were not tracked for these days, so stock-outs could not be left out. Every day is counted." })) });
  await open(page, { [`GET ${scope}/inventory/demand`]: { json: list([untracked]) }, [`GET ${scope}/inventory/demand/v9`]: { json: { ...common(), item: { ...untracked, daily: [] }, pagination: { page: 1, limit: 1, total: 1 } } } });
  await expect(page.getByRole("table", { name: "Demand by variant" }).getByRole("row", { name: /Gift card/ })).toContainText("Stock-outs not left out");
  await page.getByTestId("demand-v9").click();
  const d = page.getByTestId("demand-drawer");
  await expect(d).toContainText("Unknown: Shopify does not track inventory");
  await expect(d.getByTestId("window-28")).toContainText("stock-outs could not be left out");
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/inventory/demand`]: () => (fail ? { status: 500, json: { message: "Could not read demand", code: "INTERNAL" } } : { json: list([item("v1", "Linen shirt")]) }) });
  await expect(page.getByText("Could not load demand")).toBeVisible();
  fail = false;
  await page.getByTestId("demand-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Demand by variant" })).toBeVisible();
});
