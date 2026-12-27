import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testBillingState, testStore } from "./helpers/mock-api";
import { feed, finding } from "./helpers/home-live-fixture";

/* The product page's Stock and ads panel on real data: days of cover, lead time and supplier with where each came from, the campaigns mapped to the product, its share
   of the mapped spend, and the decision that joins them with the stock numbers inline. Unknown says what is missing; a viewer sees no money. */
const scope = "/v1/stores/store_test_1";
const P1 = "11111111-1111-4111-8111-111111111111";
const V1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const V2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const productDetail = () => ({
  window: { from: "2026-11-09", to: "2026-12-06" }, currency: "USD", methodology: "x",
  product: { id: P1, shopifyProductId: "1", title: "Linen Shirt", handle: "linen", status: "ACTIVE", vendor: "Nile Linen", productType: "Shirts", tracksInventory: true, totalInventory: 17, imageUrl: null, tags: [],
    variants: [{ id: V1, shopifyVariantId: "1", title: "Small", displayName: "Linen Shirt - Small", sku: "LS-S", price: "450.00", compareAtPrice: null, availableForSale: true, inventoryQuantity: 12 }, { id: V2, shopifyVariantId: "2", title: "Large", displayName: "Linen Shirt - Large", sku: null, price: "450.00", compareAtPrice: null, availableForSale: true, inventoryQuantity: 5 }],
    collections: [] },
  current: {}, comparison: {}, change: {},
});
const forecast = (variantId: string, title: string, over: Record<string, unknown> = {}, planning: Record<string, unknown> = {}, sources: Record<string, unknown> = {}) => ({
  contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", demandWindow: { from: "2026-11-09", to: "2026-12-06", days: 28 } }, thresholds: { minHistoryDays: 14, reorderSoonDays: 7, velocityWindows: [7, 28, 90] }, seasonality: { label: "x", items: [] }, notes: [],
  item: { variantId, product: { id: P1, title: "Linen Shirt", status: "ACTIVE" }, variant: { title, displayName: `Linen Shirt - ${title}`, sku: null }, supplier: "Nile Linen Co", planningSources: { leadTimeDays: "PRODUCT", safetyBufferDays: "STORE", supplierName: "PRODUCT", ...sources }, unitsLast28: 56,
    forecast: { state: "FORECAST", reason: null, status: "OK", stock: { available: 12, incoming: 0, position: 12 }, unitsPerDay: 2, daysOfCover: 6, daysOfCoverWithIncoming: 6, stockOutDate: "2026-12-12", stockOutDateWithIncoming: "2026-12-12", reorderPoint: 40, daysUntilReorder: -2, reorderDate: "2026-12-04", stockOutBeforeRestock: true,
      planning: { leadTimeDays: 14, safetyBufferDays: 3, coverDays: 30, merchantConfirmed: true, ...planning }, confidence: { level: "HIGH", reasons: [] }, variability: { weeks: 4, weeklyCv: 0.1 }, velocityState: "KNOWN", ...over },
  },
  history: { note: "x", days: [] },
});
const mapping = (campaigns: { id: string; name: string; type?: string }[]) => ({
  currency: "USD", summary: { currency: "USD", current: { reconciliation: { state: "KNOWN", reconciles: true, total: { spend: 1500 }, mapped: { spend: 1000, share: 0.67 }, unmapped: { spend: 500, share: 0.33 } } } },
  product: { id: P1, shopifyProductId: "1", title: "Linen Shirt", status: "ACTIVE" },
  mapping: { confidence: 0.9, merchantConfirmed: true, exactMappedAdCount: campaigns.length, limitations: [], evidence: campaigns.map((c, i) => ({ provider: "META", account: { id: "a1", name: "Main" }, mappingType: c.type ?? "EXACT", granularity: "AD", source: "x", confidence: 0.9, evidence: null, merchantConfirmed: true, ad: { id: `ad${i}`, providerEntityId: `p${i}`, name: `Ad ${i}`, targetScope: null }, campaign: { id: c.id, providerEntityId: `pc-${c.id}`, name: c.name }, group: null })) },
  current: { commerce: { evidenceAvailable: true }, advertising: { spend: 400, providerConversionValue: 0 } }, comparison: {},
});
const decision = (over: Record<string, unknown> = {}) => ({
  action: "HOLD", target: { type: "PRODUCT", id: P1, name: "Linen Shirt" }, change: { metric: "Units to order", from: 40, to: 120, percent: 2, unit: "UNITS", currency: null },
  moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: "" },
  because: [{ domain: "STOCK", summary: "Stock runs out in 6 days, before an order could arrive.", evidenceKeys: ["coverDays", "leadTimeDays", "supplier"] }, { domain: "ADS", summary: "Campaign Winter sale is pushing it.", evidenceKeys: [] }],
  blockedBy: [{ code: "STOCK_WOULD_RUN_OUT", message: "Order 120 units by 20 Dec before raising Winter sale." }], reviewAfterDays: 7, alsoConsidered: [], ...over,
});
const evidence = [
  { key: "coverDays", label: "Days of cover", value: 6, unit: "DAYS", state: "KNOWN", source: "Shopify stock" },
  { key: "leadTimeDays", label: "Lead time", value: 14, unit: "DAYS", state: "KNOWN", source: "Your setting" },
  { key: "supplier", label: "Supplier", value: null, unit: "TEXT", state: "UNKNOWN", source: "Your setting" },
];
const decisionFinding = (decisionOver: Record<string, unknown> = {}) => finding(7, { status: "SEEN", ruleId: "stock_ads_scale_blocked", area: "ADS", subject: { type: "PRODUCT", id: P1, name: "Linen Shirt" }, title: "Hold the raise on Winter sale: stock is short", decision: decision(decisionOver) });

