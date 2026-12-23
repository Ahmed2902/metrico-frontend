import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* AHM-307 and AHM-308 on real data: where orders are lost, unfinished checkouts, the channel by step table and orders cancelled before shipping. */
const scope = "/v1/stores/store_test_1";
const cell = (count: number | null, share: number | null) => ({ count, shareOfVisits: share });
const src = (label: string, sessions: number, over: Record<string, unknown> = {}) => ({ label, sessions, addToCart: cell(Math.round(sessions * 0.1), 0.1), checkout: cell(Math.round(sessions * 0.04), 0.04), ordered: cell(Math.round(sessions * 0.02), 0.02), ...over });
const leaks = (over: Record<string, unknown> = {}) => ({
  leaks: [
    { source: { key: "meta", label: "Meta" }, step: "VISIT_TO_CART", stepLabel: "Visit to cart", visits: 4000, rate: 0.08, storeRate: 0.1, previousRate: 0.1, ordersLost: 80, ordersLostVsPrevious: 20 },
    { source: { key: "tiktok", label: "TikTok" }, step: "CART_TO_CHECKOUT", stepLabel: "Cart to checkout", visits: 900, rate: null, storeRate: 0.4, previousRate: null, ordersLost: null, ordersLostVsPrevious: null },
  ],
  hiddenForTooFewVisits: 2,
  unfinishedCheckouts: { count: 120, previousCount: 100, aov: 900, estimatedRevenue: 108000, basis: "n" },
  channels: [{ ...src("Paid", 6000), sources: [src("Meta", 4000), src("TikTok", 2000, { ordered: cell(null, null) })] }, { ...src("Organic and direct", 3000), sources: [src("Organic", 2000), src("Direct", 1000)] }],
  byCollection: { state: "NOT_CAPTURED" }, ...over,
});
const cancelled = (over: Record<string, unknown> = {}) => ({ cancelled: 18, orders: 200, cancelRate: 0.09, previous: { cancelled: 10, orders: 180, cancelRate: 0.056 }, change: { points: 3.4 }, reasons: [{ reason: "CUSTOMER", label: "Customer changed their mind", count: 12, sharePercent: 66.7, previousCount: 5 }, { reason: "OUT_OF_STOCK", label: "Out of stock", count: 6, sharePercent: 33.3, previousCount: null }, { reason: "FRAUD", label: "Fraud", count: 0, sharePercent: 0, previousCount: 0 }], basis: "n", ...over });
const st = { sessions: 200, productViewSessions: 120, addToCartSessions: 30, cartViewSessions: 20, checkoutStartedSessions: 12, checkoutCompletedSessions: 8, purchaseSessions: 6 };
const rt = { viewToCart: 0.25, cartToCheckout: 0.4, checkoutToPurchase: 0.5, sessionToPurchase: 0.03, checkoutDropOff: 0.5 };
const funnelBase = { contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05", timezone: "UTC", days: 7 }, totals: { ...st, rates: rt }, byDay: [{ date: "2026-12-03", ...st, rates: rt }], bySource: [], byDevice: { state: "NOT_CAPTURED", reason: "n" }, purchases: { shopifyOrders: 10, ordersWithSession: 6, ordersWithoutSession: 4, funnelPurchases: 6, boundaryDifference: 0, coverage: 0.6, explanation: "x" }, notes: ["n"] };

async function open(page: Page, l: unknown, c: unknown, extra: Record<string, unknown> = {}) {
  await setupApproved(page, {
    [`GET ${scope}/tracking/funnel`]: { json: funnelBase }, [`GET ${scope}/tracking/sessions`]: { json: { contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05" }, items: [], pagination: { page: 1, limit: 20, total: 0 }, notes: [] } },
    [`GET ${scope}/tracking/funnel/leaks`]: { json: l }, [`GET ${scope}/orders/cancelled`]: { json: c }, ...extra,
  } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/tracking?tab=funnel");
  await expect(page.getByTestId("funnel-board")).toBeVisible();
  return page.getByTestId("funnel-board");
}

test("unfinished checkouts, where orders are lost with the store rate, and sources with too few visits are counted not judged", async ({ page }) => {
  const board = await open(page, leaks(), cancelled());
  await expect(board.getByTestId("funnel-unfinished")).toContainText(/Unfinished checkouts: 120, worth about [A-Z]{3} 108,000/);
  await expect(board.getByTestId("funnel-lost")).toContainText("Orders lost at each step, estimated.");
  const row = (key: string) => board.getByTestId("funnel-lost").locator("li", { has: page.locator(`[data-leak='${key}']`) });
  await expect(row("meta-VISIT_TO_CART")).toContainText("Meta: Visit to cart80");
  await expect(row("meta-VISIT_TO_CART")).toContainText("8% of 4,000 visits, store 10%");
  await expect(row("tiktok-CART_TO_CHECKOUT")).toContainText("Unknown");
  await expect(row("tiktok-CART_TO_CHECKOUT")).toContainText("rate Unknown");
  await expect(board.getByTestId("leaks-hidden")).toContainText("2 sources have too few visits to judge");
  await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("an unknown unfinished-checkout value says so, never 0", async ({ page }) => {
  const board = await open(page, leaks({ unfinishedCheckouts: { count: 120, previousCount: null, aov: null, estimatedRevenue: null } }), cancelled());
  await expect(board.getByTestId("funnel-unfinished")).toContainText("value Unknown");
});

test("cancelled before shipping is a tab of the same card, with reasons and the rate against before", async ({ page }) => {
  const board = await open(page, leaks(), cancelled());
  await board.getByRole("tab", { name: "Cancelled before shipping" }).click();
  await expect(page).toHaveURL(/loss=cancelled/);
  const tab = board.getByTestId("live-cancelled");
  await expect(tab).toContainText("18 of 200 orders were cancelled before shipping");
  await expect(tab).toContainText("9%");
  await expect(tab).toContainText("▲ 3.4 pts");
  await expect(tab.locator("li[data-reason='CUSTOMER']")).toContainText("66.7%, was 5");
  await expect(tab.locator("li[data-reason='FRAUD']")).toHaveCount(0);
});

test("channel groups expand to their sources without a reload; an Unknown step shows Unknown", async ({ page }) => {
  const board = await open(page, leaks(), cancelled());
  const table = board.getByTestId("funnel-channels");
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await table.getByRole("button", { name: /Paid/ }).click();
  await expect(table.locator("tr[data-source]")).toHaveCount(2);
  await expect(table.locator("tr[data-source$='/TikTok']")).toContainText("Unknown");
});

test("a failed read says so and offers Try again", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/tracking/funnel`]: { json: funnelBase }, [`GET ${scope}/tracking/sessions`]: { json: { contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05" }, items: [], pagination: { page: 1, limit: 20, total: 0 }, notes: [] } },
    [`GET ${scope}/tracking/funnel/leaks`]: { status: 500, json: { message: "Could not read leaks", code: "INTERNAL" } }, [`GET ${scope}/orders/cancelled`]: { json: cancelled() },
  } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/tracking?tab=funnel");
  await expect(page.getByText("Could not load where orders are lost")).toBeVisible();
  // The rest of the funnel still shows.
  await expect(page.getByTestId("funnel-steps")).toBeVisible();
});

test("each block is on the page once", async ({ page }) => {
  await open(page, leaks(), cancelled());
  await expect(page.getByTestId("storefront-live").getByTestId("storefront-note")).toBeVisible();
  for (const name of ["Where you lose orders", "Channel by step"]) await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(1);
  await expect(page.getByText(/^Unfinished checkouts/)).toHaveCount(1);
});

test("the top UTM campaigns are listed with their visits and orders, and no tag at all is said in words", async ({ page }) => {
  const utm = (items: unknown[], taggedSessions: number) => ({ json: { ...funnelBase, utmCampaigns: { taggedSessions, totalSessions: 200, campaigns: items.length, items } } });
  await open(page, leaks(), cancelled(), { [`GET ${scope}/tracking/funnel`]: utm([{ campaign: "eid_sale", source: "facebook", medium: "cpc", sessions: 90, addToCartSessions: 14, checkoutStartedSessions: 6, purchaseSessions: 3 }, { campaign: "winter", source: null, medium: null, sessions: 20, addToCartSessions: 2, checkoutStartedSessions: 0, purchaseSessions: 0 }], 110) });
  const list = page.getByTestId("funnel-campaigns");
  await expect(list.locator("tr[data-campaign='eid_sale'] td")).toHaveText(["facebook / cpc", "90", "14", "3"]);
  await expect(list.locator("tr[data-campaign='winter'] td").first()).toHaveText("Not tagged");
  await expect(list).toContainText("110 of 200 visits carry a campaign tag.");
  await open(page, leaks(), cancelled(), { [`GET ${scope}/tracking/funnel`]: utm([], 0) });
  await expect(page.getByTestId("funnel-campaigns")).toContainText("No visit in these dates came from a link with a campaign tag");
});
