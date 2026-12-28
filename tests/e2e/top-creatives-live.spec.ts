import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { board, overview, scope } from "./helpers/ads-live-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

const fatigueOf = (state: string, reason: string | null = null, changes: Record<string, number | null> = {}) => ({ state, reason, changes: { frequency: null, ctr: null, cpa: null, roas: null, ...changes }, magnitude: 0.3 });
const item = (rank: number, over: Record<string, unknown> = {}) => ({
  rank, adId: `ad${rank}`, provider: "META", name: `Winter reel ${rank}`, status: "ACTIVE", format: "VIDEO",
  campaign: { id: "c1", name: "Winter sale" },
  creative: { title: "Warm layers", body: "Stay warm this winter.", callToAction: "SHOP_NOW", imageUrl: null, thumbnailUrl: null, hasVideo: true },
  currency: "USD", spend: 840, impressions: 52000, clicks: 640, ctr: 0.0123, frequency: 2.4,
  result: { basis: "SHOPIFY_LAST_TOUCH_PURCHASES", basisLabel: "Shopify purchases where this ad was the last touch (Metrico Pixel)", purchases: 21, costPerPurchase: 40, providerReportedPurchases: 28 },
  fatigue: fatigueOf("NONE"), ...over,
});
const response = (over: Record<string, unknown> = {}) => ({
  contractVersion: 1, range: { from: "2026-11-29", to: "2026-12-05", timezone: "America/New_York" }, comparison: { from: "2026-11-22", to: "2026-11-28" },
  basis: { ranking: "Ads are ranked by Shopify purchases where this ad was the last touch when Metrico has first-party attribution, otherwise by purchases the ad platform reports.", labels: {}, fatigue: "Symptoms only, versus the week before.", minimumImpressionsToRank: 500, fatigueThresholds: { minImpressions: 2000, minSpendShare: 0.02, frequencyRise: 0.2, ctrFall: 0.2, cpaRise: 0.15, roasFall: 0.2 } },
  state: "OK", blocked: null, ranked: 3, mixedBasis: false, excluded: { withoutResult: 2, belowImpressions: 1 },
  items: [
    item(1, { fatigue: fatigueOf("SIGNALS", null, { frequency: 0.25, ctr: -0.3, cpa: 0.18 }) }),
    item(2, { provider: "TIKTOK", name: "TikTok unboxing", creative: null, frequency: null, result: { basis: "PROVIDER_REPORTED_PURCHASES", basisLabel: "Purchases reported by the ad platform (not Shopify truth)", purchases: 9, costPerPurchase: null, providerReportedPurchases: 9 }, fatigue: fatigueOf("UNKNOWN", "NO_FREQUENCY") }),
    item(3, { name: "Static banner", creative: { title: null, body: null, callToAction: null, imageUrl: null, thumbnailUrl: null, hasVideo: false }, format: "IMAGE" }),
  ],
  ...over,
});

async function openCreatives(page: Page, answer: (url: URL) => { status?: number; json: unknown }, urls: string[] = []) {
  // Top creatives of the week sits on the Ads overview, under the board.
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview() },
    [`GET ${scope}/ads/board`]: { json: board() },
    [`GET ${scope}/creatives/top`]: (request) => { urls.push(request.url()); return answer(new URL(request.url())); },
    [`GET ${scope}/ads/ads`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } } },
  });
  await page.goto("/app/ads");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("top-creatives-live")).toBeVisible();
}

test.beforeEach(({ page }) => openAdsMore(page));

test("top creatives show the basis on every ad, a fatigue tag only for symptoms, and placeholders for missing pictures", async ({ page }) => {
  const urls: string[] = [];
  await openCreatives(page, () => ({ json: response() }), urls);
  await expect.poll(() => urls[0]).toContain("weeksAgo=0");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const list = page.getByTestId("creatives-list");
  const first = list.getByTestId("creative-ad1");
  await expect(first).toContainText("Winter reel 1");
  await expect(first).toContainText("Shopify purchases (Metrico Pixel)");
  await expect(first).toContainText("Fatigue symptoms: refresh soon");
  await expect(first.getByTestId("purchases-ad1")).toHaveText("21");
  const second = list.getByTestId("creative-ad2");
  await expect(second).toContainText("Platform-reported, not Shopify truth");
  await expect(second).not.toContainText("Fatigue");
  await expect(list.getByTestId("creative-ad3")).not.toContainText("Fatigue");
  // No picture came back: a placeholder shows, not a broken image.
  await expect(first.locator("[data-has-image]")).toHaveAttribute("data-has-image", "false");
  await expect(page.getByTestId("creatives-mixed-basis")).toHaveCount(0);
  await expect(page.getByTestId("creatives-range")).toContainText("Nov 29 to Dec 5, 2026");
  // Advice only: no button that changes an ad.
  await expect(page.getByTestId("top-creatives-live").getByRole("button", { name: /pause|publish|edit ad|boost/i })).toHaveCount(0);
});