async function open(page: Page, routes: Record<string, unknown>, role = "OWNER", billing: unknown = testBillingState) {
  const calls: string[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/v1/stores/")) calls.push(u.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, "")); });
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } },
    [`GET ${scope}/billing`]: { json: billing },
    [`GET ${scope}/analytics/products/${P1}`]: { json: productDetail() },
    [`GET ${scope}/inventory/valuation`]: { json: { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", currency: "USD" }, slowMovingDays: 90, totals: {}, slowMoving: {}, groupBy: "variant", items: [] } },
    [`GET ${scope}/costs/returns/products`]: { json: { range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 1, products: [], returnLoss: { orders: 0, recognisedTotal: 0, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false } },
    ...routes,
  } as never);
  await page.goto(`/app/products?productId=${P1}`);
  await goLive(page);
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
  return calls;
}
const all = (over: Record<string, unknown> = {}) => ({
  [`GET ${scope}/inventory/forecast/${V1}`]: { json: forecast(V1, "Small") },
  [`GET ${scope}/inventory/forecast/${V2}`]: { json: forecast(V2, "Large", { daysOfCover: 20, status: "OK" }) },
  [`GET ${scope}/analytics/product-ads/unified/${P1}`]: { json: mapping([{ id: "c1", name: "Winter sale" }, { id: "c2", name: "Spring drop" }, { id: "c3", name: "Shared one", type: "SHARED" }]) },
  [`GET ${scope}/findings`]: { json: feed([decisionFinding(), finding(8, { status: "SEEN" })]) },
  [`GET ${scope}/findings/${decisionFinding().id}`]: { json: { ...decisionFinding(), evidence, history: [], context: { goals: null, rules: [], seasons: [] } } },
  ...over,
});

