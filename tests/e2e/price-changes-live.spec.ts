import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Price change results on Products and on a product's own page: what happened after each change, never because of it. */
const scope = "/v1/stores/store_test_1";
const ID = "11111111-1111-4111-8111-111111111111";
const side = (from: string, to: string, over: Record<string, unknown> = {}) => ({ from, to, units: 70, inStockDays: 14, unitsPerDay: 5, netRevenue: 35000, profitPerUnit: 120.5, profitPerDay: 602.5, ...over });
const change = (id: string, over: Record<string, unknown> = {}) => ({
  id, variantId: `v-${id}`, productId: ID, productTitle: "Linen shirt", variantTitle: "Large / Blue", changedOn: "2026-11-15", oldPrice: 500, newPrice: 449.5, changePercent: -10.1, source: "SHOPIFY", windowDays: 14,
  before: side("2026-11-01", "2026-11-14"), after: side("2026-11-16", "2026-11-29", { units: 100, unitsPerDay: 8.33, inStockDays: 12, netRevenue: 44950, profitPerUnit: 70, profitPerDay: 583.1 }),
  change: { unitsPerDayPercent: 66.6, profitPerDay: -19.4, profitTotal: -271.6 }, verdict: "WORSE", alsoChanged: [{ key: "OUT_OF_STOCK", text: "It was out of stock for 2 of the 14 days after." }], message: "It sold more a day, and made less profit a day.", ...over,
});
const none = { unitsPerDayPercent: null, profitPerDay: null, profitTotal: null };
const noProfit = { profitPerUnit: null, profitPerDay: null };
const ALL = [
  change("worse"),
  change("better", { productTitle: "Canvas tote", variantTitle: null, oldPrice: 300, newPrice: 340, changePercent: 13.3, source: "ORDERS", after: side("2026-11-16", "2026-11-29", { profitPerDay: 700 }), change: { unitsPerDayPercent: -4, profitPerDay: 97.5, profitTotal: 1365 }, verdict: "BETTER", alsoChanged: [], message: "It made more profit a day." }),
  change("cost", { before: side("2026-11-01", "2026-11-14", noProfit), after: side("2026-11-16", "2026-11-29", noProfit), change: { ...none, unitsPerDayPercent: 3 }, verdict: "COST_UNKNOWN", message: "The product cost is missing, so profit is not known." }),
  change("early", { windowDays: 4, before: side("2026-11-11", "2026-11-14", { units: 20, inStockDays: 4 }), after: side("2026-11-16", "2026-11-19", { units: 1, inStockDays: 1, unitsPerDay: 1 }), change: none, verdict: "TOO_EARLY", message: "Come back when 7 full days have passed." }),
  change("same", { verdict: "NO_CLEAR_CHANGE", message: "The difference is small." }),
];
const answer = (items: unknown[], over: Record<string, unknown> = {}) => ({ currency: "EGP", recordingSince: "2026-12-20", courier: { connected: true }, items, pagination: { page: 1, limit: 5, total: items.length }, ...over });
const detail = { window: { from: "2026-11-09", to: "2026-12-06" }, currency: "EGP", methodology: "x", product: { id: ID, shopifyProductId: "1", title: "Linen shirt", handle: "x", status: "ACTIVE", vendor: "Nile", productType: "Tops", tracksInventory: true, totalInventory: 10, imageUrl: null, tags: [], variants: [], collections: [] }, current: {}, comparison: {}, change: {} };
const perf = { range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 0, products: [], returnLoss: { orders: 0, recognisedTotal: 0, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false };
const valuation = { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", currency: "EGP" }, slowMovingDays: 90, totals: {}, slowMoving: {}, groupBy: "variant", items: [] };

type Reply = { status?: number; json: unknown };
async function open(page: Page, reply: Reply | ((q: URLSearchParams) => Reply | Promise<Reply>), { path = "/app/business?tab=products", role = "OWNER", live = true, extra = {} as Record<string, unknown> } = {}) {
  const asked: { q: URLSearchParams; headers: Record<string, string> }[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } }, [`GET ${scope}/costs/returns/products`]: { json: perf }, [`GET ${scope}/inventory/valuation`]: { json: valuation }, [`GET ${scope}/analytics/products/${ID}`]: { json: detail }, ...extra,
    [`GET ${scope}/business-performance/price-changes`]: (r: Request) => {
      const q = new URL(r.url()).searchParams;
      asked.push({ q, headers: r.headers() });
      return typeof reply === "function" ? reply(q) : reply;
    },
  } as never);
  if (live) { await page.goto("/app/tracking"); await goLive(page); asked.length = 0; }
  await page.goto(path);
  return asked;
}
const card = (page: Page) => page.getByTestId("price-changes");
const entry = (page: Page, verdict: string) => card(page).locator(`[data-verdict="${verdict}"]`);
/** Neither the page nor a comparison table is wider than its place: the card would cut the "after" side off. */
const noSideScroll = async (page: Page) => {
  expect(await card(page).locator("table").evaluateAll((all) => Math.max(0, ...all.map((t) => t.getBoundingClientRect().width - t.parentElement!.getBoundingClientRect().width)))).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
};

