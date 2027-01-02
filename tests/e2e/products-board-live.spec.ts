import { mkdirSync } from "node:fs";
import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { servePictures } from "./helpers/pictures";

/* AHM-310 and AHM-309 on real data: the Products explorer with filter chips, return rate, break-even ROAS and stock, and the discounts card. */
const scope = "/v1/stores/store_test_1";
const metrics = (over: Record<string, unknown> = {}) => ({ orderCount: 10, soldUnits: 20, refundedUnits: 2, netUnits: 18, productRevenue: 5000, refunds: 400, netProductRevenue: 4600, cogs: 1800, costCoverage: 1, contributionBeforeAds: 2800, marginPct: 60.9, ...over });
const item = (id: string, title: string, tags: string[], over: Record<string, unknown> = {}) => ({
  rank: 1, product: { id, title }, current: metrics(), comparison: metrics(), tags,
  returnRate: { value: 10, basis: "SHOPIFY_REFUNDS", unitsSold: 20, unitsRefunded: 2 }, breakEvenRoas: { value: 1.64, reason: null },
  stock: { state: "KNOWN", reason: null, available: 40, daysOfCover: 30, atRisk: false }, ...over,
});
const ALL = [
  item("p1", "Linen shirt", ["SELLING"]),
  item("p2", "Canvas tote", ["SELLING", "LOW_STOCK"], { stock: { state: "KNOWN", reason: null, available: 3, daysOfCover: 4, atRisk: true } }),
  item("p3", "Wool scarf", ["SELLING", "HIGH_RETURN_RATE"], { returnRate: { value: 35, basis: "SHOPIFY_REFUNDS", unitsSold: 20, unitsRefunded: 7 } }),
  item("p4", "Silk scarf", ["SELLING"], { current: metrics({ cogs: null, contributionBeforeAds: null, marginPct: null }), breakEvenRoas: { value: null, reason: "COST_OR_REVENUE_UNKNOWN" }, stock: { state: "UNKNOWN", reason: "NO_FORECAST", available: null, daysOfCover: null, atRisk: false } }),
  item("p5", "Sun hat", ["STALLED"], { current: metrics({ soldUnits: 0, refundedUnits: 0, netProductRevenue: 0, contributionBeforeAds: null, marginPct: null }), returnRate: { value: null, basis: "SHOPIFY_REFUNDS", unitsSold: 0, unitsRefunded: 0 } }),
];
const chipsOf = (): Record<string, number> => ({ ALL: 5, SELLING: 4, STALLED: 1, LOW_STOCK: 1, HIGH_RETURN_RATE: 1 });
const listFor = (filter: string | null) => {
  const items = filter && filter !== "ALL" ? ALL.filter((i) => (filter === "LOW_STOCK" ? i.tags.includes("LOW_STOCK") || i.tags.includes("OUT_OF_STOCK") : i.tags.includes(filter))) : ALL;
  return { currency: "USD", window: {}, ranking: { sort: "REVENUE", filter: filter ?? "ALL", chips: chipsOf(), storeReturnRate: 12.5, windowActiveProducts: 5 }, items };
};
const buyers = (n: number, back: number | null) => ({ firstTimeBuyers: n, cameBack: back === null ? null : Math.round(n * back), cameBackRate: back, enoughToJudge: back !== null });
const discounts = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-16", to: "2026-12-15" }, orders: { total: 100, discounted: 30, fullPrice: 70, discountedShare: 0.3 }, discountGiven: { amount: 1800, knownAmount: 1800, known: 30, total: 30 },
  margin: { discounted: { pct: 41.2, known: 28, total: 30 }, fullPrice: { pct: 58.4, known: 66, total: 70 } },
  firstTimeBuyers: { withDiscount: buyers(40, 0.25), fullPrice: buyers(6, null) },
  topCodes: [{ code: "WELCOME10", orders: 12, discountGiven: { amount: 600, knownAmount: 600 }, margin: { pct: 38.5, known: 12, total: 12 }, firstTimeBuyers: 8, cameBackRate: null, enoughToJudge: false }], note: "n", ...over,
});
const perf = { range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 42, products: [], returnLoss: { orders: 0, recognisedTotal: 0, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false };

async function open(page: Page, extra: Record<string, unknown> = {}) {
  const filters: (string | null)[] = [];
  await servePictures(page, "cdn.example.com");
  await setupApproved(page, {
    [`GET ${scope}/costs/returns/products`]: { json: perf },
    [`GET ${scope}/analytics/products/leaderboard`]: (r: Request) => { const f = new URL(r.url()).searchParams.get("filter"); filters.push(f); return { json: listFor(f) }; },
    [`GET ${scope}/customers/discounts`]: { json: discounts() },
    ...extra,
  } as never);
  await page.goto("/app/products");
  await goLive(page);
  const explorer = page.getByTestId("products-explorer-live");
  await expect(explorer).toBeVisible();
  return { explorer, filters };
}

test("the top of the real Products tab has net sales with cost coverage and the top products, like the sample data", async ({ page }) => {
  await open(page);
  const top = page.getByTestId("products-summary-live");
  await expect(top).toBeVisible();
  await expect(top.getByTestId("products-net-sales")).toContainText("Net sales from products");
  await expect(top.getByTestId("products-net-sales")).toContainText("products have a cost");
  await expect(top.getByTestId("products-top")).toBeVisible();
});

test("chips carry the server's counts, and each chip asks for its filter and shows that many rows", async ({ page }) => {
  const { explorer, filters } = await open(page);
  const table = explorer.getByRole("table", { name: "Product explorer" });
  const chips = explorer.getByRole("group", { name: "Product filters" }).getByRole("button");
  await expect(chips).toHaveText(["All (5)", "Selling (4)", "Stalled (1)", "Low or out of stock (1)", "High return rate (1)", "Has a next step"]);
  const counts = [5, 4, 1, 1, 1];
  for (let i = 0; i < 5; i++) {
    await chips.nth(i).click();
    await expect(chips.nth(i)).toHaveAttribute("aria-pressed", "true");
    await expect(table.locator("tbody tr")).toHaveCount(counts[i]!);
  }
  expect(filters).toContain("HIGH_RETURN_RATE");
  expect(filters).toContain("LOW_STOCK");
});

test("a missing cost is Add cost and Unknown, never 0; the status says what is wrong; the table has return rate, break-even ROAS and stock", async ({ page }) => {
  const { explorer } = await open(page);
  const table = explorer.getByRole("table", { name: "Product explorer" });
  const silk = table.getByRole("row", { name: /Silk scarf/ });
  await expect(silk.getByRole("link", { name: "Add cost" })).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
  await expect(silk).toContainText("Unknown");
  await expect(silk).not.toContainText("USD 0");
  await expect(table.getByRole("row", { name: /Canvas tote/ })).toContainText("Low stock");
  await expect(table.getByRole("row", { name: /Wool scarf/ })).toContainText("High return rate");
  await expect(table.getByRole("row", { name: /Sun hat/ })).toContainText("Stalled");
  await expect(table.getByRole("columnheader")).toHaveText(["Product", "Units", "Net revenue", "COGS", "Returns", "Profit", "Margin", "Status", "Next step", "Return rate", "B/E ROAS", "Stock now"]);
  await expect(explorer.getByTestId("break-even-p1")).toHaveText("1.64x");
  await expect(table.getByRole("row", { name: /Silk scarf/ }).getByText("Unknown").first()).toBeVisible();
  await expect(explorer.getByTestId("return-rate-p3")).toHaveText("35%");
  await expect(explorer.getByTestId("store-return-rate")).toContainText("12.5%");
  await expect(explorer.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("discounts: what they cost, margin with and without one, and first-time buyers with too few to judge", async ({ page }) => {
  await open(page);
  const card = page.getByRole("heading", { name: "Discounts" }).locator("xpath=ancestor::section[1]");
  await expect(card.getByTestId("live-discounts-cost")).toContainText("USD 1,800");
  await expect(card.getByTestId("live-discounts-cost")).toContainText("30 of 100 orders had a discount");
  await card.getByRole("tab", { name: "With vs without" }).click();
  await expect(page).toHaveURL(/discounts=margin/);
  await expect(card.getByTestId("live-discounts-margin")).toContainText("41.2%");
  await expect(card.getByTestId("live-discounts-margin")).toContainText("58.4%");
  await card.getByRole("tab", { name: "Discount buyers" }).click();
  const buyersTab = card.getByTestId("live-discounts-buyers");
  await expect(buyersTab).toContainText("25% came back");
  await expect(buyersTab).toContainText("too few to judge whether they came back");
  await expect(buyersTab.locator("li[data-code='WELCOME10']")).toContainText("12 orders, margin 38.5%");
});

test("discounts with an Unknown amount says so and never shows 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/customers/discounts`]: { json: discounts({ discountGiven: { amount: null, knownAmount: 900, known: 15, total: 30 }, margin: { discounted: { pct: null, known: 0, total: 30 }, fullPrice: { pct: 58.4, known: 66, total: 70 } } }) } });
  const card = page.getByRole("heading", { name: "Discounts" }).locator("xpath=ancestor::section[1]");
  await expect(card.getByTestId("live-discounts-cost")).toContainText("Unknown");
  await expect(card.getByTestId("live-discounts-cost")).toContainText("Only 15 of 30 orders have a discount amount");
  await expect(card.getByTestId("live-discounts-cost")).not.toContainText("900");
  await card.getByRole("tab", { name: "With vs without" }).click();
  await expect(card.getByTestId("live-discounts-margin")).toContainText("Unknown");
});

test("screenshots at 375 and 1440", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  const { explorer } = await open(page);
  await page.getByTestId("product-performance-live").screenshot({ path: `artifacts/visual/products-live-${testInfo.project.name}.png` });
});

test("the top of Products also has Sales from ads and Stock on advertised products, Unknown where the server cannot say", async ({ page }) => {
  const adItem = (id: string, title: string, spend: number | null, value: number | null, cover: number | null) => ({
    mapping: { exactMappedAdCount: 0, mappedSpendByMethod: null }, product: { id, shopifyProductId: id, title, status: "ACTIVE" },
    current: { advertising: { spend, providerConversionValue: value }, inventory: { daysCover: cover }, commerce: { contributionBeforeAds: null }, intelligence: { contributionAfterAds: null } },
  });
  const LOADED = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
  await open(page, { [`GET ${scope}/analytics/products/leaderboard`]: { json: { ...listFor(null), items: [item("a1", "Linen Shirt", ["SELLING"], { product: { id: "a1", title: "Linen Shirt", imageUrl: "https://cdn.example.com/a1.png" } })] } },
    [`GET ${scope}/analytics/products/images`]: { json: { items: [{ productId: LOADED, imageUrl: "https://cdn.example.com/loaded.png" }] } },
    [`GET ${scope}/ads/product-sales`]: { json: { currency: "USD", state: "PARTIAL", totals: { matched: 1300, mismatched: 250, noTag: 0, notKnown: null }, linesWithoutSales: 0, orders: { withEvidence: 30, total: 40 }, notes: [],
      items: [{ product: { id: "a1", title: "Linen Shirt" }, sales: 1250, matched: 1000, mismatched: 250, noTag: 0, notKnown: 0 }, { product: { id: "a2", title: "Wool Scarf" }, sales: 300, matched: 300, mismatched: 0, noTag: 0, notKnown: 0 }] } },
    [`GET ${scope}/analytics/product-ads/unified`]: { json: { summary: { currency: "USD", current: { reconciliation: null }, limitations: [] }, items: [adItem("a1", "Linen Shirt", 800, 3000, 9), adItem("a2", "Wool Scarf", 500, null, null), adItem(LOADED, "Denim Jacket", 300, null, 20)], pagination: { page: 1, limit: 50, total: 2, totalPages: 1 } } } });
  const sales = page.getByTestId("products-ad-sales");
  await expect(sales.locator('[data-part="matched"]')).toContainText("USD 1,300");
  await expect(sales.locator('[data-part="mismatched"]')).toContainText("USD 250");
  await expect(sales.locator('[data-part="no-tag"]')).toContainText("USD 0");
  await expect(sales.locator('[data-part="not-known"]')).toContainText("Unknown");
  await expect(sales.getByRole("list", { name: "Sales from ads by product" })).toContainText("USD 1,000 from campaigns that advertise it");
  await expect(sales.getByTestId("ad-sales-coverage")).toContainText("Based on 30 of 40 orders");
  await expect(sales).toContainText("Matched to a campaign");
  await expect(sales).toContainText("platforms");
  const stock = page.getByTestId("products-ad-stock");
  await expect(stock.locator('li[data-product="a1"]')).toContainText("9 days");
  await expect(stock.locator('li[data-product="a2"]')).toContainText("Unknown");
  // Every product has its picture beside its name: the one the store sent, or the loader's, or the plain drawing.
  await expect(stock.locator('li[data-product="a1"] img')).toHaveAttribute("src", "https://cdn.example.com/a1.png");
  await expect(stock.locator(`li[data-product="${LOADED}"] img`)).toHaveAttribute("src", "https://cdn.example.com/loaded.png");
  await expect(stock.getByRole("img", { name: "Wool Scarf" })).toBeVisible();
});

test("the list asks the server to include catalog products; a never-sold one shows its picture, real stock and a dash with the reason, and the next step is plain words", async ({ page }) => {
  const asked: string[] = [];
  const lamp = item("n1", "Quiet lamp", ["NO_SALES"], { advice: null, product: { id: "n1", title: "Quiet lamp", imageUrl: "https://cdn.example.com/lamp.png" }, current: metrics({ soldUnits: 0, refundedUnits: 0, netProductRevenue: 0, productRevenue: 0, contributionBeforeAds: 0, cogs: 0, marginPct: null }), returnRate: { value: null, basis: "SHOPIFY_REFUNDS", unitsSold: 0, unitsRefunded: 0 }, breakEvenRoas: { value: null, reason: "NOT_AVAILABLE" }, stock: { state: "KNOWN", reason: "CATALOG_TOTAL", available: 17, daysOfCover: null, atRisk: false } });
  const tote = item("p2", "Canvas tote", ["SELLING", "OUT_OF_STOCK"], { advice: "RESTOCK", stock: { state: "KNOWN", reason: null, available: 0, daysOfCover: null, atRisk: true } });
  const scarf = item("p3", "Wool scarf", ["SELLING", "HIGH_RETURN_RATE"], { advice: "CHECK_RETURNS" });
  const hat = item("p5", "Sun hat", ["STALLED"], { advice: "REVIEW_STALLED" });
  const { explorer } = await open(page, { [`GET ${scope}/analytics/products/leaderboard`]: (r: Request) => { asked.push(new URL(r.url()).searchParams.get("includeCatalog") ?? ""); return { json: { ...listFor(null), items: [ALL[0], tote, scarf, ALL[3], hat, lamp] } }; } });
  const row = explorer.getByRole("row", { name: /Quiet lamp/ });
  await expect(row).toContainText("No sales in this period");
  await expect(row).toContainText("17");
  await expect(row).not.toContainText("Unknown");
  await expect(row.getByTestId("no-sales-dash").first()).toHaveAttribute("title", "No sales in this period");
  await expect(row.locator("img")).toHaveAttribute("src", "https://cdn.example.com/lamp.png");
  expect(asked.length > 0 && asked.every((v) => v === "true")).toBe(true);
  await expect(explorer.getByTestId("next-step-p2")).toHaveText("Restock: out of stock");
  await expect(explorer.getByTestId("next-step-p3")).toHaveText("Check why returns are high");
  await expect(explorer.getByTestId("next-step-p5")).toHaveText("Sales slowed: review price or ads");
  await expect(explorer.getByTestId("next-step-n1")).toHaveCount(0);
  await explorer.getByRole("group", { name: "Product filters" }).getByRole("button", { name: /Has a next step/ }).click();
  await expect(explorer.getByRole("table", { name: "Product explorer" }).getByRole("row")).toHaveCount(4);
});

test("Products is one page: the product table above ad spend, and no view strip", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("navigation", { name: "Product views" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Recommendations" })).toHaveCount(0);
  const y = async (id: string) => (await page.locator(`#${id}`).boundingBox())!.y;
  await expect(page.locator("#products-ads")).toBeAttached();
  expect(await y("products-performance")).toBeLessThan(await y("products-ads"));
});

test("an old view link still opens the page and scrolls to its section", async ({ page }) => {
  await open(page);
  await page.goto("/app/business?tab=products&view=ads");
  await expect(page.locator("#products-ads")).toBeAttached();
  // It is the last section, so on a tall screen the page ends before it reaches the top: being on screen is what matters.
  await expect(page.locator("#products-ads")).toBeInViewport({ ratio: 0.5, timeout: 8000 });
});

test("each unknown sales figure says its reason, only a missing cost asks for a cost, and the total is the server's", async ({ page }) => {
  const none = { netProductRevenue: null, productRevenue: null, cogs: null, contributionBeforeAds: null, marginPct: null };
  const all = (code: string) => Object.fromEntries(Object.keys(none).map((k) => [k, code]));
  const items = [
    item("ok", "Linen shirt", ["SELLING"]),
    item("cost", "Silk scarf", ["SELLING"], { current: metrics({ cogs: null, contributionBeforeAds: null, marginPct: null, unknownReasons: { cogs: "MISSING_COST", contributionBeforeAds: "MISSING_COST", marginPct: "MISSING_COST" }, unknownRevenueLines: 0 }) }),
    item("lines", "Canvas tote", ["SELLING"], { current: metrics({ ...none, unknownReasons: all("UNREADABLE_LINES"), unknownRevenueLines: 3 }), breakEvenRoas: { value: null, reason: "UNREADABLE_LINES" } }),
    item("again", "Wool scarf", ["SELLING"], { current: metrics({ cogs: null, contributionBeforeAds: null, marginPct: null, recalculating: true, unknownReasons: { cogs: "RECALCULATING", contributionBeforeAds: "RECALCULATING", marginPct: "RECALCULATING" }, unknownRevenueLines: 0 }), breakEvenRoas: { value: null, reason: "RECALCULATING" } }),
  ];
  // It sold nothing, so it says nothing about having a cost.
  items.push(item("idle", "Rain coat", ["NO_SALES"], { current: metrics({ soldUnits: 0, netProductRevenue: 0, cogs: null, contributionBeforeAds: null, marginPct: null, unknownReasons: {} }) }));
  let totals: Record<string, unknown> = { netProductRevenue: null, reason: "UNREADABLE_LINES", unknownRevenueLines: 3, recalculating: true };
  const { explorer } = await open(page, { [`GET ${scope}/analytics/products/leaderboard`]: () => ({ json: { ...listFor(null), totals, items } }) });
  const row = (name: string) => explorer.locator("tbody tr").filter({ hasText: name });
  await expect(row("Silk scarf").getByRole("link", { name: "Add cost" })).toHaveCount(1);
  await expect(row("Canvas tote")).toContainText("3 order lines not readable");
  await expect(row("Canvas tote").getByRole("link", { name: "Add cost" })).toHaveCount(0);
  // Cost, profit, margin and break-even.
  await expect(row("Wool scarf").getByText("Being recalculated")).toHaveCount(4);
  await expect(row("Wool scarf").getByRole("link", { name: "Add cost" })).toHaveCount(0);
  await expect(explorer).not.toContainText(/UNREADABLE|RECALCULATING|MISSING_COST|NaN|USD 0\b/);
  const net = page.getByTestId("products-net-sales"), top = page.getByTestId("products-top");
  await expect(net).toContainText("Unknown");
  await expect(net).toContainText("3 order lines could not be read, so this is not known.");
  // Only the shirt and the silk scarf can be judged: the other two are not "without a cost".
  await expect(net).toContainText("1 of 2 products have a cost");
  await expect(top.getByRole("listitem").filter({ hasText: "Canvas tote" })).toContainText("Unknown");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // The whole filter, not the sum of the rows on screen.
  totals = { netProductRevenue: 98_765, reason: null, unknownRevenueLines: 0, recalculating: false };
  await page.reload();
  await expect(net).toContainText("USD 98,765");
});

/* ---- with a courier: money of delivered orders ---- */
const PID = "11111111-1111-4111-8111-111111111111";
const delivered = () => ({
  ...listFor(null), revenueBasis: "DELIVERED",
  totals: { netProductRevenue: 9200, reason: null, unknownRevenueLines: 0, recalculating: false, current: { delivery: { countedUnits: 36, waitingUnits: 9, notDeliveredUnits: 3 } } },
  items: [
    item(PID, "Linen shirt", ["SELLING"], { current: metrics({ delivery: { countedUnits: 14, waitingUnits: 4, notDeliveredUnits: 2 } }) }),
    item("p2", "Canvas tote", ["SELLING"], { current: metrics({ soldUnits: 5, netUnits: 0, netProductRevenue: 0, cogs: 0, contributionBeforeAds: 0, marginPct: null, delivery: { countedUnits: 0, waitingUnits: 5, notDeliveredUnits: 0 } }), breakEvenRoas: { value: null, reason: "NO_REVENUE" } }),
  ],
});

test("with a courier the list says once that money counts delivered orders, and shows what is on its way beside the units", async ({ page }) => {
  const { explorer } = await open(page, { [`GET ${scope}/analytics/products/leaderboard`]: { json: delivered() } });
  await expect(explorer.getByTestId("delivered-note")).toHaveCount(1);
  await expect(explorer.getByTestId("delivered-note")).toContainText("those of delivered orders only");
  const shirt = explorer.getByRole("row", { name: /Linen shirt/ }), tote = explorer.getByRole("row", { name: /Canvas tote/ });
  await expect(shirt.getByTestId("delivery-units")).toHaveText("4 on their way2 not delivered");
  await expect(shirt.getByRole("cell").nth(1)).toContainText("20");
  // Ordered, not delivered yet: there is no margin to work out, which is not a missing cost.
  await expect(tote.getByTestId("delivery-units")).toHaveText("5 on their way");
  await expect(tote).not.toContainText("Unknown");
  await expect(page.getByTestId("products-net-sales")).toContainText("Delivered orders only");
  await expect(page.getByTestId("products-net-sales")).toContainText("Units: 9 on their way · 3 not delivered");
});

test("without a courier nothing is said about delivery", async ({ page }) => {
  const { explorer } = await open(page);
  await expect(explorer.getByRole("row", { name: /Linen shirt/ })).toBeVisible();
  await expect(page.getByTestId("delivered-note")).toHaveCount(0);
  await expect(page.getByTestId("delivery-units")).toHaveCount(0);
  await expect(page.getByTestId("products-net-sales")).not.toContainText("Delivered orders only");
});
