import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, line, money, statement } from "./helpers/home-live-fixture";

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
async function open(page: Page, m: Record<string, unknown> = metrics, extra: Record<string, unknown> = {}, courier = false) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: { ...money({}, courier), metrics: m } }, [`GET ${scope}/delivery/overview`]: { json: delivery(courier) },
    [`GET ${scope}/findings`]: { json: feed([finding(1), finding(2, { severity: "MEDIUM" })]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta"), channel("TIKTOK", "TikTok")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1), creative(2)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-performance/month-pace`]: { json: { state: "PROJECTED", month: "2026-12", daysElapsed: 22, daysLeft: 9, daysInMonth: 31, weekdayAdjusted: true, sales: f(9200, 12400), adSpend: f(1200, 1600), contributionAfterAds: f(3600, 4900), netProfit: f(3100, 4200), target: { status: "BEHIND", gap: 2600, target: 15000 }, margin: null, currency: "USD" } },
    [`GET ${scope}/advisor/actions`]: { json: { items: [{ rank: 1, action: "Restock Linen Shirt", why: "It sells out in 4 days.", valueAtStake: 1200, source: "Inventory" }] } },
    ...extra,
  } as never);
  await page.goto("/app/overview?days=14");
  await goLive(page);
  await expect(page.getByTestId("home-overview")).toBeVisible();
}

