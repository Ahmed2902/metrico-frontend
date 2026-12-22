import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const label = (provider: string) => ({ META: { provider, label: "Meta", displayLabel: "Meta", beta: false }, TIKTOK: { provider, label: "TikTok", displayLabel: "TikTok", beta: false }, GOOGLE_ADS: { provider, label: "Google Ads", displayLabel: "Google Ads", beta: true } })[provider as "META"];
const spend = (amount: number | null, knownAmount = amount ?? 0, state = amount === null ? "UNKNOWN" : "KNOWN") => ({ amount, knownAmount, state, coverage: { known: 1, total: 1 }, currency: "USD" });
const channel = (provider: string, over: Record<string, unknown> = {}) => ({
  ...label(provider), connected: true, spend: spend(800),
  providerReported: { label: "Reported by the platform", note: "The platform counts its own conversions and values. They are not Shopify orders or revenue.", impressions: 50000, clicks: 600, ctr: 0.012, cpc: 1.3, purchases: 40, purchaseValue: 4000, roas: 5 },
  shopify: { label: "Shopify orders credited by the Metrico pixel", note: "Shopify orders whose last non-direct visit came from this channel.", state: "PARTIAL", orders: 12, revenue: 1500, roas: 1.88 },
  dataQuality: { freshness: { state: "FRESH", latestSyncedAt: "2026-12-05T20:00:00Z", hoursSinceSync: 4, staleAfterHours: 48 }, capabilityGaps: [], fx: { state: "SAME_CURRENCY", storeCurrency: "USD", accountCurrencies: ["USD"], note: "" }, items: [] },
  ...over,
});
const overview = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, currency: "USD", state: "OK", blocked: null,
  spend: { amount: null, knownAmount: 1000, state: "PARTIAL", coverage: { known: 2, total: 3 }, matchesMoneyLine: true },
  channels: [
    channel("META"),
    channel("TIKTOK", { spend: spend(null, 200, "PARTIAL"), dataQuality: { freshness: { state: "STALE", latestSyncedAt: "2026-11-30T20:00:00Z", hoursSinceSync: 140, staleAfterHours: 48 }, capabilityGaps: [{ metric: "frequency", reason: "TikTok does not report frequency.", consequence: "Fatigue stays Unknown." }], fx: { state: "NOT_CONVERTED", storeCurrency: "USD", accountCurrencies: ["EUR"], note: "" }, items: [{ provider: "TIKTOK", code: "SPEND_GAP", message: "Two days of spend are missing." }] } }),
    channel("GOOGLE_ADS", { connected: false, spend: spend(null, 0) }),
  ],
  firstParty: { orders: 100, ordersWithEvidence: 60, coverage: 0.6, note: "Orders placed before attribution evidence was recorded are not credited to any channel." },
  labels: { googleAds: "Google Ads" }, ...over,
});
const entity = (id: string, name: string, provider: string, over: Record<string, unknown> = {}) => ({
  entity: { id, providerEntityId: `p-${id}`, kind: "CAMPAIGN", name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider }, campaign: { id: "c1", providerEntityId: "pc1", name: "Winter sale" }, metadata: {} },
  channel: label(provider), currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 10, spend: 420, impressions: 9000, clicks: 130, ctr: 0.014, cpc: 3.2, cpm: 40, providerConversions: 11, providerConversionValue: 1100, providerRoas: 2.6, ...over },
  comparison: {}, change: {}, intelligence: { confidence: "HIGH", signals: [], limitations: [] },
});
const list = (items: unknown[], totalPages = 1) => ({ contractVersion: "1", items, pagination: { page: 1, limit: 25, total: items.length, totalPages } });
const region = (key: string | null, name: string, orders: number, over: Record<string, unknown> = {}) => ({
  regionKey: key, name, nameAr: key ? "القاهرة" : null, orders, orderValue: orders * 100, spend: { state: "UNKNOWN", amount: null, reason: "No connected ad platform gives Metrico a region breakdown yet." },
  revenueBasis: "ASSUMED_AT_ORDER_CREATION", delivery: { state: "NEEDS_COURIER", message: "Connect a courier to see this." }, ...over,
});
const regions = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, currency: "USD", courier: { connected: false, mode: "NO_COURIER" }, orders: 55,
  regions: [region("EG-C", "Cairo", 40), region("EG-ALX", "Alexandria", 10)], unknownRegion: region(null, "Unknown region", 5),
  spend: { state: "UNKNOWN", reason: "Spend by region needs a provider region breakdown, which is not collected yet. Spend is never spread across regions by a guess." },
  notes: ["Order value is the Shopify order total in the store currency."], ...over,
});

