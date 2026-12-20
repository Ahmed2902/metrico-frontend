import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Products > Performance and the product drawer on real data: the store's cost model, the same one the Money statement uses. */
const scope = "/v1/stores/store_test_1";
const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const P3 = "33333333-3333-4333-8333-333333333333";
const V1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const V2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const row = (id: string | null, title: string, over: Record<string, unknown> = {}) => ({
  productId: id, title, unitsSold: 10, unitsRefunded: 1, unitsRestocked: 1, netRevenue: 4500, netRevenueKnownSubtotal: 4500, revenueStatus: "KNOWN",
  netCogs: 1800, netCogsKnownSubtotal: 1800, cogsStatus: "KNOWN", mixedCurrencies: false, ...over,
});
const perf = (products: unknown[], over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 42, products,
  returnLoss: { orders: 3, recognisedTotal: 250, pendingTotal: 80, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false, ...over,
});
const detail = (id: string, title: string) => ({
  window: { from: "2026-11-09", to: "2026-12-06" }, currency: "USD", methodology: "x",
  product: { id, shopifyProductId: "1", title, handle: "linen", status: "ACTIVE", vendor: "Nile Linen", productType: "Shirts", tracksInventory: true, totalInventory: 17, imageUrl: null, tags: [],
    variants: [{ id: V1, shopifyVariantId: "1", title: "Small", displayName: "Linen Shirt - Small", sku: "LS-S", price: "450.00", compareAtPrice: null, availableForSale: true, inventoryQuantity: 12 }, { id: V2, shopifyVariantId: "2", title: "Large", displayName: "Linen Shirt - Large", sku: null, price: "450.00", compareAtPrice: null, availableForSale: false, inventoryQuantity: 5 }],
    collections: [{ id: "c1", title: "Summer", handle: "summer" }] },
  current: {}, comparison: {}, change: {},
});
const variantRow = (variantId: string, title: string, cost: number | null, over: Record<string, unknown> = {}) => ({
  variantId, product: { id: P1, title: "Linen Shirt", status: "ACTIVE" }, variant: { title, displayName: `Linen Shirt - ${title}`, sku: null },
  stock: { state: "KNOWN", available: 5, units: 5, oversold: false }, unitCost: { state: cost === null ? "UNKNOWN" : "KNOWN", amount: cost, baseCost: cost, customCost: null, customItems: [], source: "SHOPIFY", currency: "USD" }, value: { amount: null, state: "UNKNOWN", reason: null }, cover: { daysOfCover: null, unitsPerDay: null, forecastState: "NONE" }, slowMoving: null, ...over,
});

async function open(page: Page, routes: Record<string, unknown>, opts: { role?: string; path?: string; tab?: boolean } = {}) {
  const calls: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/v1/stores/")) calls.push(`${r.method()} ${u.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, "")}`); });
  await setupApproved(page, { ...(opts.role ? { "GET /v1/stores": { json: { stores: [{ ...testStore, role: opts.role }] } } } : {}), ...routes } as never);
  await page.goto(opts.path ?? "/app/products");
  await goLive(page);
  if (opts.tab !== false) await page.getByRole("navigation", { name: "Product views" }).getByRole("link", { name: "Performance" }).click();
  return calls;
}
const base = (products: unknown[], over: Record<string, unknown> = {}) => ({ [`GET ${scope}/costs/returns/products`]: { json: perf(products, over) } });

test("each product has net revenue, cost, contribution and refunds from the store's own data; the totals add up", async ({ page }) => {
  await open(page, base([row(P1, "Linen Shirt"), row(P2, "Canvas Tote", { netRevenue: 1000, netRevenueKnownSubtotal: 1000, netCogs: 400, netCogsKnownSubtotal: 400, unitsSold: 4, unitsRefunded: 0 })]));
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const live = page.getByTestId("product-performance-live");
  const shirt = live.getByRole("row", { name: /Linen Shirt/ });
  await expect(shirt).toContainText("USD 4,500");
  await expect(shirt).toContainText("USD 1,800");
  await expect(shirt).toContainText("USD 2,700");
  await expect(shirt).toContainText("10.0%");
  await expect(shirt).toContainText("1 refunded");
  // 4,500 + 1,000 = 5,500 revenue; 1,800 + 400 = 2,200 cost; 3,300 contribution.
  await expect(live.locator(".mx-kpi", { has: page.getByText("Net revenue", { exact: true }) })).toContainText("USD 5,500");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Cost of goods", { exact: true }) })).toContainText("USD 2,200");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Contribution before ads", { exact: true }) })).toContainText("USD 3,300");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Return loss", { exact: true }) })).toContainText("USD 250");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Net revenue", { exact: true }) })).toContainText("42 orders");
});