test("the panel shows the least days of cover, lead time and supplier with where each came from, the mapped campaigns and spend share, and the decision with the stock inline", async ({ page }) => {
  await open(page, all());
  const panel = page.getByTestId("stock-ads");
  await expect(panel.locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("6 days");
  await expect(panel.locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("Least cover: Linen Shirt - Small");
  await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("14 days");
  await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("From its product, confirmed");
  await expect(panel.locator(".mx-kpi", { hasText: "Supplier" })).toContainText("Nile Linen Co");
  await expect(panel.getByTestId("stock-variants")).toContainText("Large");
  await expect(panel.getByTestId("stock-ads-spend")).toContainText("USD 400");
  await expect(panel.getByTestId("stock-ads-spend")).toContainText("40% of the spend mapped to products");
  await expect(panel.getByTestId("stock-campaigns")).toContainText("Winter sale");
  await expect(panel.getByTestId("stock-campaigns")).toContainText("Spring drop");
  await expect(panel.getByTestId("stock-campaigns")).not.toContainText("Shared one");
  const d = panel.getByTestId(`stock-decision-${decisionFinding().id}`);
  await expect(d.getByTestId("decision-headline")).toHaveText("Hold: Linen Shirt");
  await expect(d.getByTestId("decision-change")).toHaveText("Units to order: 40 to 120 (+200%)");
  await expect(d.getByTestId("decision-blocked")).toContainText("Order 120 units by 20 Dec before raising Winter sale.");
  const stock = d.getByTestId("decision-stock");
  await expect(stock).toContainText("Days of cover");
  await expect(stock).toContainText("6 days");
  await expect(stock).toContainText("Lead time");
  await expect(stock.locator(".mx-unknown")).toContainText("Unknown");
  await expect(d.getByTestId("decision-stake")).toContainText("Can't price this yet");
});

test("a missing lead time and unknown cover say what is missing and where to fill it, and never show 0", async ({ page }) => {
  await open(page, all({
    [`GET ${scope}/inventory/forecast/${V1}`]: { json: forecast(V1, "Small", { state: "NOT_ENOUGH_HISTORY", reason: "Only 5 days of sales.", daysOfCover: null, status: null }, { leadTimeDays: 0, merchantConfirmed: false }, { leadTimeDays: "NONE" }) },
    [`GET ${scope}/inventory/forecast/${V2}`]: { json: forecast(V2, "Large", { state: "NOT_ENOUGH_HISTORY", reason: "Only 5 days of sales.", daysOfCover: null, status: null }, { leadTimeDays: 0, merchantConfirmed: false }, { leadTimeDays: "NONE" }) },
    [`GET ${scope}/findings`]: { json: feed([]) },
  }));
  const panel = page.getByTestId("stock-ads");
  await expect(panel.locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("Unknown");
  await expect(panel.getByTestId("stock-cover-missing")).toContainText("Only 5 days of sales.");
  await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("Unknown");
  await expect(panel.getByTestId("stock-lead-missing")).toContainText("No lead time is saved");
  await expect(panel.getByTestId("stock-lead-missing").getByRole("link", { name: "Set the days for every product" })).toHaveAttribute("href", /tab=products#lead-times/);
  await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).not.toContainText("0 days");
  await expect(panel.getByTestId("stock-decisions")).toHaveCount(0);
});

test("a product with no exactly-mapped ads says so and links to mapping", async ({ page }) => {
  await open(page, all({ [`GET ${scope}/analytics/product-ads/unified/${P1}`]: { json: mapping([{ id: "c3", name: "Shared one", type: "SHARED" }]) } }));
  await expect(page.getByTestId("stock-ads-none")).toContainText("No ad is mapped to this product");
  await expect(page.getByTestId("stock-ads-none").getByRole("link", { name: "Map ads to products" })).toHaveAttribute("href", /tab=creatives/);
  await expect(page.getByTestId("stock-campaigns")).toHaveCount(0);
});

test("a variant whose forecast could not be read is counted, not hidden", async ({ page }) => {
  await open(page, all({ [`GET ${scope}/inventory/forecast/${V2}`]: { status: 500, json: { message: "boom", code: "INTERNAL" } } }));
  await expect(page.getByTestId("stock-partial")).toContainText("1 of 2 variants could not be read");
  await expect(page.getByTestId("stock-ads").locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("6 days");
});

test("a viewer sees the stock and no ad spend, no spend request and no money in the decision", async ({ page }) => {
  const calls = await open(page, all({ [`GET ${scope}/findings`]: { json: feed([decisionFinding({ change: { metric: "Units to order", from: 40, to: 120, percent: 2, unit: "UNITS", currency: null } })]) } }), "VIEWER");
  const panel = page.getByTestId("stock-ads");
  await expect(panel.locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("6 days");
  await expect(panel).toContainText("Ad spend: Not available for your role.");
  await expect(panel.getByTestId("stock-ads-spend")).toHaveCount(0);
  expect(calls.filter((c) => c.includes("product-ads"))).toEqual([]);
  await expect(panel.getByTestId("decision-stake")).toHaveCount(0);
});

test("on a plan without ad-level reads the stock and the decision show, and the ads part says it is Pro and makes no request", async ({ page }) => {
  const ess = { ...testBillingState, effectivePlan: "ESSENTIALS", entitlements: { ...testBillingState.entitlements, productAds: false } };
  const calls = await open(page, all(), "OWNER", ess);
  await expect(page.getByTestId("stock-ads-pro")).toContainText("included in Pro");
  await expect(page.getByTestId("stock-ads").locator(".mx-kpi", { hasText: "Days of cover" })).toContainText("6 days");
  await expect(page.getByTestId("stock-decisions")).toBeVisible();
  expect(calls.filter((c) => c.includes("product-ads"))).toEqual([]);
});

/* ---- the days, typed by the merchant ---- */
const defaults = (over: Record<string, unknown> = {}) => ({ leadTimeDays: 14, safetyBufferDays: 7, supplierName: null, lowStockThreshold: 5, slowMovingDays: 90, merchantConfirmed: false, reviewedAt: null, ...over });
const own = (leadTimeDays: number | null, safetyBufferDays: number | null) => ({ id: "o1", scope: "PRODUCT", productId: P1, variantId: null, productTitle: "Linen Shirt", variantTitle: null, leadTimeDays, safetyBufferDays, supplierName: "Nile Linen Co", updatedAt: "2026-12-06T10:00:00.000Z" });
const planning = (overrides: unknown[], over: Record<string, unknown> = {}) => ({ defaults: defaults(over), overrides, resolutionOrder: ["VARIANT", "PRODUCT", "STORE"] });
type Asked = { postDataJSON(): Record<string, unknown> };
/** A server that keeps the days: the forecast after a save uses them. */
function keepsDays(start: { lead: number | null; safety: number | null }, over: Record<string, unknown> = {}, refuse = 0) {
  const now = { ...start }, sent: Record<string, unknown>[] = [];
  return { sent, routes: all({
    [`GET ${scope}/inventory/planning`]: () => ({ json: planning(now.lead === null && now.safety === null ? [] : [own(now.lead, now.safety)], over) }),
    [`PUT ${scope}/inventory/planning/overrides`]: (r: Asked) => {
      const b = r.postDataJSON(); sent.push(b);
      if (refuse) return { status: refuse, json: { message: "no", code: "FORBIDDEN" } };
      if ("leadTimeDays" in b) now.lead = b.leadTimeDays as number | null;
      if ("safetyBufferDays" in b) now.safety = b.safetyBufferDays as number | null;
      return { json: own(now.lead, now.safety) };
    },
    [`GET ${scope}/inventory/forecast/${V1}`]: () => ({ json: forecast(V1, "Small", (now.lead ?? 14) >= 30 ? { status: "REORDER_NOW", reorderDate: "2026-12-01", stockOutBeforeRestock: true } : { status: "OK", reorderDate: "2026-12-20", stockOutBeforeRestock: false }, { leadTimeDays: now.lead ?? 14 }, { leadTimeDays: now.lead === null ? "STORE" : "PRODUCT" }) }),
  }) };
}

test("the merchant types how long the product takes to arrive, and the advice changes in place", async ({ page }) => {
  const { sent, routes } = keepsDays({ lead: null, safety: null });
  await open(page, routes);
  const panel = page.getByTestId("stock-ads"), form = panel.getByTestId("product-lead-times"), lead = form.getByLabel("Days for this product to arrive");
  await expect(lead).toHaveValue("");
  await expect(lead).toHaveAttribute("placeholder", "14");
  await expect(form).toContainText("Metrico's starting value, not confirmed by you: 14 days");
  await expect(panel.getByTestId("stock-order-advice")).toContainText("Enough stock for now The last day to order in time: Dec 20.");
  await lead.fill("soon");
  await form.getByRole("button", { name: "Save days" }).click();
  await expect(form.getByRole("alert")).toBeVisible();
  expect(sent).toEqual([]);
  await lead.fill("30");
  await form.getByRole("button", { name: "Save days" }).click();
  // Only the box that changed is sent.
  await expect.poll(() => sent).toEqual([{ productId: P1, leadTimeDays: 30 }]);
  await expect(panel.getByTestId("stock-order-advice")).toContainText("Order now The last day to order in time: Dec 1. Stock is expected to run out");
  await expect(panel.locator(".mx-kpi", { hasText: "Lead time" })).toContainText("30 days");
  await expect(panel.getByRole("status")).toContainText("The advice above now uses your days.");
  await expect(lead).toHaveValue("30");
  await expect(form).toContainText("Set for this product");
  // Back to the store default: both boxes empty again.
  await form.getByRole("button", { name: "Use the store default" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ productId: P1, leadTimeDays: null });
  await expect(lead).toHaveValue("");
});

test("someone who cannot change settings sees the days and why they cannot type, and a refused save says so", async ({ page }) => {
  const { routes } = keepsDays({ lead: 21, safety: null }, { merchantConfirmed: true });
  await open(page, routes, "ANALYST");
  const form = page.getByTestId("product-lead-times");
  await expect(form.getByLabel("Days for this product to arrive")).toHaveValue("21");
  await expect(form.getByLabel("Days for this product to arrive")).toBeDisabled();
  await expect(form).toContainText("Your store default: 7 days");
  await expect(form).toContainText("Only owners and admins can change this.");
  await expect(form.getByRole("button")).toHaveCount(0);
});

test("a save the server refuses keeps what was typed", async ({ page }) => {
  const { routes } = keepsDays({ lead: null, safety: null }, {}, 403);
  await open(page, routes);
  const form = page.getByTestId("product-lead-times");
  await form.getByLabel("Safety days").fill("10");
  await form.getByRole("button", { name: "Save days" }).click();
  await expect(form.getByRole("alert")).toHaveText("Not saved. Only owners and admins can change this.");
  await expect(form.getByLabel("Safety days")).toHaveValue("10");
});

test("a variant with its own days is said, and one that is out of stock sets the advice", async ({ page }) => {
  await open(page, all({
    [`GET ${scope}/inventory/planning`]: { json: planning([{ ...own(40, null), id: "o2", scope: "VARIANT", variantId: V2 }]) },
    [`GET ${scope}/inventory/forecast/${V1}`]: { json: forecast(V1, "Small", { status: "OK", reorderDate: "2026-12-20" }) },
    [`GET ${scope}/inventory/forecast/${V2}`]: { json: forecast(V2, "Large", { state: "OUT_OF_STOCK", daysOfCover: null, status: "REORDER_NOW", reorderDate: null, stockOutBeforeRestock: true }) },
  }));
  await expect(page.getByTestId("variants-own-days")).toHaveText("One variant has its own days and keeps them.");
  await expect(page.getByTestId("stock-order-advice")).toContainText("Order now");
});
