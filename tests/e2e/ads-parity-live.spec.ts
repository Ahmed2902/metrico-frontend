import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

const scope = "/v1/stores/store_test_1";
const label = (provider: string) => ({ META: { provider, label: "Meta", displayLabel: "Meta", beta: false }, TIKTOK: { provider, label: "TikTok", displayLabel: "TikTok", beta: false }, GOOGLE_ADS: { provider, label: "Google Ads", displayLabel: "Google Ads", beta: true } } as Record<string, unknown>)[provider];
const figures = (over: Record<string, unknown> = {}) => ({ spend: 100, impressions: 5000, clicks: 80, ctr: 0.016, cpc: 1.25, cpm: 20, conversions: 4, conversionValue: 400, costPerConversion: 25, roas: 4, ...over });
const days = (dates: string[], noData: string[], over: Record<string, unknown> = {}) => dates.map((date) => (noData.includes(date) ? { date, hasData: false } : { date, hasData: true, ...figures(over) }));
const DATES = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
const channel = (provider: string, over: Record<string, unknown> = {}) => ({
  ...(label(provider) as object), reportedBy: "PLATFORM", note: "Conversions and values are the platform’s own counting.",
  totals: figures({ spend: 300 }), daysWithData: 3, daysInOtherCurrency: 0, days: days(DATES, ["2026-12-02"]), gaps: [], ...over,
});
const trend = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "America/New_York", days: 4 }, currency: "USD", state: "OK", blocked: null,
  channels: [
    channel("META"),
    channel("GOOGLE_ADS", { totals: figures({ spend: 90, conversions: null, conversionValue: null, costPerConversion: null, roas: null }), days: days(DATES, ["2026-12-02"], { conversions: null, conversionValue: null, costPerConversion: null, roas: null }), gaps: [{ metric: "frequency", reason: "Google Ads does not report frequency." }], daysInOtherCurrency: 1 }),
  ],
  googleCampaignTypes: { label: "Google Ads by campaign type", note: "Performance Max reports at asset-group level, not per ad.", items: [{ campaignType: "PERFORMANCE_MAX", campaigns: 2, ...figures({ spend: 70 }) }, { campaignType: "SEARCH", campaigns: 1, ...figures({ spend: 20, conversions: null, roas: null }) }] },
  unavailable: { device: { state: "UNKNOWN", reason: "Delivery by device is not collected from any ad platform yet, so it is never split by guess." } }, ...over,
});
const overview = () => ({
  contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "America/New_York" }, currency: "USD", state: "OK", blocked: null,
  spend: { amount: 390, knownAmount: 390, state: "KNOWN", coverage: { known: 2, total: 2 }, matchesMoneyLine: true }, channels: [],
  firstParty: { orders: 10, ordersWithEvidence: 6, coverage: 0.6, note: "n" }, labels: { googleAds: "Google Ads" },
});
const group = (id: string, name: string, provider: string, groupKind: string) => ({
  entity: { id, providerEntityId: `p-${id}`, kind: "GROUP", name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider }, campaign: { id: "c1", providerEntityId: "pc1", name: "Summer" }, metadata: { groupKind } },
  channel: label(provider), currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 5, spend: 200, impressions: 9000, clicks: 100, ctr: 0.011, cpc: 2, cpm: 22, providerConversions: 7, providerConversionValue: 700, providerRoas: 3.5 },
  comparison: {}, change: {}, intelligence: { confidence: "HIGH", signals: [], limitations: [] },
});

async function open(page: Page, routes: Record<string, unknown>, url: string) {
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview() },
    [`GET ${scope}/ads/trend`]: { json: trend() },
    ...(routes as Record<string, never>),
  });
  await page.goto(url);
  await goLive(page);
}

test.beforeEach(({ page }) => openAdsMore(page));

test("trend: a day with no data is a gap, not zero, and unreported conversions are Unknown", async ({ page }) => {
  await open(page, {}, "/app/ads");
  const live = page.getByTestId("ads-trend-live");
  await expect(live).toBeVisible();
  const meta = page.getByTestId("trend-META");
  await expect(meta).toContainText("3 of 4 days have data");
  await expect(meta.getByTestId("trend-bars-META").locator("[data-gap='no-data']")).toHaveCount(1);
  await expect(meta.getByTestId("trend-bars-META").locator("[data-has-data='true']")).toHaveCount(3);
  await expect(meta).toContainText("Dotted slot = no data for that day (not zero)");
  await expect(page.getByTestId("trend-totals-META")).toContainText("ROAS4x");
  const google = page.getByTestId("trend-GOOGLE_ADS");
  await expect(google).toContainText("Google Ads");
  await expect(google.getByTestId("trend-conversions-GOOGLE_ADS")).toHaveText("Unknown");
  await expect(google).toContainText("1 day is in another currency with no exchange rate, and is left out");
  await expect(google).toContainText("Frequency: Google Ads does not report frequency.");
  await expect(live.getByText("Reported by the platform").first()).toBeVisible();
  await page.getByLabel("Trend metric").selectOption("conversions");
  await expect(google.getByTestId("trend-bars-GOOGLE_ADS").locator("[data-gap='unreported']")).toHaveCount(3);
});

test("trend: the every-day table shows No data for a missing day and Unknown for unreported conversions", async ({ page }) => {
  await open(page, {}, "/app/ads");
  const google = page.getByTestId("trend-GOOGLE_ADS");
  await google.getByText("Every day").click();
  const table = google.getByRole("table", { name: "Google Ads by day" });
  await expect(table.getByRole("row", { name: /Dec 2/ })).toContainText("No data");
  await expect(table.getByRole("row", { name: /Dec 3/ })).toContainText("Unknown");
});