test("a product with a unit that has no cost has an Unknown contribution, never 0 and never revenue minus part of the cost", async ({ page }) => {
  await open(page, base([row(P1, "Linen Shirt"), row(P2, "Canvas Tote", { netCogs: null, netCogsKnownSubtotal: 300, cogsStatus: "INCOMPLETE" }), row(P3, "Wool Scarf", { netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: "INCOMPLETE" })]));
  const live = page.getByTestId("product-performance-live");
  const tote = live.getByRole("row", { name: /Canvas Tote/ });
  await expect(tote).toContainText("At least USD 300");
  await expect(tote.locator("[data-value-state='unknown']")).toHaveCount(1);
  await expect(tote.getByRole("link", { name: "Add cost" })).toHaveAttribute("href", "/app/settings?tab=costs");
  const scarf = live.getByRole("row", { name: /Wool Scarf/ });
  await expect(scarf.locator("[data-value-state='unknown']")).toHaveCount(2);
  const cogs = live.locator(".mx-kpi", { has: page.getByText("Cost of goods", { exact: true }) });
  await expect(cogs).toContainText("At least USD 2,100");
  await expect(cogs).toContainText("2 of 3 products have units with no cost");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Contribution before ads", { exact: true }) })).toContainText("Unknown");
  await expect(page.getByTestId("performance-notes")).toContainText("2 products have units with no cost");
});

test("revenue with an unknown line reads At least; mixed currencies are not added in; unallocated refunds and a cut-off are said", async ({ page }) => {
  await open(page, base([row(P1, "Linen Shirt", { netRevenue: null, netRevenueKnownSubtotal: 3000, revenueStatus: "INCOMPLETE" }), row(P2, "Canvas Tote", { mixedCurrencies: true }), row(null, "Old gift card")], { unallocatedRefunds: 2, truncated: true }));
  const live = page.getByTestId("product-performance-live");
  await expect(live.getByRole("row", { name: /Linen Shirt/ })).toContainText("At least USD 3,000");
  const tote = live.getByRole("row", { name: /Canvas Tote/ });
  await expect(tote.locator("[data-value-state='unknown']")).toHaveCount(3);
  await expect(live.getByRole("row", { name: /Old gift card/ })).toContainText("Not linked to a product");
  await expect(live.getByRole("button", { name: "Open Old gift card" })).toHaveCount(0);
  const notes = page.getByTestId("performance-notes");
  await expect(notes).toContainText('revenue reads "At least"');
  await expect(notes).toContainText("more than one currency");
  await expect(notes).toContainText("2 refunds carry money but no product lines");
  await expect(notes).toContainText("more orders than this view reads");
});

test("no sales in the range says so; a failed read shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/costs/returns/products`]: () => (fail ? { status: 500, json: { message: "Could not read returns", code: "INTERNAL" } } : { json: perf([]) }) });
  await expect(page.getByText("Could not load product performance")).toBeVisible();
  await expect(page.getByText("Could not read returns")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No products sold in this range")).toBeVisible();
});

test("a viewer sees Not available for your role, and the money endpoints are never asked", async ({ page }) => {
  const calls = await open(page, base([row(P1, "Linen Shirt")]), { role: "VIEWER" });
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("product-performance-live")).toHaveCount(0);
  expect(calls.filter((c) => c.includes("/costs/"))).toHaveLength(0);
});