/* The board exactly as the server builds it (backend src/modules/ads/ads-board.ts). */
const DAYS = ["2026-12-03", "2026-12-04", "2026-12-05"];
const metric = (value: number | null, over: Record<string, unknown> = {}) => ({ value, knownValue: value, state: value === null ? "UNKNOWN" : "MEASURED", previous: null, change: null, goodWhen: "up", series: null, share: null, sources: ["META"], coverage: null, ...over });
const view = (channels: string[], roas: number | null) => ({
  spend: metric(300, { series: { current: DAYS.map((date, i) => ({ date, value: i === 1 ? null : 100 + i })), previous: [] } }),
  roas: metric(roas, { previous: 2, change: roas === null ? null : { absolute: roas - 2, percent: ((roas - 2) / 2) * 100, direction: "up", good: true }, series: { current: DAYS.map((date, i) => ({ date, value: roas === null ? null : roas + i / 10 })), previous: DAYS.map((date) => ({ date, value: 2 })) } }), roasDelivered: null,
  tiles: { costPerSale: metric(25), costPerClick: metric(0.5), cpm: metric(9), clickRate: metric(1.8), clickToPurchase: metric(2), orderValue: metric(75) },
  drill: { frequency: metric(1.7), fatiguedAds: metric(2), steps: [["clicks", "Clicks", 600], ["landing", "Landing page views", null], ["cart", "Added to cart", 70], ["purchases", "Purchases", 12]].map(([key, l, v]) => ({ key, label: l, value: metric(v as number | null) })), unitsPerOrder: metric(1.5, { sources: ["SHOPIFY"] }), averagePrice: metric(50, { sources: ["SHOPIFY"] }), averageDiscount: metric(5, { sources: ["SHOPIFY"] }) },
  platforms: channels.map((channel) => ({ channel, spend: metric(300), roas: metric(channel === "tiktok" ? null : 3), costPerSale: metric(25), clickToPurchase: metric(2), orderValue: metric(75) })),
});
const board = (over: Record<string, unknown> = {}) => ({ contractVersion: "1", range: { from: DAYS[0], to: DAYS[2], timezone: "America/New_York" }, comparison: { from: "2026-11-30", to: "2026-12-02" }, currency: "USD", state: "OK", courierConnected: false, platforms: ["meta", "tiktok"], views: { all: view(["meta", "tiktok"], null), meta: view(["meta"], 3), tiktok: view(["tiktok"], null) }, ...over });

