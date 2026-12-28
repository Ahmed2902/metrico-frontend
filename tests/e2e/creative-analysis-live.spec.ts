import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

const scope = "/v1/stores/store_test_1";
const funnel = (over: Record<string, number | null> = {}) => {
  const c = { impressions: 52000, clicks: 640, landingPageViews: 500, addToCart: 90, initiateCheckout: 40, purchases: 21, ...over };
  return [["impressions", "Impressions"], ["clicks", "Link clicks"], ["landingPageViews", "Landing page views"], ["addToCart", "Add to cart"], ["initiateCheckout", "Checkout started"], ["purchases", "Purchases (platform-reported)"]].map(([key, label]) => ({ key, label, count: c[key as keyof typeof c], rateFromPrevious: key === "impressions" ? null : 0.2 }));
};
const metaVideo = (over: Record<string, unknown> = {}) => ({
  adId: "ad1", provider: "META", name: "Winter reel", status: "ACTIVE", format: "VIDEO", mediaType: "VIDEO", currency: "USD",
  campaign: { id: "c1", name: "Winter sale" },
  creative: { title: "Warm layers", body: "Stay warm this winter.", callToAction: "SHOP_NOW", imageUrl: null, thumbnailUrl: null, hasVideo: true },
  delivery: { spend: 840, impressions: 52000, frequency: 2.4, cpm: 16.15 },
  clicks: { clicks: 700, linkClicks: 640, ctr: 0.0135, linkCtr: 0.0123, cpc: 1.31 },
  video: { state: "KNOWN", reason: null, definitions: { hook: "3-second video plays divided by impressions", hold: "ThruPlays divided by 3-second video plays" }, plays: 20000, hook: { seconds: 3, views: 9000, rate: 0.1731, costPerView: 0.09 }, hold: { label: "ThruPlays", views: 3000, rate: 0.3333, costPerView: 0.28 }, averageWatchSeconds: 6.4, retention: { p25: 0.5, p50: 0.3, p75: 0.2, p95: null, p100: 0.1 }, completionRate: 0.1, largestDrop: { stage: "START_TO_25", rate: 0.5 } },
  funnel: funnel(),
  results: { label: "Reported by the ad platform, not Shopify", purchases: 21, purchaseValue: 2100, roas: 2.5, costPerPurchase: 40 },
  change: { label: "Against the period right before", hookRatePoints: -0.021, holdRatePoints: null, clickRatePoints: 0.004, spend: 120 },
  diagnosis: { state: "READY", items: [{ code: "WEAK_HOOK", tone: "WATCH", title: "The first seconds are not stopping people", summary: "Only 17.3% of impressions became 3-second views, against 25% for this account’s typical Meta video.", evidence: [{ metric: "hookRate", value: 0.1731, benchmark: 0.25, unit: "RATE" }] }] },
  ...over,
});
const google = () => metaVideo({
  adId: "ad2", provider: "GOOGLE_ADS", name: "Search video", mediaType: "VIDEO",
  video: { state: "NO_VIDEO_DATA", reason: "Metrico does not read video metrics for this platform’s ads yet.", definitions: null, plays: null, hook: { seconds: null, views: null, rate: null, costPerView: null }, hold: { label: null, views: null, rate: null, costPerView: null }, averageWatchSeconds: null, retention: { p25: null, p50: null, p75: null, p95: null, p100: null }, completionRate: null, largestDrop: null },
  funnel: funnel({ landingPageViews: null, addToCart: null, initiateCheckout: null }),
  diagnosis: { state: "NEEDS_PEERS", items: [] },
});
const image = () => metaVideo({ adId: "ad3", name: "Static banner", mediaType: "IMAGE", format: "IMAGE", video: null, creative: null, diagnosis: { state: "INSUFFICIENT_SAMPLE", items: [] } });
const response = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-22", to: "2026-12-05", days: 14, timezone: "America/New_York" }, comparison: { from: "2026-11-08", to: "2026-11-21" },
  method: { summary: "Each creative is compared with the account’s own median, never with an outside benchmark.", thresholds: { MIN_PEERS: 3 }, minimumImpressionsForRates: 1000 },
  state: "OK", blocked: null, items: [metaVideo(), google(), image()], total: 3,
  benchmarks: [{ provider: "META", mediaType: "VIDEO", peers: 4, hookRate: 0.25, holdRate: 0.3, clickRate: 0.012, cartPerClick: 0.1, costPerPurchase: 55 }],
  excluded: { belowImpressions: "Ads with fewer than the minimum impressions in the period are left out." }, ...over,
});

async function open(page: Page, answer: (url: URL) => { status?: number; json: unknown }, urls: string[] = []) {
  await setupApproved(page, {
    [`GET ${scope}/creatives/top`]: { status: 500, json: { message: "n/a", code: "X" } },
    [`GET ${scope}/creatives/analysis`]: (request) => { urls.push(request.url()); return answer(new URL(request.url())); },
    [`GET ${scope}/ads/ads`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } } },
  });
  await page.goto("/app/ads?tab=creatives");
  await goLive(page);
  await expect(page.getByTestId("creative-analysis-live")).toBeVisible();
}

test.beforeEach(({ page }) => openAdsMore(page));

