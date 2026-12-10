import { expect, test, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { feed, finding } from "./helpers/home-live-fixture";

/* Demo data for Products comes from the server's demo dataset: the margin column, sort and filters, Unknown margins grouped apart, and the product page with its
   breakdown and the stock x ads panel. Both demo stores (no courier and courier) are covered. */
const scope = "/v1/stores/store_test_1";
const P = { p1: "11111111-1111-4111-8111-111111111111", p2: "22222222-2222-4222-8222-222222222222", p3: "33333333-3333-4333-8333-333333333333", p4: "44444444-4444-4444-8444-444444444444", p5: "55555555-5555-4555-8555-555555555555" };
const V2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const envelope = (scenario: string) => ({ dataMode: { mode: "DEMO", simulated: true, readOnly: true, scenario } });
const scenarioOf = (r: Request) => r.headers()["x-metrico-demo-scenario"] ?? "none";
const metrics = (over: Record<string, unknown>) => ({ orderCount: 20, soldUnits: 40, refundedUnits: 2, netUnits: 38, productRevenue: 4200, refunds: 100, netProductRevenue: 4100, cogs: 1435, costCoverage: 1, contributionBeforeAds: 2665, marginPct: 65, ...over });
const board = (scenario: string) => ({
  ...envelope(scenario), window: {}, currency: "USD", ranking: { sort: "REVENUE", windowActiveProducts: 5, unknownMarginProducts: 1 },
  items: [
    { rank: 1, product: { id: P.p1, title: "Product 1" }, current: metrics({}) },
    { rank: 2, product: { id: P.p2, title: "Product 2" }, current: metrics({ netProductRevenue: 3000, cogs: 1650, contributionBeforeAds: 1350, marginPct: 45 }) },
    { rank: 3, product: { id: P.p3, title: "Product 3" }, current: metrics({ marginPct: 65 }) },
    { rank: 4, product: { id: P.p4, title: "Product 4" }, current: metrics({ cogs: null, costCoverage: 0, contributionBeforeAds: null, marginPct: null }) },
    { rank: 5, product: { id: P.p5, title: "Product 5" }, current: metrics({ netProductRevenue: 500, cogs: 400, contributionBeforeAds: 100, marginPct: 20 }) },
  ],
});
const forecast = (scenario: string) => ({
  ...envelope(scenario), contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", demandWindow: { from: "2026-11-09", to: "2026-12-06", days: 28 } }, thresholds: { minHistoryDays: 14, reorderSoonDays: 7, velocityWindows: [7, 28, 90] }, seasonality: { label: "x", items: [] }, notes: [],
  counts: { total: 2, byState: {}, byStatus: {} }, pagination: { page: 1, limit: 100, total: 2 }, stored: null,
  items: [
    { variantId: V2, product: { id: P.p2, title: "Product 2", status: "ACTIVE" }, variant: { title: "Default", displayName: "Product 2", sku: "P2" }, supplier: null, planningSources: { leadTimeDays: "STORE", safetyBufferDays: "STORE", supplierName: "NONE" }, unitsLast28: 50,
      forecast: { state: "FORECAST", reason: null, status: "REORDER_NOW", stock: { available: 25, incoming: 0, position: 25 }, unitsPerDay: 1.8, daysOfCover: 14.6, daysOfCoverWithIncoming: 14.6, stockOutDate: "2026-12-20", stockOutDateWithIncoming: "2026-12-20", reorderPoint: 40, daysUntilReorder: -1, reorderDate: "2026-12-05", stockOutBeforeRestock: false,
        planning: { leadTimeDays: 14, safetyBufferDays: 7, coverDays: 30, merchantConfirmed: false }, confidence: { level: "MEDIUM", reasons: [] }, variability: { weeks: 4, weeklyCv: 0.1 }, velocityState: "KNOWN" } },
    { variantId: "other", product: { id: P.p3, title: "Product 3", status: "ACTIVE" }, variant: { title: "Default", displayName: "Product 3", sku: "P3" }, supplier: null, planningSources: { leadTimeDays: "STORE", safetyBufferDays: "STORE", supplierName: "NONE" }, unitsLast28: 20,
      forecast: { state: "FORECAST", reason: null, status: "REORDER_NOW", stock: { available: 1, incoming: 0, position: 1 }, unitsPerDay: 1, daysOfCover: 1, daysOfCoverWithIncoming: 1, stockOutDate: "2026-12-07", stockOutDateWithIncoming: "2026-12-07", reorderPoint: 20, daysUntilReorder: -10, reorderDate: "2026-11-26", stockOutBeforeRestock: true,
        planning: { leadTimeDays: 14, safetyBufferDays: 7, coverDays: 30, merchantConfirmed: false }, confidence: { level: "LOW", reasons: [] }, variability: { weeks: 4, weeklyCv: 0.3 }, velocityState: "KNOWN" } },
  ],
});
const ads = (scenario: string) => ({ ...envelope(scenario), currency: "USD", summary: { currency: "USD", current: { reconciliation: { state: "KNOWN", reconciles: true, total: { spend: 1500 }, mapped: { spend: 1000 }, unmapped: { spend: 500 } } } }, product: { id: P.p2, shopifyProductId: "2", title: "Product 2", status: "ACTIVE" }, mapping: { confidence: 0.9, merchantConfirmed: true, exactMappedAdCount: 1, limitations: [], evidence: [{ provider: "TIKTOK", account: { id: "a", name: "Demo" }, mappingType: "EXACT", granularity: "AD", source: "x", confidence: 0.9, evidence: null, merchantConfirmed: true, ad: { id: "ad1", providerEntityId: "p", name: "Ad", targetScope: null }, campaign: { id: "c1", providerEntityId: "pc1", name: "Demo · Prospecting · Best sellers" }, group: null }] }, current: { commerce: { evidenceAvailable: true }, advertising: { spend: 600, providerConversionValue: 0 } }, comparison: {} });
const restock = finding(7, { status: "SEEN", ruleId: "stock_restock", area: "PRODUCTS", subject: { type: "PRODUCT", id: P.p2, name: "Product 2" }, title: "Product 2 needs a restock", decision: { action: "RESTOCK", target: { type: "PRODUCT", id: P.p2, name: "Product 2" }, change: { metric: "Units to order", from: 25, to: 120, percent: 3.8, unit: "UNITS", currency: null }, moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: "" }, because: [{ domain: "STOCK", summary: "25 units cover 14 days.", evidenceKeys: ["coverDays"] }], blockedBy: [], reviewAfterDays: 7, alsoConsidered: [] } });