async function openAds(page: Page, routes: Record<string, unknown> = {}, tab = "") {
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview() },
    [`GET ${scope}/ads/board`]: { json: board() },
    [`GET ${scope}/ads/campaigns`]: { json: list([entity("k1", "Winter sale", "META"), entity("k2", "Spring teaser", "GOOGLE_ADS", { providerRoas: null })]) },
    [`GET ${scope}/ads/ads`]: { json: list([entity("a1", "Reel 1", "TIKTOK")]) },
    [`GET ${scope}/ads/regions`]: { json: regions() },
    [`GET ${scope}/creatives/top`]: { json: { contractVersion: 1, range: { from: "2026-11-29", to: "2026-12-05", timezone: "UTC" }, comparison: { from: "2026-11-22", to: "2026-11-28" }, basis: { ranking: "r", labels: {}, fatigue: "f", minimumImpressionsToRank: 500, fatigueThresholds: { minImpressions: 2000, minSpendShare: 0.02, frequencyRise: 0.2, ctrFall: 0.2, cpaRise: 0.15, roasFall: 0.2 } }, state: "NO_RESULTS", blocked: null, items: [], ranked: 0, mixedBasis: false, excluded: { withoutResult: 0, belowImpressions: 0 } } },
    ...(routes as Record<string, never>),
  });
  await page.goto(`/app/ads${tab}`);
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("overview: spend is Unknown when it is only partly known, and what platforms report stays apart from Shopify orders", async ({ page }) => {
  await openAds(page);
  const live = page.getByTestId("ads-overview-live");
  await expect(live).toBeVisible();
  const total = live.getByTestId("ads-kpis").locator(".mx-kpi", { has: page.getByText("Total spend", { exact: true }) });
  await expect(total).toContainText("Unknown");
  await expect(total).toContainText("At least USD 1,000");
  const spendOf = (channel: string) => live.getByTestId("spend-by-channel").locator(`li[data-channel="${channel}"]`);
  await expect(spendOf("meta")).toContainText("USD 800");
  await expect(spendOf("tiktok")).toContainText("Unknown");
  await expect(spendOf("tiktok")).toContainText("At least USD 200");
  await expect(spendOf("google")).toHaveCount(0);
  // Google Ads is not connected, so it has no card.
  await expect(live.getByTestId("channel-GOOGLE_ADS")).toHaveCount(0);
  const meta = live.getByTestId("channel-META");
  await expect(meta.getByTestId("reported-META")).toContainText("Reported by the platform");
  await expect(meta.getByTestId("reported-META")).toContainText("40");
  await expect(meta.getByTestId("reported-META")).toContainText("5x");
  await expect(meta.getByTestId("shopify-META")).toContainText("Shopify orders credited by the Metrico pixel");
  await expect(meta.getByTestId("shopify-META")).toContainText("Partial");
  await expect(meta.getByTestId("shopify-META")).toContainText("1.88x");
  await expect(live.getByTestId("first-party-coverage")).toContainText("60% of orders (60 of 100)");
});

test("the top row matches the sample page: total spend, ROAS, conversions and cost per purchase are Unknown unless every channel reported them", async ({ page }) => {
  await openAds(page);
  const kpis = page.getByTestId("ads-kpis");
  await expect(kpis.locator(".mx-kpi", { has: page.getByText("Total spend", { exact: true }) })).toContainText("Unknown");
  await expect(kpis.locator(".mx-kpi", { has: page.getByText("Conversions", { exact: true }) })).toContainText("80");
  // Spend is only partly known, so a ROAS and a cost per purchase over it are not worked out.
  await expect(kpis.locator(".mx-kpi", { has: page.getByText("Platform-reported ROAS", { exact: true }) })).toContainText("Unknown");
  await expect(kpis.locator(".mx-kpi", { has: page.getByText("Cost per purchase", { exact: true }) })).toContainText("Unknown");
  await expect(page.getByTestId("ads-overview-live").getByRole("list", { name: "Spend and platform-reported ROAS by channel" })).toBeVisible();
});

