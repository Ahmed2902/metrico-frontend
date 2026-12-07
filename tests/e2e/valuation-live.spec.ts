import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const scope = "/v1/stores/store_test_1";
const cov = (over: Record<string, unknown> = {}) => ({ unitCoverage: 0.75, unitsKnownCost: 150, unitsUnknownCost: 50, variantsStockUnknown: 2, ...over });
const slow = (over: Record<string, unknown> = {}) => ({ days: 90, variants: 3, units: 40, value: 1200, unclassifiedUnits: 12, unclassifiedValue: 300, shareOfValue: 0.2, ...over });
const unitCost = (over: Record<string, unknown> = {}) => ({ state: "KNOWN", amount: 40, baseCost: 35, customCost: 5, customItems: [{ name: "Packaging", amount: 5 }], source: "SHOPIFY", currency: "USD", reason: null, ...over });
const vrow = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  variantId: id, product: { id: `p-${id}`, title, status: "ACTIVE" }, variant: { title: "Default Title", displayName: title, sku: `SKU-${id}` },
  stock: { state: "KNOWN", available: 10, units: 10, oversold: false }, unitCost: unitCost(), value: { amount: 400, state: "KNOWN", reason: null },
  cover: { daysOfCover: 20, unitsPerDay: 0.5, forecastState: "FORECAST" }, slowMoving: { state: "NOT_SLOW", reason: null, thresholdDays: 90 }, ...over,
});
const response = (items: unknown[], over: Record<string, unknown> = {}) => ({
  contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", currency: "USD" }, slowMovingDays: 90,
  totals: { variants: 5, units: 200, value: { amount: 6000, state: "PARTIAL" }, coverage: cov(), oversoldVariants: 1 }, slowMoving: slow(), groupBy: "variant", items,
  pagination: { page: 1, limit: 25, total: items.length }, notes: ["A unit whose cost is not known is not valued at 0."], ...over,
});
const ITEMS = [
  vrow("v1", "Linen shirt"),
  vrow("v2", "Canvas tote", { unitCost: unitCost({ state: "UNKNOWN", amount: null, baseCost: null, customCost: null, customItems: [], source: null, reason: "No cost is set for this variant in Shopify or in Metrico." }), value: { amount: null, state: "UNKNOWN", reason: "No cost is set for this variant in Shopify or in Metrico." }, slowMoving: { state: "SLOW", reason: "120 days of cover, more than 90.", thresholdDays: 90 } }),
  vrow("v3", "Gift card", { stock: { state: "UNKNOWN", available: null, units: null, oversold: false, reason: "Shopify does not track inventory for this variant, so there is no stock count." }, value: { amount: null, state: "UNKNOWN", reason: "Shopify does not track inventory for this variant, so there is no stock count." }, slowMoving: null, cover: { daysOfCover: null, unitsPerDay: null, forecastState: "NO_FORECAST" } }),
  vrow("v4", "Sold out sock", { stock: { state: "KNOWN", available: 0, units: 0, oversold: false }, value: { amount: 0, state: "KNOWN", reason: null }, slowMoving: null }),
];
const planningResp = { defaults: { leadTimeDays: 14, safetyBufferDays: 7, supplierName: null, lowStockThreshold: 10, slowMovingDays: 90, merchantConfirmed: true, reviewedAt: "2026-12-01T00:00:00.000Z" }, overrides: [], resolutionOrder: "o" };
const inventoryList = { contractVersion: "1", summary: { variants: 0, byState: { KNOWN: 0, UNTRACKED: 0, NO_COUNTED_LOCATION: 0 }, known: { variants: 0, available: 0, onHand: 0, committed: 0, incoming: 0, oversoldVariants: 0 }, locationsNeedingReview: 0 }, locations: [], items: [], pagination: { page: 1, limit: 25, total: 0 }, notes: [] };

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventoryList }, [`GET ${scope}/inventory/valuation`]: { json: response(ITEMS) }, [`GET ${scope}/inventory/planning`]: { json: planningResp }, ...(routes as Record<string, never>) });
  await page.goto("/app/products?tab=inventory");
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByTestId("valuation-live")).toBeVisible();
}

test("a partial value shows the known amount as 'At least', the coverage and a link to set the missing costs", async ({ page }) => {
  await open(page);
  const t = page.getByTestId("valuation-totals");
  await expect(t).toContainText("At least USD 6,000");
  await expect(t).toContainText("75%");
  await expect(t).toContainText("150 of 200 units");
  const c = page.getByTestId("valuation-coverage");
  await expect(c).toContainText("Partial: 75% of units have a cost. 50 units are not in this number.");
  await expect(c.getByRole("link", { name: "Set the missing costs" })).toHaveAttribute("href", "/app/settings?tab=costs");
  await expect(page.getByTestId("valuation-stock-unknown")).toContainText("2 variants have no stock count");
});

test("an unknown value is Unknown with its reason, never 0, and a real 0 stays 0", async ({ page }) => {
  await open(page);
  const t = page.getByRole("table", { name: "Stock value" });
  const tote = t.getByRole("row", { name: /Canvas tote/ });
  await expect(tote).toContainText("Unknown");
  await expect(tote.locator(".mx-unknown").first()).toHaveAttribute("title", /No cost is set/);
  await expect(tote).toContainText("Slow-moving");
  await expect(t.getByRole("row", { name: /Gift card/ }).locator(".mx-unknown").first()).toHaveAttribute("title", /does not track inventory/);
  await expect(t.getByRole("row", { name: /Sold out sock/ })).toContainText("USD 0");
  await expect(t.getByRole("row", { name: /Linen shirt/ })).toContainText("USD 400");
});