for (const scenario of ["no-courier", "courier"] as const) {
  test(`demo ${scenario}: Products reads the server demo, with margin sort and filters, Unknown margins apart, and the product page with the stock x ads panel`, async ({ page }) => {
    const seen: { path: string; mode: string | undefined; scenario: string }[] = [];
    const track = (path: string, make: (s: string) => unknown) => (r: Request) => { seen.push({ path, mode: r.headers()["x-metrico-data-mode"], scenario: scenarioOf(r) }); return { json: make(scenarioOf(r)) }; };
    await setupApproved(page, {
      [`GET ${scope}/analytics/products/leaderboard`]: track("leaderboard", board),
      [`GET ${scope}/inventory/forecast`]: track("forecast", forecast),
      [`GET ${scope}/analytics/product-ads/unified/${P.p2}`]: track("ads", ads),
      [`GET ${scope}/findings`]: track("findings", (s) => ({ ...envelope(s), ...feed([restock]) })),
      [`GET ${scope}/findings/${restock.id}`]: track("finding", (s) => ({ ...envelope(s), ...restock, evidence: [{ key: "coverDays", label: "Days of cover", value: 14, unit: "DAYS", state: "KNOWN", source: "Demo stock" }], history: [], context: { goals: null, rules: [], seasons: [] } })),
    } as never);
    await page.goto("/app/products");
    await page.getByLabel("Data shown").selectOption(scenario === "courier" ? "bosta" : "no-courier");
    const live = page.getByTestId("demo-server-products");
    await expect(live).toBeVisible();
    await expect(live.getByTestId("margin-definition")).toHaveText("Margin is product revenue minus product cost, before ads, fees and return loss.");
    await expect(live.getByTestId(`margin-${P.p1}`)).toHaveText("65%");
    await expect(live.getByTestId(`margin-${P.p2}`)).toHaveText("45%");
    await expect(live.getByTestId(`margin-${P.p5}`)).toHaveText("20%");
    // Product 4 has no cost: its margin is Unknown and it is grouped apart, never 0%.
    await expect(live.getByTestId("margin-known")).not.toContainText("Product 4");
    await expect(live.getByTestId("margin-unknown")).toContainText("Product 4");
    await expect(live.getByTestId("margin-unknown")).toContainText("Some units have no cost");
    await expect(live.locator(".mx-kpi", { hasText: "Margin unknown" })).toContainText("1 product");
    await page.getByLabel("Sort products").selectOption("margin_low");
    const order = (await live.getByTestId("margin-known").getByRole("row").allInnerTexts()).join("|");
    expect(order.indexOf("Product 5")).toBeLessThan(order.indexOf("Product 2"));
    expect(order.indexOf("Product 2")).toBeLessThan(order.indexOf("Product 1"));
    await page.getByLabel("Filter products").selectOption("below");
    await page.getByLabel("Margin under percent").fill("50");
    await expect(live.getByTestId("margin-known")).toContainText("Product 5");
    await expect(live.getByTestId("margin-known")).not.toContainText("Product 1");
    await page.getByLabel("Filter products").selectOption("all");
    // The product page.
    await live.getByRole("button", { name: "Open Product 2" }).click();
    const drawer = page.getByTestId("product-drawer-demo-server");
    await expect(drawer.getByTestId("margin-definition")).toHaveText("Margin is product revenue minus product cost, before ads, fees and return loss.");
    await expect(drawer.getByTestId("breakdown-margin")).toContainText("Margin is product revenue minus product cost, before ads, fees and return loss.");
    await expect(drawer.getByTestId("product-breakdown")).toHaveAttribute("data-adds-up", "true");
    await expect(drawer.getByTestId("breakdown-contribution")).toContainText("USD 1,350");
    await expect(drawer.getByTestId("breakdown-adSpend")).toContainText("USD 600");
    await expect(drawer.getByTestId("breakdown-afterAds")).toContainText("USD 750");
    const panel = drawer.getByTestId("stock-ads");
    await expect(panel.locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("14.6 days");
    await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("14 days");
    await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("Store default, not confirmed");
    await expect(panel.getByTestId("stock-campaigns")).toContainText("Demo · Prospecting · Best sellers");
    await expect(panel.getByTestId(`stock-decision-${restock.id}`).getByTestId("decision-headline")).toHaveText("Restock: Product 2");
    await expect(panel.getByTestId("decision-stock")).toContainText("14 days");
    // Every read said it was demo and which store.
    expect(seen.length).toBeGreaterThan(4);
    for (const s of seen) { expect(s.mode, s.path).toBe("demo"); expect(s.scenario, s.path).toBe(scenario); }
  });
}

test("demo Products falls back to the local sample list when the server has no demo catalogue", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/analytics/products/leaderboard`]: { status: 404, json: { message: "No demo catalogue", code: "DEMO_CATALOG_MISSING" } } } as never);
  await page.goto("/app/products");
  await expect(page.getByRole("table", { name: "Product performance" })).toBeVisible();
  await expect(page.getByTestId("demo-server-products")).toHaveCount(0);
});