test("real data uses the same Home layout, in the store's currency, with the server's own shares", async ({ page }) => {
  await open(page);
  const split = page.getByTestId("money-split");
  await expect(split.getByRole("heading", { name: "Share of net sales" })).toBeVisible();
  await expect(split).toContainText("33.7% kept");
  // Net sales is the whole bar, and every line with an amount has one.
  await expect(split.locator("li[data-key='netRevenue']")).toContainText("100%");
  await expect(split.locator("li[data-key='netRevenue'] .mx-split-track > span")).toHaveAttribute("style", /100%/);
  await expect(split.locator("li[data-key='cogs']")).toContainText("44.6%");
  // Unknown is said and has no bar; a cost sent without a share is drawn against net sales.
  await expect(split.locator("li[data-key='paymentFees']")).toContainText("Unknown");
  await expect(split.locator("li[data-key='paymentFees'] .mx-split-track")).toHaveCount(0);
  await expect(split.locator("li[data-key='fixedCosts']")).toContainText("USD 400");
  await expect(split.locator("li[data-key='fixedCosts']")).toContainText("4.3%");
  await expect(page.getByTestId("hero-panel").locator("rect[data-negative='true']")).toHaveCount(1);
  await expect(page.getByTestId("goal-progress")).toContainText("83%");
  await expect(page.getByTestId("next-actions")).toContainText("Restock Linen Shirt");
  await expect(page.getByTestId("home-screen")).not.toContainText(/EGP|NaN|undefined/);
  // Each card is there once.
  for (const name of ["Goal progress", "What to do next", "Top recommendations", "Ad spend by channel"]) await expect(page.getByRole("heading", { name, exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("a net profit nothing is known of is a dash over an empty graph, never 0", async ({ page }) => {
  await open(page, { ...metrics, netProfit: metric(null, { knownValue: 0, series: series(() => null) }) }, { [`GET ${scope}/business-performance/money`]: { json: { ...money({ buckets: [] }), metrics: { ...metrics, netProfit: metric(null, { knownValue: 0, series: series(() => null) }) } } } });
  const panel = page.getByTestId("hero-panel");
  await expect(panel.locator(".mx-emptychart")).toBeVisible();
  await expect(panel).not.toContainText(/USD 0/);
  await expect(page.getByRole("tab", { name: /^Net profit/ })).not.toContainText(/USD 0/);
});

test("an unknown net profit is Unknown at the top of the split, never 0 kept", async ({ page }) => {
  await open(page, { ...metrics, netProfit: metric(null) });
  const split = page.getByTestId("money-split");
  await expect(split).toContainText("Unknown");
  await expect(split).not.toContainText(/kept|USD 0\b/);
});

/** A month where product costs are missing on some orders, TikTok was not read, and the last day of ads is still to come in. */
const gappy = () => {
  const known = (v: number) => ({ ...line(null), knownAmount: v, state: "PARTIAL", coverage: { known: 28, total: 40 } });
  const total = statement({ costs: { cogs: known(3000), shippingCost: line(700), paymentFees: line(200), returnLoss: line(0), otherCosts: line(0, { byCategory: {} }) },
    adSpend: { ...known(800), byChannel: { META: line(800), TIKTOK: { ...line(null), connection: "CONNECTED" }, GOOGLE_ADS: { ...line(null), connection: "NOT_CONNECTED" } } }, netProfit: known(4300) });
  const buckets = Array.from({ length: 14 }, (_, i) => ({ from: day(i), to: day(i), statement: statement(i < 5 || i > 11 ? {} : { netProfit: { ...line(null), knownAmount: i === 8 ? -150 : 300 + i * 10, state: "PARTIAL" } }) }));
  const m = { ...metrics, cogs: metric(null), adSpend: metric(null, { goodWhen: "down", series: series(() => null) }), netProfit: metric(null, { knownValue: 4300, series: series((i) => (i < 5 || i > 11 ? 200 + i * 8 : null)) }), profitPerOrder: metric(null) };
  return { [`GET ${scope}/business-performance/money`]: { json: { ...money({ total, buckets, adChannels: [], dataQuality: [{ code: "AD_SPEND_NOT_READ_YET", severity: "INFO", message: "x", provider: "META", date: day(12) }] }), range: { from: day(0), to: day(13), timezone: "UTC" }, metrics: m } } };
};

test("the net profit graph is drawn from what is known, marks the days that are not complete and lists what is missing", async ({ page }, testInfo) => {
  await open(page, metrics, gappy());
  const panel = page.getByTestId("hero-panel");
  await expect(panel).toContainText("USD 4,300");
  await expect(panel).toContainText("Not complete");
  // 14 bars: seven days are only partly known, and the last one waits for its ad spend.
  await expect(panel.locator("rect[data-layer='current']")).toHaveCount(14);
  await expect(panel.locator("rect[data-layer='current'][data-part='true']")).toHaveCount(8);
  const note = panel.getByTestId("incomplete-note");
  await expect(note).toContainText("This graph is not complete.");
  await expect(note).toContainText("so the real net profit is lower");
  await expect(note.locator("li")).toHaveCount(2);
  await expect(note.locator("li").nth(0)).toContainText("Product costs: missing on 12 of 40 products in your orders.");
  await expect(note.locator("li").nth(0).getByRole("link", { name: "Add product costs" })).toHaveAttribute("href", /tab=expenses/);
  await expect(note.locator("li").nth(1)).toContainText("TikTok ad spend: not known.");
  await expect(note).not.toContainText("Google");
  // The share card does not present a partial profit as the result.
  await expect(page.getByTestId("money-split").locator(".mx-split-head")).toContainText("Unknown");
  // A figure with no daily numbers keeps its graph, with the reason in it.
  await page.getByRole("tab", { name: /^Profit per order/ }).click();
  await expect(panel.locator(".mx-emptychart")).toBeVisible();
  await expect(panel.getByTestId("incomplete-note")).toContainText("Product costs");
  await page.getByRole("tab", { name: /^Net profit/ }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `artifacts/visual/home-incomplete-${testInfo.project.name}.png`, fullPage: true });
});

test("the date control never covers the notices above the page", async ({ page }) => {
  await open(page);
  const bar = (await page.getByTestId("shared-filters").boundingBox())!;
  const notices = page.locator(".app-content > .workspace-notice");
  expect(await notices.count()).toBeGreaterThan(0);
  for (const n of await notices.all()) { const b = (await n.boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(bar.y + 1); }
});

const st = { sessions: 200, productViewSessions: 120, addToCartSessions: 30, cartViewSessions: 20, checkoutStartedSessions: 12, checkoutCompletedSessions: 8, purchaseSessions: 6 };
const parts = (courier: boolean) => {
  const compared = { platform: { orders: 30, revenue: 3000 }, store: { orders: 20, revenue: 2000 }, delivered: courier ? { state: "COURIER", orders: 15, revenue: 1500 } : { state: "NO_COURIER", message: "Connect a courier to see this.", orders: null, revenue: null }, platformOverStorePercent: { orders: 50, revenue: 50 }, storeOverDeliveredPercent: { orders: null, revenue: null } };
  return {
    [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta", { comparison: compared }), channel("TIKTOK", "TikTok", { comparison: { ...compared, platform: { orders: null, revenue: null }, platformOverStorePercent: { orders: null, revenue: null } } })]) },
    [`GET ${scope}/business-performance/overview`]: { json: { currency: "USD", profitBreakdown: [], marginWarning: null, monthSoFar: { state: "UNAVAILABLE" }, platformClaim: { state: "UNAVAILABLE" },
      kpiSeries: courier ? { rtoExposure: { state: "KNOWN", total: 4200, daily: [{ date: "2026-12-14", value: 1200 }, { date: "2026-12-15", value: 3000 }] }, cashMissing: { state: "KNOWN", value: 9100 } } : { rtoExposure: { state: "NEEDS_COURIER", total: null, daily: [] }, cashMissing: { state: "NEEDS_COURIER", value: null } },
      rtoByCity: courier ? { state: "AVAILABLE", rows: [{ area: "Cairo", parcels: 100, returned: 30, returnRate: 30, previousReturnRate: 25, vsStore: 10 }] } : { state: "NEEDS_COURIER", rows: [] } } },
    [`GET ${scope}/analytics/products/leaderboard`]: { json: { currency: "USD", items: [{ rank: 1, product: { title: "Linen Shirt" }, current: { netProductRevenue: 5000, netUnits: 40 } }, { rank: 2, product: { title: "Silk Scarf" }, current: { netProductRevenue: null, netUnits: 3 } }] } },
    [`GET ${scope}/tracking/funnel`]: { json: { totals: { ...st, rates: {} } } },
    [`GET ${scope}/tracking/attribution`]: { json: { firstParty: { states: { attributed: 30, directOnly: 5, noTouches: 1, noEvidence: 4 }, sources: [{ key: "paid-meta", label: "Meta ads", channel: "PAID_SOCIAL", provider: "META", paid: true, orders: 24, revenue: 6100, share: 0.6 }, { key: "direct", label: "Direct", channel: "DIRECT", provider: null, paid: null, orders: 11, revenue: 2100, share: 0.275 }] } } },
  };
};

for (const courier of [false, true]) {
  test(`real data fills every part of the layout (${courier ? "with" : "without"} a courier)`, async ({ page }, testInfo) => {
    await open(page, metrics, parts(courier), courier);
    // Orders and sales by channel, with the orders no visit explains kept apart.
    const channels = page.getByTestId("home-channels");
    await expect(channels.getByRole("list", { name: /legend/ })).toContainText("60%");
    await expect(channels).toContainText("Not attributed");
    await expect(page.getByTestId("home-channel-sales").locator("li")).toHaveText([/Meta ads USD 6,100/, /Direct USD 2,100/]);
    const tabbed = page.getByTestId("home-charts").locator(".mx-card", { has: page.getByRole("heading", { name: "Products, returns and funnel" }) });
    await expect(tabbed.getByRole("list", { name: "Top products by net revenue" }).locator("li")).toContainText(["USD 5,000", "Unknown"]);
    await tabbed.getByRole("tab", { name: "Store funnel" }).click();
    await expect(tabbed.getByRole("list", { name: "Store funnel" }).locator("li")).toHaveText([/Visits200/, /Added to cart30/, /Reached checkout12/, /Orders6/]);
    await tabbed.getByRole("tab", { name: "Return rate by city" }).click();
    // Platform against store against courier, compact.
    const pvs = page.getByTestId("platform-vs-store-home");
    await expect(pvs.locator("li[data-provider='META']")).toContainText("Platform says USD 3,000 · Shopify credits USD 2,000");
    await expect(pvs.getByTestId("home-over-META")).toContainText("counts 50% more than your store");
    await expect(pvs.locator("li[data-provider='TIKTOK']")).toContainText("Platform says Unknown");
    await expect(pvs.getByTestId("home-over-TIKTOK")).toHaveCount(0);
    if (courier) {
      await expect(tabbed.getByRole("list", { name: "Return rate by city" })).toContainText("30%");
      await expect(pvs.locator("li[data-provider='META']")).toContainText("Delivered USD 1,500");
      await page.getByRole("tab", { name: /^Money at risk from returns/ }).click();
      await expect(page.getByTestId("hero-panel")).toContainText("USD 4,200");
      await page.getByRole("tab", { name: /^COD collected/ }).click();
      await expect(page.getByTestId("hero-cod-open")).toContainText("USD 9,100");
    } else {
      await expect(tabbed.getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
      await expect(pvs.locator("li[data-provider='META']")).toContainText("Connect a courier to see this.");
      await expect(page.getByRole("tab", { name: /^Money at risk from returns/ })).toContainText("Connect a courier to see this");
    }
    // Not listed twice.
    await expect(page.getByTestId("top-skus")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `artifacts/visual/home-parts-${testInfo.project.name}-${courier}.png`, fullPage: true });
  });
}