const drawerRoutes = (products: unknown[]) => ({
  ...base(products),
  [`GET ${scope}/analytics/products/${P1}`]: { json: detail(P1, "Linen Shirt") },
  [`GET ${scope}/inventory/valuation`]: { json: { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", currency: "USD" }, slowMovingDays: 90, totals: {}, slowMoving: {}, groupBy: "variant", items: [variantRow(V1, "Small", 180), variantRow(V2, "Large", null), { ...variantRow("zzzzzzzz-zzzz-4zzz-8zzz-zzzzzzzzzzzz", "Other", 99), product: { id: P2, title: "Linen Shirt Pro", status: "ACTIVE" } }], pagination: { page: 1, limit: 100, total: 3 }, notes: [] } },
});

test("the drawer asks the server for this product's variants only, not a search by title", async ({ page }) => {
  await open(page, drawerRoutes([row(P1, "Linen Shirt")]));
  await page.getByRole("button", { name: "Open Linen Shirt" }).click();
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
  const reads: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/inventory/valuation")) reads.push(new URL(r.url()).search); });
  await page.reload();
  await expect(page.getByTestId("product-unit-costs")).toBeVisible();
  expect(reads.length).toBeGreaterThan(0);
  for (const q of reads) { expect(q).toContain(`productId=${P1}`); expect(q).not.toContain("search="); }
  
});

test("each product shows its own currency; products in different currencies get no total", async ({ page }) => {
  await open(page, base([row(P1, "Linen Shirt", { currency: "EGP" }), row(P2, "Canvas Tote", { currency: "USD", netRevenue: 100, netRevenueKnownSubtotal: 100, netCogs: 40, netCogsKnownSubtotal: 40 })], { returnLoss: { orders: 1, recognisedTotal: 75, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false, currency: "GBP" } }));
  const live = page.getByTestId("product-performance-live");
  await expect(live.getByRole("row", { name: /Linen Shirt/ })).toContainText("EGP 4,500");
  await expect(live.getByRole("row", { name: /Canvas Tote/ })).toContainText("USD 100");
  for (const label of ["Net revenue", "Cost of goods", "Contribution before ads"]) await expect(live.locator(".mx-kpi", { has: page.getByText(label, { exact: true }) })).toContainText("Unknown");
  await expect(page.getByTestId("performance-notes")).toContainText("more than one currency, so totals are not shown");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Return loss", { exact: true }) })).toContainText("GBP 75");
});

test("opening a product shows the same numbers as its row, what a unit costs, and its variants and stock", async ({ page }) => {
  await open(page, drawerRoutes([row(P1, "Linen Shirt")]));
  await page.getByRole("button", { name: "Open Linen Shirt" }).click();
  const drawer = page.getByTestId("product-drawer-live");
  await expect(drawer).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`productId=${P1}`));
  await expect(drawer).toContainText("Linen Shirt");
  await expect(drawer).toContainText("Nile Linen · Shirts");
  await expect(drawer.locator(".mx-kpi", { has: page.getByText("Net revenue", { exact: true }) })).toContainText("USD 4,500");
  await expect(drawer.locator(".mx-kpi", { has: page.getByText("Contribution before ads", { exact: true }) })).toContainText("USD 2,700");
  await expect(drawer.locator(".mx-kpi", { has: page.getByText("Refund rate", { exact: true }) })).toContainText("10.0%");
  const costs = drawer.getByTestId("product-unit-costs");
  await expect(costs.locator(`[data-variant="${V1}"]`)).toContainText("USD 180");
  await expect(costs.locator(`[data-variant="${V2}"]`)).toContainText("Unknown");
  await expect(costs.locator(`[data-variant="${V2}"]`).getByRole("link", { name: "Add cost" })).toHaveAttribute("href", "/app/settings?tab=costs");
  // Only this product's variants: the other product's cost is not listed.
  await expect(costs.locator("li")).toHaveCount(2);
  const variants = drawer.getByRole("table", { name: "Variants" });
  await expect(variants.getByRole("row", { name: /Small/ })).toContainText("12");
  await expect(variants.getByRole("row", { name: /Large/ })).toContainText("No SKU");
  await expect(variants.getByRole("row", { name: /Large/ })).toContainText("No");
  await expect(drawer).toContainText("Summer");
});

test("a product with no orders in the range says so instead of showing zeros", async ({ page }) => {
  await open(page, drawerRoutes([row(P2, "Canvas Tote")]), { path: `/app/products?productId=${P1}`, tab: false });
  const drawer = page.getByTestId("product-drawer-live");
  await expect(drawer.getByTestId("product-no-sales")).toContainText("No orders for this product");
  // The Stock and ads panel has its own tiles: this is about the performance figures.
  await expect(drawer.getByRole("region", { name: "Performance in this date range" })).toHaveCount(0);
  await expect(drawer.getByTestId("product-unit-costs")).toBeVisible();
});

test("a viewer's drawer has the product and its stock, with no prices, costs or revenue and no money request", async ({ page }) => {
  const calls = await open(page, drawerRoutes([row(P1, "Linen Shirt")]), { role: "VIEWER", path: `/app/products?productId=${P1}`, tab: false });
  const drawer = page.getByTestId("product-drawer-live");
  await expect(drawer).toContainText("Linen Shirt");
  const variants = drawer.getByRole("table", { name: "Variants" });
  await expect(variants.getByRole("row", { name: /Small/ })).toContainText("12");
  await expect(variants.getByRole("columnheader", { name: "Price" })).toHaveCount(0);
  await expect(drawer.getByRole("region", { name: "Performance in this date range" })).toHaveCount(0);
  await expect(drawer.getByTestId("product-unit-costs")).toHaveCount(0);
  expect(calls.filter((c) => c.includes("/costs/") || c.includes("/valuation"))).toHaveLength(0);
});

test("a failed drawer read says so and retries", async ({ page }) => {
  let fail = true;
  await open(page, { ...drawerRoutes([row(P1, "Linen Shirt")]), [`GET ${scope}/analytics/products/${P1}`]: () => (fail ? { status: 500, json: { message: "Could not read the product", code: "INTERNAL" } } : { json: detail(P1, "Linen Shirt") }) }, { path: `/app/products?productId=${P1}`, tab: false });
  await expect(page.getByText("Could not load this product")).toBeVisible();
  fail = false;
  await page.getByRole("dialog").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
});