test("Google campaign types and the device split that is Unknown", async ({ page }) => {
  await open(page, {}, "/app/ads");
  const types = page.getByTestId("google-campaign-types");
  await expect(types).toContainText("Performance Max");
  await expect(types.getByRole("row", { name: /Search/ })).toContainText("Unknown");
  await expect(types).toContainText("reports at asset-group level, not per ad");
  await expect(page.getByTestId("trend-device")).toContainText("never split by guess");
});

test("trend: blocked or no account leaves the overview's own message and no empty chart", async ({ page }) => {
  await open(page, { [`GET ${scope}/ads/trend`]: { json: trend({ state: "NO_AD_ACCOUNT", channels: [], googleCampaignTypes: null }) } }, "/app/ads");
  await expect(page.getByTestId("ads-overview-live")).toBeVisible();
  await expect(page.getByTestId("ads-trend-live")).toHaveCount(0);
});

test("ad groups list ad sets, ad groups and asset groups, and says asset groups have no per-ad level", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/ads/groups`]: (r: { url(): string }) => { urls.push(r.url()); return { json: { contractVersion: "1", items: [group("g1", "Lookalike", "META", "AD_SET"), group("g2", "Brand terms", "GOOGLE_ADS", "AD_GROUP"), group("g3", "Summer PMax", "GOOGLE_ADS", "ASSET_GROUP")], pagination: { page: 1, limit: 25, total: 3, totalPages: 1 } } }; } }, "/app/ads?tab=creatives");
  const table = page.getByRole("table", { name: "Ad groups" });
  await expect(table.getByRole("row", { name: /Lookalike/ })).toContainText("Ad set");
  await expect(table.getByRole("row", { name: /Brand terms/ })).toContainText("Ad group");
  await expect(table.getByRole("row", { name: /Summer PMax/ })).toContainText("Asset group");
  await expect(table.getByRole("row", { name: /Summer PMax/ })).toContainText("no per-ad level");
  await expect(page.getByTestId("groups-asset-note")).toContainText("Performance Max");
  await page.getByLabel("groups channel").selectOption("GOOGLE_ADS");
  await expect.poll(() => urls.some((u) => u.includes("provider=GOOGLE_ADS"))).toBe(true);
});

test("creative analysis: Google video shows views and view rate, quartiles against impressions, and no hook or hold", async ({ page }) => {
  const item = {
    adId: "g1", provider: "GOOGLE_ADS", name: "YouTube spot", status: "ACTIVE", format: "VIDEO", mediaType: "VIDEO", currency: "USD", campaign: null, creative: null,
    delivery: { spend: 300, impressions: 40000, frequency: null, cpm: 7.5 }, clicks: { clicks: 400, linkClicks: null, ctr: 0.01, linkCtr: null, cpc: 0.75 },
    video: { state: "KNOWN", reason: "Google Ads does not report a 3-second view count, so hook rate and hold rate are Unknown. View rate and watch quartiles are shown instead.", definitions: { hook: null, hold: null, views: "Video views as Google counts them divided by impressions is the view rate", retention: "Share of impressions where the viewer watched 25, 50, 75 and 100 percent" }, retentionBase: "IMPRESSIONS", plays: 12000, viewRate: 0.3, hook: { seconds: null, views: null, rate: null, costPerView: null }, hold: { label: null, views: null, rate: null, costPerView: null }, averageWatchSeconds: null, retention: { p25: 0.2, p50: 0.14, p75: 0.1, p95: null, p100: 0.05 }, completionRate: 0.05, largestDrop: { stage: "P25_TO_50", rate: 0.3 } },
    funnel: [{ key: "impressions", label: "Impressions", count: 40000, rateFromPrevious: null }],
    results: { label: "Reported by the ad platform, not Shopify", purchases: null, purchaseValue: null, roas: null, costPerPurchase: null },
    change: { label: "Against the period right before", hookRatePoints: null, holdRatePoints: null, clickRatePoints: null, spend: 0 },
    diagnosis: { state: "NEEDS_PEERS", items: [] },
  };
  await open(page, {
    [`GET ${scope}/creatives/top`]: { status: 500, json: { message: "n/a", code: "X" } },
    [`GET ${scope}/ads/ads`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } } },
    [`GET ${scope}/creatives/analysis`]: { json: { contractVersion: "1", range: { from: "2026-11-22", to: "2026-12-05", days: 14, timezone: "UTC" }, comparison: { from: "2026-11-08", to: "2026-11-21" }, method: { summary: "m", thresholds: { MIN_PEERS: 3 }, minimumImpressionsForRates: 1000 }, state: "OK", blocked: null, items: [item], total: 1, benchmarks: [], excluded: { belowImpressions: "x" } } },
  }, "/app/ads?tab=creatives");
  await page.getByTestId("analysis-g1").click();
  const d = page.getByTestId("analysis-drawer");
  const g = d.getByTestId("video-google");
  await expect(g).toContainText("Video views");
  await expect(g).toContainText("30%");
  await expect(g).not.toContainText("Hook rate");
  await expect(d.getByTestId("analysis-video")).not.toContainText("Hold rate (");
  await expect(d.getByTestId("video-definitions")).toContainText("Watch quartiles");
  await expect(d.getByRole("list", { name: "Share of impressions that watched each part" })).toContainText("Watched 95%");
  await expect(d.getByTestId("analysis-video")).toContainText("not called a drop-off");
  await expect(d).toContainText("Google Ads");
});