test("the ROAS block is the sample page's: platform tabs, tiles, table and drill-downs, in the store's currency", async ({ page }) => {
  const urls: string[] = [];
  await openAds(page, { [`GET ${scope}/ads/board`]: (r: { url(): string }) => { urls.push(r.url()); return { json: board() }; } });
  const block = page.getByTestId("ads-board");
  await expect(block).toBeVisible();
  // Every platform must report value for the All ROAS, so it is Unknown here, never a smaller number.
  await expect(block).toContainText("Unknown");
  await expect(block).toContainText("USD 25");
  await expect(block).not.toContainText("EGP");
  // A day the server has no spend for has no bar: it is not drawn as 0.
  await expect(block.locator("rect[data-layer='bar']")).toHaveCount(2);
  await expect(block.locator("rect[data-layer='track']")).toHaveCount(3);
  // Only connected platforms have a tab.
  await expect(block.getByText("Google Ads", { exact: true })).toHaveCount(0);
  await block.getByRole("button", { name: "Meta", exact: true }).or(block.getByRole("tab", { name: "Meta", exact: true })).or(block.getByRole("radio", { name: "Meta", exact: true })).first().click();
  await expect(page).toHaveURL(/platform=meta/);
  await expect(block).toContainText("3.00");
  expect(urls[0]).toMatch(/from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d/);
});

test("the ROAS block that fails to load says so, retries, and leaves the rest of the page up", async ({ page }) => {
  let fail = true;
  await openAds(page, { [`GET ${scope}/ads/board`]: () => (fail ? { status: 500, json: { message: "Could not read the board", code: "INTERNAL" } } : { json: board() }) });
  await expect(page.getByText("Could not load the ROAS block")).toBeVisible();
  await expect(page.getByTestId("ads-kpis")).toBeVisible();
  await expect(page.getByTestId("spend-by-channel")).toBeVisible();
  await expect(page.getByTestId("ad-manager")).toBeVisible();
  fail = false;
  await page.locator(".mx-empty", { hasText: "Could not load the ROAS block" }).getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("ads-board")).toBeVisible();
});

test("the overview follows the sample page's order, with what the sample lacks under its own heading", async ({ page }) => {
  await openAds(page);
  await expect(page.getByTestId("ads-board")).toBeVisible();
  const order = ["ads-kpis", "ads-board", "ad-manager", "ads-board-detail", "platform-vs-shopify", "ads-top-creatives", "ads-more", "channel-results"];
  const tops: number[] = [];
  for (const id of order) { await expect(page.getByTestId(id)).toBeVisible(); tops.push((await page.getByTestId(id).boundingBox())!.y); }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
});

test("data quality shows freshness, currency, what the platform cannot give and its notes", async ({ page }) => {
  await openAds(page);
  const table = page.getByRole("table", { name: "Data quality by platform" });
  await expect(table.getByTestId("freshness-META")).toContainText("Up to date");
  await expect(table.getByTestId("freshness-TIKTOK")).toContainText("Stale: no sync for 48 hours");
  const tiktok = table.getByRole("row", { name: /TikTok/ });
  await expect(tiktok).toContainText("Another currency: not converted, left out of spend");
  await expect(tiktok).toContainText("TikTok does not report frequency.");
  await expect(tiktok).toContainText("Two days of spend are missing.");
});

test("a plan that needs an ad channel chosen shows that prompt, and no ad account is a different state", async ({ page }) => {
  await openAds(page, { [`GET ${scope}/ads/overview`]: { json: overview({ state: "BLOCKED", blocked: "PLAN_CHANNEL_SELECTION_REQUIRED" }) } });
  await expect(page.getByTestId("ads-blocked")).toContainText("ad spend is Unknown rather than 0");
});

test("campaigns list the channel with its display label, Unknown ROAS, and send filters to the server", async ({ page }) => {
  const urls: string[] = [];
  await openAds(page, { [`GET ${scope}/ads/campaigns`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list([entity("k1", "Winter sale", "META"), entity("k2", "Spring teaser", "GOOGLE_ADS", { providerRoas: null })]) }; } }, "?tab=campaigns");
  const table = page.getByRole("table", { name: "Campaigns" });
  await expect(table.getByRole("row", { name: /Winter sale/ })).toContainText("2.6x");
  const google = table.getByRole("row", { name: /Spring teaser/ });
  await expect(google).toContainText("Google Ads");
  await expect(google).toContainText("Unknown");
  await expect(page.getByTestId("ads-list-campaigns")).toContainText("reported by the ad platform");
  await page.getByLabel("campaigns channel").selectOption("GOOGLE_ADS");
  await expect.poll(() => urls.some((u) => u.includes("provider=GOOGLE_ADS"))).toBe(true);
  await page.getByLabel("Search campaigns").last().fill("spring");
  await page.getByLabel("Search campaigns").last().press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("search=spring"))).toBe(true);
});

