import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const scope = "/v1/stores/store_test_1";
const planning = (over: Record<string, unknown> = {}) => ({ leadTimeDays: 14, safetyBufferDays: 7, coverDays: 21, merchantConfirmed: true, ...over });
const fc = (over: Record<string, unknown> = {}) => ({
  state: "FORECAST", reason: null, status: "OK", stock: { available: 40, incoming: 0, position: 40 }, unitsPerDay: 2, daysOfCover: 20, daysOfCoverWithIncoming: null,
  stockOutDate: "2026-12-26", stockOutDateWithIncoming: null, reorderPoint: 42, daysUntilReorder: 3, reorderDate: "2026-12-09", stockOutBeforeRestock: false,
  planning: planning(), confidence: { level: "HIGH", reasons: ["A full 28 days of history with steady weekly sales."] }, variability: { weeks: 4, weeklyCv: 0.2 }, velocityState: "KNOWN", ...over,
});
const item = (id: string, title: string, forecast: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({
  variantId: id, product: { id: `p-${id}`, title, status: "ACTIVE" }, variant: { title: "Default Title", displayName: title, sku: `SKU-${id}` }, supplier: "Acme", planningSources: { leadTimeDays: "PRODUCT", safetyBufferDays: "STORE", supplierName: "STORE" }, unitsLast28: 56, forecast: fc(forecast), ...over,
});
const season = [{ id: "s1", name: "Ramadan", startDate: "2027-02-20", endDate: "2027-03-20", expectedEffect: "Gift sales rise", timing: "UPCOMING" }];
const envelope = { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", demandWindow: { from: "2026-11-08", to: "2026-12-05", days: 28 } }, thresholds: { minHistoryDays: 14, reorderSoonDays: 7, velocityWindows: [7, 28, 90] }, seasonality: { label: "Your own calendar in the Business Brain (context only)", items: season }, notes: ["The run-out date counts available stock only."] };
const ITEMS = [
  item("v1", "Linen shirt", { status: "REORDER_NOW", daysOfCover: 3, stockOutDate: "2026-12-09", stockOutBeforeRestock: true, stock: { available: 6, incoming: 10, position: 16 }, daysOfCoverWithIncoming: 8, stockOutDateWithIncoming: "2026-12-14", reorderPoint: 42, daysUntilReorder: 0, reorderDate: "2026-12-06", confidence: { level: "LOW", reasons: ["Sales are uneven from week to week (variation 0.9)."] } }),
  item("v2", "Canvas tote", {}),
  item("v3", "Gift card", { state: "NO_FORECAST", status: null, reason: "Shopify does not track inventory for this variant, so there is no stock count.", stock: null, unitsPerDay: null, daysOfCover: null, stockOutDate: null, reorderPoint: null, daysUntilReorder: null, reorderDate: null, stockOutBeforeRestock: null, confidence: null, velocityState: "STOCK_UNKNOWN" }),
  item("v4", "Mug", { state: "NO_DEMAND", status: null, reason: "No sales in the last 28 days.", unitsPerDay: 0, daysOfCover: null, stockOutDate: null, reorderPoint: null, daysUntilReorder: null, reorderDate: null, stockOutBeforeRestock: null, confidence: { level: "LOW", reasons: ["Only 0 units sold in the window, so the rate is rough."] } }),
  item("v5", "Sock", { state: "NOT_ENOUGH_HISTORY", status: null, reason: "Not enough history: only 9 days the variant could be bought.", unitsPerDay: null, daysOfCover: null, stockOutDate: null, reorderPoint: null, daysUntilReorder: null, reorderDate: null, stockOutBeforeRestock: null, confidence: null }),
];
const list = (items: unknown[], over: Record<string, unknown> = {}) => ({ ...envelope, counts: { total: 5, byState: { FORECAST: 2, NO_FORECAST: 1, NO_DEMAND: 1, NOT_ENOUGH_HISTORY: 1 }, byStatus: { REORDER_NOW: 1, OK: 1 } }, items, pagination: { page: 1, limit: 25, total: items.length }, stored: { date: "2026-12-06", capturedAt: "2026-12-06T03:00:00.000Z" }, ...over });
const inventoryList = { contractVersion: "1", summary: { variants: 0, byState: { KNOWN: 0, UNTRACKED: 0, NO_COUNTED_LOCATION: 0 }, known: { variants: 0, available: 0, onHand: 0, committed: 0, incoming: 0, oversoldVariants: 0 }, locationsNeedingReview: 0 }, locations: [], items: [], pagination: { page: 1, limit: 25, total: 0 }, notes: [] };

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventoryList }, [`GET ${scope}/inventory/forecast`]: { json: list(ITEMS) }, ...(routes as Record<string, never>) });
  await page.goto("/app/products?tab=inventory");
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByTestId("forecast-live")).toBeVisible();
}