test("a mixed basis is said out loud", async ({ page }) => {
  await openCreatives(page, () => ({ json: response({ mixedBasis: true }) }));
  await expect(page.getByTestId("creatives-mixed-basis")).toContainText("come from different sources");
});

test("the detail shows Unknown frequency, the fatigue reason, the copy, and what changed for a fatigued ad", async ({ page }) => {
  await openCreatives(page, () => ({ json: response() }));
  await page.getByTestId("creative-ad2").click();
  const drawer = page.getByTestId("creative-drawer");
  await expect(drawer).toContainText("The platform did not return this ad’s text or picture.");
  await expect(drawer.locator(".mx-kpi", { has: page.getByText("Frequency", { exact: true }) })).toContainText("Unknown");
  await expect(drawer.locator(".mx-kpi", { has: page.getByText("Cost per purchase", { exact: true }) })).toContainText("Unknown");
  await expect(drawer.getByTestId("fatigue-reason")).toContainText("This platform does not report frequency.");
  await page.keyboard.press("Escape");
  await page.getByTestId("creative-ad1").click();
  await expect(page.getByTestId("creative-copy")).toContainText("Stay warm this winter.");
  await expect(page.getByTestId("creative-copy")).toContainText("shop now");
  const fatigue = page.getByTestId("fatigue-detail");
  await expect(fatigue).toContainText("Frequency up 25% against the week before");
  await expect(fatigue).toContainText("Click-through down 30% against the week before");
  await expect(page.getByTestId("creative-drawer")).toContainText("28 purchases for this ad. That number is not Shopify truth.");
});

test("week and channel go to the server", async ({ page }) => {
  const urls: string[] = [];
  await openCreatives(page, () => ({ json: response() }), urls);
  // The overview shows the four best of last week. The choice of week and channel is with the full list, under Creatives.
  await expect(page.getByLabel("Creatives week")).toHaveCount(0);
  await page.getByRole("button", { name: "See all creatives" }).click();
  await page.getByLabel("Creatives week").selectOption("1");
  await expect.poll(() => urls.some((u) => u.includes("weeksAgo=1"))).toBe(true);
  await page.getByLabel("Creatives channel").selectOption("TIKTOK");
  await expect.poll(() => urls.some((u) => u.includes("provider=TIKTOK"))).toBe(true);
});

test("a plan that needs an ad channel chosen shows that prompt, not an empty list", async ({ page }) => {
  await openCreatives(page, () => ({ json: response({ state: "BLOCKED", blocked: "PLAN_CHANNEL_SELECTION_REQUIRED", items: [], ranked: 0 }) }));
  const blocked = page.getByTestId("creatives-blocked");
  await expect(blocked).toContainText("Choose an ad channel first");
  await expect(blocked.getByRole("link", { name: "Choose an ad channel" })).toBeVisible();
  await expect(page.getByTestId("creatives-list")).toHaveCount(0);
});

test("no ad account and no results are different states", async ({ page }) => {
  await openCreatives(page, () => ({ json: response({ state: "NO_AD_ACCOUNT", items: [], ranked: 0 }) }));
  await expect(page.getByText("No ad account connected")).toBeVisible();
});

test("no ranked ads explains how many were left out", async ({ page }) => {
  await openCreatives(page, () => ({ json: response({ state: "NO_RESULTS", items: [], ranked: 0, excluded: { withoutResult: 4, belowImpressions: 2 } }) }));
  await expect(page.getByText("No ads with a result this week")).toBeVisible();
  await expect(page.getByText("4 ads reported no purchases and 2 had fewer than 500 impressions")).toBeVisible();
});

test("a failed load shows the server's message with a retry, never demo creatives", async ({ page }) => {
  let fail = true;
  await openCreatives(page, () => (fail ? { status: 500, json: { message: "Could not read creatives", code: "INTERNAL" } } : { json: response() }));
  await expect(page.getByText("Could not load top creatives")).toBeVisible();
  await expect(page.getByTestId("creatives-list")).toHaveCount(0);
  fail = false;
  await page.getByTestId("top-creatives-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("creatives-list")).toBeVisible();
});

test("the demo's creatives are the demo store's, and the store's own are never asked for", async ({ page }) => {
  const live: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/creatives/top") && r.headers()["x-metrico-data-mode"] !== "demo") live.push(r.url()); });
  await setupApproved(page, {});
  await page.goto("/app/ads?tab=creatives");
  await expect(page.getByTestId("ads-screen")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await expect(page.getByTestId("creatives-list")).toBeVisible();
  expect(live).toEqual([]);
});
