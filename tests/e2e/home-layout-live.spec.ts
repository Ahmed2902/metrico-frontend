import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";

/* The Home layout on real data: the shares and amounts are the server's, a cost nobody knows is Unknown with no bar, and a line sent with no share has no bar either. */
const scope = "/v1/stores/store_test_1";
const day = (i: number) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
const series = (f: (i: number) => number | null) => ({ current: Array.from({ length: 14 }, (_, i) => ({ date: day(i), value: f(i) })), previous: Array.from({ length: 14 }, (_, i) => ({ date: day(i - 14), value: 100 + i * 10 })) });
const metric = (value: number | null, over: Record<string, unknown> = {}) => ({ value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous: value === null ? null : value * 0.9, change: value === null ? null : { absolute: value * 0.1, percent: 11.1 }, goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null, ...over });
const metrics = {
  netRevenue: metric(9200, { series: series((i) => 500 + i * 20) }), cogs: metric(4100, { goodWhen: "down", share: 44.6 }), shippingCost: metric(300, { goodWhen: "down", share: 3.3 }), paymentFees: metric(null, { goodWhen: "down" }),
  adSpend: metric(1200, { goodWhen: "down", share: 13, series: series((i) => 80 + i) }), fixedCosts: metric(400, { goodWhen: "down" }), oneOffExpenses: metric(100, { goodWhen: "down" }),
  netProfit: metric(3100, { share: 33.7, series: series((i) => (i === 5 ? -120 : 200 + i * 8)) }), orders: metric(40, { series: series((i) => i) }), blendedRoas: metric(7.67), profitPerOrder: metric(77.5), aov: metric(230),
};
const f = (actual: number, projected: number) => ({ actual, projected });
async function open(page: Page, m: Record<string, unknown> = metrics) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: { ...money(), metrics: m } }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1), finding(2, { severity: "MEDIUM" })]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta"), channel("TIKTOK", "TikTok")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1), creative(2)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-performance/month-pace`]: { json: { state: "PROJECTED", month: "2026-12", daysElapsed: 22, daysLeft: 9, daysInMonth: 31, weekdayAdjusted: true, sales: f(9200, 12400), adSpend: f(1200, 1600), contributionAfterAds: f(3600, 4900), netProfit: f(3100, 4200), target: { status: "BEHIND", gap: 2600, target: 15000 }, margin: null, currency: "USD" } },
    [`GET ${scope}/advisor/actions`]: { json: { items: [{ rank: 1, action: "Restock Linen Shirt", why: "It sells out in 4 days.", valueAtStake: 1200, source: "Inventory" }] } },
  } as never);
  await page.goto("/app/overview?days=14");
  await goLive(page);
  await expect(page.getByTestId("home-overview")).toBeVisible();
}

test("real data uses the same Home layout, in the store's currency, with the server's own shares", async ({ page }) => {
  await open(page);
  const split = page.getByTestId("money-split");
  await expect(split.getByRole("heading", { name: "Where each USD 100 of sales goes" })).toBeVisible();
  await expect(split).toContainText("USD 33.7 kept");
  await expect(split.locator("li[data-key='cogs']")).toContainText("44.6%");
  // Unknown is said and has no bar; a cost sent without a share has its amount and no bar.
  await expect(split.locator("li[data-key='paymentFees']")).toContainText("Unknown");
  await expect(split.locator("li[data-key='paymentFees'] .mx-split-track")).toHaveCount(0);
  await expect(split.locator("li[data-key='fixedCosts']")).toContainText("USD 400");
  await expect(split.locator("li[data-key='fixedCosts'] .mx-split-track")).toHaveCount(0);
  await expect(page.getByTestId("hero-panel").locator("rect[data-negative='true']")).toHaveCount(1);
  await expect(page.getByTestId("goal-progress")).toContainText("83%");
  await expect(page.getByTestId("next-actions")).toContainText("Restock Linen Shirt");
  await expect(page.getByTestId("home-screen")).not.toContainText(/EGP|NaN|undefined/);
  // Each card is there once.
  for (const name of ["Goal progress", "What to do next", "Top recommendations", "Ad spend by channel"]) await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("an unknown net profit is Unknown at the top of the split, never 0 kept", async ({ page }) => {
  await open(page, { ...metrics, netProfit: metric(null) });
  const split = page.getByTestId("money-split");
  await expect(split).toContainText("Unknown");
  await expect(split).not.toContainText(/kept|USD 0\b/);
});

test("the date control never covers the notices above the page", async ({ page }) => {
  await open(page);
  const bar = (await page.getByTestId("shared-filters").boundingBox())!;
  const notices = page.locator(".app-content > .workspace-notice");
  expect(await notices.count()).toBeGreaterThan(0);
  for (const n of await notices.all()) { const b = (await n.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(bar.y + 1); }
});