test("slow-moving stock shows its rule and share, with not-enough-history kept apart", async ({ page }) => {
  await open(page);
  const s = page.getByTestId("valuation-slow");
  await expect(s).toContainText("More than 90 days of cover, or no sales in 28 days.");
  await expect(page.getByTestId("slow-value")).toContainText("USD 1,200");
  await expect(page.getByTestId("slow-value")).toContainText("20% of stock value");
  await expect(page.getByTestId("slow-unclassified")).toContainText("12 units · USD 300");
  await expect(page.getByTestId("slow-unclassified")).toContainText("not counted as slow-moving");
});

test("group by, sort, search, only-slow and paging go to the server", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory/valuation`]: (r: { url(): string }) => { urls.push(r.url()); return { json: response(ITEMS, { pagination: { page: 1, limit: 25, total: 60 } }) }; } });
  await page.getByLabel("Group stock value by").selectOption("collection");
  await expect.poll(() => urls.some((u) => u.includes("groupBy=collection"))).toBe(true);
  await page.getByLabel("Sort valuation").selectOption("units_desc");
  await expect.poll(() => urls.some((u) => u.includes("sort=units_desc"))).toBe(true);
  await page.getByLabel("Only slow-moving").check();
  await expect.poll(() => urls.some((u) => u.includes("onlySlowMoving=true"))).toBe(true);
  await page.getByLabel("Search stock value").fill("tote");
  await page.getByLabel("Search stock value").press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("search=tote"))).toBe(true);
  await page.getByTestId("valuation-pager").getByRole("button", { name: "Next" }).click();
  await expect.poll(() => urls.some((u) => u.includes("page=2"))).toBe(true);
});

test("collection rows say collection values do not add up to the total", async ({ page }) => {
  const group = { collectionId: "c1", title: "Summer", variants: 4, units: 50, value: { amount: 900, state: "PARTIAL" }, coverage: cov({ unitCoverage: 0.6 }), slowMoving: { ...slow(), variants: 1 } };
  await open(page, { [`GET ${scope}/inventory/valuation`]: (r: { url(): string }) => ({ json: response(new URL(r.url()).searchParams.get("groupBy") === "collection" ? [group] : ITEMS, new URL(r.url()).searchParams.get("groupBy") === "collection" ? { groupBy: "collection" } : {}) }) });
  await page.getByLabel("Group stock value by").selectOption("collection");
  await expect(page.getByTestId("collection-note")).toContainText("do not add up to the total");
  const row = page.getByRole("table", { name: "Stock value" }).getByRole("row", { name: /Summer/ });
  await expect(row).toContainText("At least USD 900");
  await expect(row).toContainText("60% of units have a cost");
  await page.getByTestId("value-c1").click();
  const d = page.getByTestId("valuation-drawer");
  await expect(d).toContainText("Units with a known cost");
  await expect(d).toContainText("Not enough history: value");
});

test("a variant opens a panel with the cost breakdown, value, cover and slow-moving reason", async ({ page }) => {
  await open(page);
  await page.getByTestId("value-v1").click();
  const d = page.getByTestId("valuation-drawer");
  const cost = d.getByTestId("valuation-cost");
  await expect(cost).toContainText("Shopify cost");
  await expect(cost).toContainText("USD 35");
  await expect(cost).toContainText("Packaging");
  await expect(cost).toContainText("Same cost profit uses");
  await expect(d.getByTestId("valuation-value")).toContainText("USD 400");
  await expect(d.getByTestId("valuation-cover")).toContainText("20 days");
  await expect(d.getByTestId("valuation-cover")).toContainText("Selling normally");
  await page.keyboard.press("Escape");
  await page.getByTestId("value-v2").click();
  await expect(page.getByTestId("valuation-drawer").getByTestId("valuation-cost")).toContainText("Unknown: No cost is set");
  await expect(page.getByTestId("valuation-drawer").getByTestId("valuation-cover")).toContainText("120 days of cover, more than 90.");
  await page.keyboard.press("Escape");
  await page.getByTestId("value-v3").click();
  await expect(page.getByTestId("valuation-no-count")).toContainText("No stock count, so it is not valued");
});

test("the slow-moving threshold is a store setting: it is sent with the defaults and checked as 1 to 730", async ({ page }) => {
  const bodies: Record<string, unknown>[] = [];
  await open(page, { [`GET ${scope}/inventory/planning/history`]: { json: { total: 0, page: 1, limit: 10, items: [] } }, [`PATCH ${scope}/intelligence/settings/inventory-planning`]: (r: { postData(): string | null }) => { bodies.push(JSON.parse(r.postData() ?? "{}")); return { json: {} }; } });
  const f = page.getByTestId("planning-defaults");
  await expect(f.getByLabel("Slow-moving days")).toHaveValue("90");
  await f.getByLabel("Slow-moving days").fill("0");
  await f.getByRole("button", { name: "Save defaults" }).click();
  await expect(page.getByTestId("planning-errors")).toContainText("from 1 to 730");
  expect(bodies).toHaveLength(0);
  await f.getByLabel("Slow-moving days").fill("120");
  await f.getByRole("button", { name: "Save defaults" }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]).toMatchObject({ slowMovingDays: 120, restockLeadTimeDays: 14 });
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/inventory/valuation`]: () => (fail ? { status: 500, json: { message: "Could not read valuation", code: "INTERNAL" } } : { json: response(ITEMS) }) });
  await expect(page.getByText("Could not load stock value")).toBeVisible();
  fail = false;
  await page.getByTestId("valuation-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Stock value" })).toBeVisible();
});