test("the forecast is urgency first and shows days of cover, run-out date, reorder date and confidence", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory/forecast`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list(ITEMS) }; } });
  await expect.poll(() => urls[0] ?? "").toContain("sort=urgency");
  expect(urls[0]).not.toContain("status=");
  const t = page.getByRole("table", { name: "Reorder and stock-out forecast" });
  const shirt = t.getByRole("row", { name: /Linen shirt/ });
  await expect(shirt).toContainText("Reorder now");
  await expect(shirt).toContainText("3 days");
  await expect(shirt).toContainText("Dec 9");
  await expect(shirt).toContainText("Dec 6");
  await expect(shirt).toContainText("42 units");
  await expect(shirt).toContainText("Low confidence");
  await expect(page.getByTestId("before-restock-v1")).toContainText("Runs out before a reorder could arrive");
  await expect(t.getByRole("row", { name: /Canvas tote/ })).toContainText("High confidence");
  await expect(page.getByTestId("forecast-stored")).toContainText("A daily trend is stored from Dec 6");
});

test("no forecast is Unknown with its reason, and no sales is not infinite cover", async ({ page }) => {
  await open(page);
  const t = page.getByRole("table", { name: "Reorder and stock-out forecast" });
  const gift = t.getByRole("row", { name: /Gift card/ });
  await expect(gift).toContainText("No forecast");
  await expect(gift.locator(".mx-unknown").first()).toHaveAttribute("title", /does not track inventory/);
  const mug = t.getByRole("row", { name: /Mug/ });
  await expect(mug).toContainText("No sales");
  await expect(mug).toContainText("No sales, so no stock-out date");
  await expect(mug).not.toContainText("Infinity");
  await expect(t.getByRole("row", { name: /Sock/ })).toContainText("Not enough history");
});

test("status chips show the server counts and filter on the server; sort, search and paging too", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory/forecast`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list(ITEMS, { pagination: { page: 1, limit: 25, total: 60 } }) }; } });
  const chips = page.getByTestId("forecast-filters");
  await expect(chips).toContainText("Reorder now (1)");
  await expect(chips).toContainText("All (5)");
  await chips.getByRole("button", { name: /Reorder now/ }).click();
  await expect.poll(() => urls.some((u) => u.includes("status=REORDER_NOW"))).toBe(true);
  await page.getByLabel("Sort forecast").selectOption("days_of_cover_asc");
  await expect.poll(() => urls.some((u) => u.includes("sort=days_of_cover_asc"))).toBe(true);
  await page.getByLabel("Include variants with no sales").check();
  await expect.poll(() => urls.some((u) => u.includes("includeNoDemand=true"))).toBe(true);
  await page.getByLabel("Search forecast").fill("shirt");
  await page.getByLabel("Search forecast").press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("search=shirt"))).toBe(true);
  await page.getByTestId("forecast-pager").getByRole("button", { name: "Next" }).click();
  await expect.poll(() => urls.some((u) => u.includes("page=2"))).toBe(true);
});

test("a cut list says how many best sellers were forecast", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/forecast`]: { json: list(ITEMS, { truncated: { shown: 1000, total: 1400, hint: "Only the 1000 best-selling variants are forecast." } }) } });
  await expect(page.getByTestId("forecast-truncated")).toContainText("Only the 1000 best-selling variants are forecast. (1,000 of 1,400 variants.)");
});

test("a variant opens a panel with the red flag, incoming as the optimistic case, the lead time source and why confidence is what it is", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/forecast/v1`]: { json: { ...envelope, item: { ...ITEMS[0], forecast: { ...(ITEMS[0] as { forecast: object }).forecast, planning: planning({ merchantConfirmed: false }) } }, history: { note: "Stored once a day, newest first.", days: [{ date: "2026-12-05", state: "FORECAST", status: "REORDER_SOON", available: 9, incoming: 0, unitsPerDay: 2, daysOfCover: 4.5, reorderPoint: 42, stockOutDate: "2026-12-09", reorderDate: "2026-12-05", leadTimeDays: 14, safetyBufferDays: 7, confidence: "LOW" }] } } } });
  await page.getByTestId("forecast-v1").click();
  const d = page.getByTestId("forecast-drawer");
  await expect(d.getByTestId("before-restock-alert")).toContainText("before a reorder placed today could arrive");
  const n = d.getByTestId("forecast-numbers");
  await expect(n).toContainText("Available plus incoming");
  await expect(n).toContainText("Runs out (available stock only)");
  await expect(n).toContainText("Runs out if incoming arrives");
  await expect(n).toContainText("Dec 14, 2026");
  await expect(n).toContainText("counts available stock only");
  const p = d.getByTestId("forecast-planning");
  await expect(p).toContainText("From its product");
  await expect(p).toContainText("Store default");
  await expect(p.getByTestId("forecast-starting")).toContainText("Using Metrico starting values: set your own lead time.");
  await expect(d.getByTestId("forecast-confidence")).toContainText("A level, not a probability");
  await expect(d.getByTestId("forecast-confidence")).toContainText("Sales are uneven from week to week");
  await expect(d.getByRole("table", { name: "Stored forecast by day" })).toContainText("Reorder soon");
  await expect(d.getByTestId("forecast-seasonality")).toContainText("There is no seasonal model");
});

test("a variant with no forecast reads Unknown with the reason and no confidence", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/forecast/v3`]: { json: { ...envelope, item: ITEMS[2], history: { note: "n", days: [] } } } });
  await page.getByTestId("forecast-v3").click();
  const d = page.getByTestId("forecast-drawer");
  await expect(d.getByTestId("forecast-reason")).toContainText("Shopify does not track inventory");
  await expect(d.getByTestId("forecast-numbers").getByText("Unknown").first()).toBeVisible();
  await expect(d.getByTestId("forecast-confidence")).toContainText("no forecast to be confident about");
  await expect(d.getByTestId("forecast-history")).toContainText("No days are stored");
  await expect(d.getByTestId("before-restock-alert")).toHaveCount(0);
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/inventory/forecast`]: () => (fail ? { status: 500, json: { message: "Could not read forecast", code: "INTERNAL" } } : { json: list(ITEMS) }) });
  await expect(page.getByText("Could not load the forecast")).toBeVisible();
  fail = false;
  await page.getByTestId("forecast-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Reorder and stock-out forecast" })).toBeVisible();
});