test("the ads list sits under the creatives board", async ({ page }) => {
  await openAds(page, {}, "?tab=creatives");
  await expect(page.getByTestId("ads-list-ads")).toBeVisible();
  await expect(page.getByTestId("ads-list-ads").getByRole("row", { name: /Reel 1/ })).toContainText("TikTok");
});

test("regions: orders and value per governorate, Unknown region row, ad spend Unknown, courier prompt", async ({ page }) => {
  await openAds(page, {}, "?tab=regions");
  const live = page.getByTestId("ads-regions-live");
  const table = live.getByRole("table", { name: "Orders by region" });
  await expect(table.getByRole("row", { name: /Cairo/ })).toContainText("USD 4,000");
  await expect(table.getByRole("row", { name: /Cairo/ })).toContainText("Connect a courier to see this.");
  // Ad spend, delivery rate and return rate: none is known without a region breakdown and a courier.
  await expect(table.getByRole("row", { name: /Cairo/ }).getByText("Unknown")).toHaveCount(3);
  await expect(live.getByTestId("region-unknown")).toHaveText("Unknown region");
  await expect(live.getByTestId("regions-spend-note")).toContainText("never spread across regions by a guess");
});

test("regions with a courier show counts only for a low sample and rates only with enough shipments", async ({ page }) => {
  const courier = (low: boolean) => ({ state: "COURIER", shipments: low ? 8 : 30, finished: low ? 6 : 20, delivered: low ? 4 : 15, returned: low ? 1 : 3, failed: low ? 1 : 2, deliveryRate: low ? null : 0.75, returnRate: low ? null : 0.15, failedRate: low ? null : 0.1, lowSample: low });
  await openAds(page, { [`GET ${scope}/ads/regions`]: { json: regions({ courier: { connected: true, mode: "COURIER_CONNECTED" }, regions: [region("EG-C", "Cairo", 40, { delivery: courier(false) }), region("EG-ALX", "Alexandria", 10, { delivery: courier(true) })], unknownRegion: region(null, "Unknown region", 0) }) } }, "?tab=regions");
  await expect(page.getByTestId("delivery-EG-C")).toContainText("75% delivered · 15% returned · 10% failed (20 finished)");
  await expect(page.getByRole("row", { name: /Cairo/ }).getByRole("cell").nth(4)).toHaveText("75%");
  await expect(page.getByRole("row", { name: /Cairo/ }).getByRole("cell").nth(5)).toHaveText("15%");
  await expect(page.getByTestId("delivery-EG-ALX")).toContainText("Too few finished shipments for a rate.");
  await expect(page.getByTestId("delivery-EG-ALX")).not.toContainText("%");
});

test("a failed load shows the server's message with a retry, never demo numbers", async ({ page }) => {
  let fail = true;
  await openAds(page, { [`GET ${scope}/analytics/advertising/unified/manager`]: { json: { level: "campaign", total: 0, page: 1, limit: 10, counts: {}, totals: null, notes: [], items: [] } }, [`GET ${scope}/ads/overview`]: () => (fail ? { status: 500, json: { message: "Could not read ads", code: "INTERNAL" } } : { json: overview() }) });
  await expect(page.getByText("Could not load the Ads overview")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("ads-overview-live")).toBeVisible();
});

test("the demo Ads page is unchanged without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/ads");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await expect(page.getByTestId("ads-overview-live")).toHaveCount(0);
});