test("the table shows hook, hold and click rate, Unknown for what the platform does not report, and the account medians", async ({ page }) => {
  const urls: string[] = [];
  await open(page, () => ({ json: response() }), urls);
  await expect.poll(() => urls.length).toBeGreaterThan(0);
  expect(urls[0]).toContain("days=14");
  expect(urls[0]).toContain("limit=25");
  const table = page.getByRole("table", { name: "Creative analysis" });
  await expect(table.getByRole("row", { name: /Winter reel/ })).toContainText("17.3%");
  await expect(table.getByRole("row", { name: /Search video/ })).toContainText("Google Ads");
  await expect(table.getByRole("row", { name: /Search video/ })).toContainText("Unknown");
  await expect(table.getByRole("row", { name: /Static banner/ })).toContainText("n/a");
  await expect(table.getByRole("row", { name: /Static banner/ })).toContainText("Not judged");
  await expect(table.getByRole("row", { name: /Winter reel/ })).toContainText("The first seconds are not stopping people");
  await expect(page.getByTestId("analysis-method")).toContainText("never with an outside benchmark");
  await expect(page.getByRole("table", { name: "Account medians" })).toContainText("Meta · video");
});

test("a video creative opens a wide panel with every section: hook versus your median, retention, funnel, platform-reported results and change", async ({ page }) => {
  await open(page, () => ({ json: response() }));
  await page.getByTestId("analysis-ad1").click();
  const d = page.getByTestId("analysis-drawer");
  await expect(d).toBeVisible();
  await expect(d.getByTestId("analysis-copy")).toContainText("Stay warm this winter.");
  await expect(d.getByTestId("diagnosis-WEAK_HOOK")).toContainText("hookRate: 17.3% (your median 25%)");
  const video = d.getByTestId("analysis-video");
  await expect(video).toContainText("Hook rate (3-second plays)");
  await expect(video).toContainText("Hook rate: 25% is your median, so this is below it");
  await expect(video.getByTestId("video-definitions")).toContainText("3-second video plays divided by impressions");
  await expect(video.getByTestId("video-definitions")).toContainText("ThruPlays divided by 3-second video plays");
  await expect(video.getByTestId("largest-drop")).toContainText("before 25% of the video");
  await expect(video.getByRole("listitem").filter({ hasText: "Watched 95%" })).toContainText("Unknown");
  await expect(d.getByTestId("analysis-funnel")).toContainText("Purchases (platform-reported)");
  await expect(d.getByTestId("analysis-results")).toContainText("Reported by the ad platform, not Shopify");
  await expect(d.getByTestId("analysis-results")).toContainText("not Shopify truth");
  const change = d.getByTestId("analysis-change");
  await expect(change).toContainText("−2.1 points");
  await expect(change.locator("div", { hasText: /^Hold rate/ }).first()).toContainText("Unknown");
  // The panel is wide and can expand.
  const box = await page.getByRole("dialog").boundingBox();
  const viewport = page.viewportSize()!;
  expect(box!.width).toBeGreaterThanOrEqual(Math.min(viewport.width, 700) - 2);
});

test("Google Ads video is Unknown with its reason, and unreported funnel steps are Unknown, not 0", async ({ page }) => {
  await open(page, () => ({ json: response() }));
  await page.getByTestId("analysis-ad2").click();
  const d = page.getByTestId("analysis-drawer");
  await expect(d.getByTestId("video-state")).toContainText("does not read video metrics for this platform");
  await expect(d.getByTestId("analysis-funnel").getByRole("listitem").filter({ hasText: "Add to cart" })).toContainText("Unknown");
  await expect(d.getByTestId("analysis-funnel")).toContainText("Unknown, not 0");
  await expect(d.getByTestId("analysis-diagnosis")).toContainText("needs at least 3");
});

test("an image creative has no video section and says why there is no diagnosis", async ({ page }) => {
  await open(page, () => ({ json: response() }));
  await page.getByTestId("analysis-ad3").click();
  const d = page.getByTestId("analysis-drawer");
  await expect(d.getByTestId("analysis-video")).toHaveCount(0);
  await expect(d.getByTestId("analysis-diagnosis")).toContainText("too few impressions");
});

test("period, channel and type go to the server", async ({ page }) => {
  const urls: string[] = [];
  await open(page, () => ({ json: response() }), urls);
  await page.getByLabel("Analysis period").selectOption("30");
  await expect.poll(() => urls.some((u) => u.includes("days=30"))).toBe(true);
  await page.getByLabel("Analysis channel").selectOption("TIKTOK");
  await expect.poll(() => urls.some((u) => u.includes("provider=TIKTOK"))).toBe(true);
  await page.getByLabel("Analysis media type").selectOption("VIDEO");
  await expect.poll(() => urls.some((u) => u.includes("mediaType=VIDEO"))).toBe(true);
});

test("blocked, no account and failed loads are different states", async ({ page }) => {
  await open(page, () => ({ json: response({ state: "BLOCKED", blocked: "ADVERTISING_CHANNEL_REQUIRED", items: [], benchmarks: [] }) }));
  await expect(page.getByTestId("analysis-blocked")).toContainText("Choose an ad channel first");
});

test("no ad account, then a failed load with a retry", async ({ page }) => {
  let mode: "none" | "fail" | "ok" = "none";
  await open(page, () => (mode === "none" ? { json: response({ state: "NO_AD_ACCOUNT", items: [], benchmarks: [] }) } : mode === "fail" ? { status: 500, json: { message: "Could not read analysis", code: "INTERNAL" } } : { json: response() }));
  await expect(page.getByText("No ad account connected")).toBeVisible();
  mode = "fail";
  await page.getByLabel("Analysis period").selectOption("7");
  await expect(page.getByText("Could not load creative analysis")).toBeVisible();
  mode = "ok";
  await page.getByTestId("creative-analysis-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Creative analysis" })).toBeVisible();
});