test("each change shows the price, the result, both sides and what else changed", async ({ page }) => {
  const asked = await open(page, { json: answer(ALL) });
  const worse = entry(page, "WORSE");
  await expect(worse).toContainText("Less profit after");
  await expect(card(page).getByTestId("price-profit-means")).toHaveText("Profit here is sales after discounts and refunds, minus the product cost. Ads, shipping and fees are not taken off.");
  await expect(worse).toContainText("Large / Blue · Nov 15, 2026");
  await expect(worse.locator(".mx-price-move")).toContainText("EGP 449.50");
  await expect(worse.locator(".mx-price-move")).toContainText("−10.1%");
  await expect(worse).toContainText("It sold more a day, and made less profit a day.");
  await expect(worse.locator('[data-row="units"]')).toHaveText("Units a day58.33");
  await expect(worse.locator('[data-row="stock"]')).toHaveText("Days in stock14 of 1412 of 14");
  await expect(worse).toContainText("Nov 1 to Nov 14");
  await expect(worse).toContainText("Both sides have the same number of days: 14. For units and profit a day, a day counts only when it was in stock.");
  await expect(worse.getByTestId("price-also")).toContainText("It was out of stock for 2 of the 14 days after.");
  await expect(worse.locator('.mx-change[data-tone="bad"]')).toHaveCount(1);
  await expect(worse.locator(".mx-price-diff")).toContainText("Over 12 days on sale−EGP 271.60");
  // Under 7 full days: no result yet, which is a dash and neither 0 nor a gap in the data.
  await expect(entry(page, "TOO_EARLY").locator(".mx-price-diff")).toContainText("Over 1 day on sale—");
  await expect(entry(page, "TOO_EARLY").locator(".mx-unknown")).toHaveCount(0);
  await expect(entry(page, "BETTER")).toContainText("Found from past orders");
  await expect(entry(page, "BETTER").locator('.mx-change[data-tone="good"]')).toHaveCount(1);
  await expect(entry(page, "BETTER").getByTestId("price-also")).toContainText("Metrico found nothing else that changed.");
  for (const v of ["NO_CLEAR_CHANGE", "TOO_EARLY", "COST_UNKNOWN"]) { await expect(entry(page, v).locator(".mx-badge-neutral")).toHaveCount(1); await expect(entry(page, v).locator(".mx-change")).toHaveCount(0); }
  await expect(card(page).getByText("Price changes are recorded since Dec 20, 2026.")).toHaveCount(1);
  await expect(card(page)).toContainText("Other things can move sales too");
  await expect(card(page)).not.toContainText(/because of/i);
  await expect(page.locator("#products-performance #products-price-changes")).toHaveCount(1);
  expect(asked[0]!.q.toString()).toBe("days=90&page=1&limit=5");
  await noSideScroll(page);
  await worse.getByRole("button", { name: "Linen shirt" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/business/products/${ID}`));
});

test("a missing cost is Unknown, never 0, with the way to add it", async ({ page }) => {
  await open(page, { json: answer([ALL[2]]) });
  const e = entry(page, "COST_UNKNOWN");
  await expect(e).toContainText("Profit not known");
  await expect(e.locator('[data-row="profit"]')).toHaveText("Profit a dayUnknownUnknown");
  await expect(e.locator(".mx-price-bars")).toHaveCount(0);
  await expect(e.getByRole("link", { name: "Check the cost" })).toHaveAttribute("href", "/app/settings?tab=costs");
});

test("an analyst reads the results and is told who can add a cost", async ({ page }) => {
  await open(page, { json: answer([ALL[2]]) }, { role: "ANALYST" });
  await expect(entry(page, "COST_UNKNOWN")).toContainText("An owner or admin can check the cost.");
  await expect(card(page).getByRole("link", { name: "Check the cost" })).toHaveCount(0);
});

test("the period and the pages are asked for, and focus stays in the section", async ({ page }) => {
  const asked = await open(page, (q) => ({ json: answer([change(`p${q.get("page")}`)], { pagination: { page: Number(q.get("page")), limit: 5, total: 7 } }) }));
  await expect(card(page)).toContainText("Page 1 of 2 · 7 price changes");
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page)).toContainText("Page 2 of 2");
  await expect(card(page)).toBeFocused();
  await card(page).getByRole("button", { name: "30 days" }).click();
  await expect(card(page)).toContainText("Page 1 of 2");
  await expect(card(page).getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
  expect(asked.at(-1)!.q.toString()).toBe("days=30&page=1&limit=5");
});

test("a refused request is an ordinary error with a way to try again", async ({ page }) => {
  await open(page, { status: 400, json: { code: "VALIDATION_ERROR", message: "Check the dates." } });
  await expect(card(page).getByRole("alert")).toContainText("Check the dates.");
  await expect(card(page).getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(card(page).getByRole("group", { name: "Period" }).getByRole("button")).toHaveCount(3);
});

test("a late answer never replaces the period chosen after it", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  const asked = await open(page, async (q) => {
    if (q.get("days") === "30") await held;
    return { json: answer([change(`d${q.get("days")}`, { message: `Answer for ${q.get("days")} days.` })]) };
  });
  await expect(card(page)).toContainText("Answer for 90 days.");
  await card(page).getByRole("button", { name: "30 days" }).click();
  await expect.poll(() => asked.some((a) => a.q.get("days") === "30")).toBe(true);
  await card(page).getByRole("button", { name: "180 days" }).click();
  await expect(card(page)).toContainText("Answer for 180 days.");
  const late = page.waitForResponse((r) => r.url().includes("price-changes?days=30"));
  release();
  await (await late).finished();
  await page.waitForTimeout(200);
  await expect(card(page)).toContainText("Answer for 180 days.");
  await expect(card(page)).not.toContainText("Answer for 30 days.");
});

test("a page past the end goes to the last page", async ({ page }) => {
  let total = 12;
  const asked = await open(page, (q) => {
    const n = Number(q.get("page"));
    return { json: answer(n > Math.ceil(total / 5) ? [] : [change(`p${n}`)], { pagination: { page: n, limit: 5, total } }) };
  });
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page)).toContainText("Page 2 of 3");
  total = 4;
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(entry(page, "WORSE")).toBeVisible();
  await expect(card(page)).not.toContainText("No price changes");
  expect(asked.at(-1)!.q.get("page")).toBe("1");
});

test("on the day of the change there is nothing to compare yet", async ({ page }) => {
  const empty = side("2026-12-23", "2026-12-22", { units: 0, inStockDays: 0, unitsPerDay: null, netRevenue: null, ...noProfit });
  await open(page, { json: answer([change("today", { windowDays: 0, before: empty, after: empty, change: none, verdict: "TOO_EARLY", alsoChanged: [], message: "The price changed today." })]) });
  const e = entry(page, "TOO_EARLY");
  await expect(e).toContainText("The price changed today.");
  await expect(e.locator("tbody td")).toHaveText(Array(10).fill("—Not known yet"));
  await expect(e).not.toContainText("same number of days");
  await expect(e.locator("thead")).toHaveText("BeforeAfter");
  await expect(e.locator(".mx-price-diff")).not.toContainText("on sale");
});

for (const width of [375, 1440]) test(`a seven digit amount is never cut, at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const big = { netRevenue: 1234567.5, profitPerUnit: -1234567.5, profitPerDay: 1234567.5 };
  const dataMode = { mode: "DEMO", simulated: true, readOnly: true, scenario: "no-courier" };
  await open(page, { json: { ...answer([change("big", { oldPrice: 1234567.5, newPrice: 2345678.5, before: side("2026-11-01", "2026-11-14", big), after: side("2026-11-16", "2026-11-29", big), change: { unitsPerDayPercent: 1, profitPerDay: -1234567.5, profitTotal: -9234567.5 } })]), dataMode } }, { live: false, extra: { [`GET ${scope}/analytics/products/leaderboard`]: { json: { dataMode, window: {}, currency: "EGP", ranking: {}, items: [] } } } });
  const cut = (all: Element[]) => all.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent);
  const parts = "th, td, dd, dt, .mx-price-move, .mx-comparebars-top, .mx-price-compare > div";
  await expect(entry(page, "WORSE")).toBeVisible();
  expect(await entry(page, "WORSE").locator(parts).evaluateAll(cut)).toEqual([]);
  await entry(page, "WORSE").getByRole("button", { name: "Linen shirt" }).click();
  const panel = page.getByRole("dialog", { name: "Product details" }).locator('[data-verdict="WORSE"]');
  await expect(panel).toBeVisible();
  expect(await panel.locator(parts).evaluateAll(cut)).toEqual([]);
});

test("on the product page a new date range keeps the card's own period and page", async ({ page }) => {
  const asked = await open(page, (q) => ({ json: answer([change(`p${q.get("page")}`)], { pagination: { page: Number(q.get("page")), limit: 5, total: 7 } }) }), { path: `/app/business/products/${ID}` });
  await card(page).getByRole("button", { name: "30 days" }).click();
  await card(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page)).toContainText("Page 2 of 2");
  const before = asked.length;
  const reread = page.waitForRequest((r) => r.url().includes(`/analytics/products/${ID}`) && r.url().includes("from=2026-10-01"));
  await page.evaluate(() => window.history.replaceState(null, "", "?from=2026-10-01&to=2026-10-31"));
  await reread;
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
  await expect(card(page)).toContainText("Page 2 of 2");
  await expect(card(page).getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
  expect(asked.length).toBe(before);
});

test("demo: a server without the read draws nothing", async ({ page }) => {
  const asked = await open(page, { status: 404, json: { code: "NOT_FOUND", message: "Route not found" } }, { live: false });
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await expect(page.getByTestId("margin-definition").first()).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test("demo: an answer that is not labelled demo data is an error in plain words", async ({ page }) => {
  await open(page, { json: answer(ALL) }, { live: false });
  await expect(card(page).getByRole("alert")).toContainText("The demo data could not be read. Try again in a moment.");
  await expect(card(page)).not.toContainText(/backend|labeled|Live Data/);
  await expect(card(page).getByRole("button", { name: "Try again" })).toBeVisible();
});

test("nothing changed: Products says how it works from now on", async ({ page }) => {
  await open(page, { json: answer([]) });
  await expect(card(page)).toContainText("No price changes in the last 90 days");
  await expect(card(page)).toContainText("From now on, when you change a price in Shopify");
});

test("an error can be tried again", async ({ page }) => {
  let ok = false;
  await open(page, () => (ok ? { json: answer([ALL[0]]) } : { status: 500, json: { message: "Try later." } }));
  await expect(card(page).getByRole("alert")).toContainText("Could not load the price changes");
  ok = true;
  await card(page).getByRole("button", { name: "Try again" }).click();
  await expect(entry(page, "WORSE")).toBeVisible();
});

test("a server without the read draws nothing", async ({ page }) => {
  const asked = await open(page, { status: 404, json: { code: "NOT_FOUND", message: "Route not found" } });
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await expect(page.getByTestId("product-performance-live")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
});

test("a Viewer sends no request and sees no money, on Products and on the product page", async ({ page }) => {
  const asked = await open(page, { json: answer(ALL) }, { role: "VIEWER" });
  await expect(page.locator("#products-performance").getByTestId("restricted-state")).toBeVisible();
  await page.goto(`/app/business/products/${ID}`);
  await expect(page.getByTestId("product-drawer-live")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(card(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("the product's own page asks for that product, and says it quietly when there is none", async ({ page }) => {
  let items: unknown[] = [ALL[0]];
  const asked = await open(page, () => ({ json: answer(items) }), { path: `/app/business/products/${ID}` });
  await expect(entry(page, "WORSE")).toBeVisible();
  expect(asked[0]!.q.get("productId")).toBe(ID);
  await expect(card(page).getByRole("button", { name: "Linen shirt" })).toHaveCount(0);
  await noSideScroll(page);
  items = [];
  await page.reload();
  await expect(card(page).getByTestId("price-changes-none")).toHaveText("No price changes in the last 90 days.");
});

test("demo data: the card is read from the server's demo, and its product opens in the panel with its own card", async ({ page }) => {
  const dataMode = { mode: "DEMO", simulated: true, readOnly: true, scenario: "no-courier" };
  const leaderboard = { dataMode, window: {}, currency: "EGP", ranking: { sort: "REVENUE", windowActiveProducts: 1, unknownMarginProducts: 0 }, items: [{ rank: 1, product: { id: ID, title: "Linen shirt" }, current: { orderCount: 20, soldUnits: 40, refundedUnits: 2, netUnits: 38, productRevenue: 4200, refunds: 100, netProductRevenue: 4100, cogs: 1435, costCoverage: 1, contributionBeforeAds: 2665, marginPct: 65 } }] };
  const asked = await open(page, { json: { ...answer(ALL.slice(0, 2)), dataMode } }, { live: false, extra: { [`GET ${scope}/analytics/products/leaderboard`]: { json: leaderboard } } });
  await expect(entry(page, "WORSE")).toBeVisible();
  expect(asked[0]!.headers["x-metrico-data-mode"]).toBe("demo");
  await entry(page, "WORSE").getByRole("button", { name: "Linen shirt" }).click();
  const panel = page.getByRole("dialog", { name: "Product details" });
  await expect(panel.locator('[data-verdict="WORSE"]')).toBeVisible();
  expect(asked.at(-1)!.q.get("productId")).toBe(ID);
  expect(await panel.locator('[data-verdict="WORSE"] table').evaluate((t) => t.getBoundingClientRect().width - t.parentElement!.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
  expect(await panel.locator(".mx-drawer-body").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("without a courier the card says how sales are counted; with one it says nothing", async ({ page }) => {
  const note = "No courier is connected, so every sale is counted as delivered.";
  await open(page, { json: answer([ALL[0]], { courier: { connected: false, note } }) });
  await expect(card(page).getByTestId("price-courier")).toHaveText(note);
});
