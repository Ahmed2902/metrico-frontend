import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives } from "./helpers/home-live-fixture";
import { openAdsMore } from "./helpers/ads-more";

/* The creative reads on real data: one row per creative, a drawer with the video curve, the biggest drop and the week-by-week fatigue view. */
const scope = "/v1/stores/store_test_1";
const WEEKS = ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"];
const week = (i: number, over: Record<string, unknown> = {}) => ({ weekStart: WEEKS[i], spend: 100, impressions: 5000, plays: 2000, ctr: 0.02, cpm: 8, frequency: 1.5 + i * 0.5, hookRate: 0.3, holdRate: 0.4, ...over });
const read = (id: string, over: Record<string, unknown> = {}) => ({
  creativeId: id, provider: "META", media: "VIDEO", name: `Creative ${id}`, title: null, thumbnailUrl: null, imageUrl: null, productId: "p1", objective: "OUTCOME_SALES", adIds: ["a1"], campaignIds: ["c1"], currency: "USD", ageDays: 21,
  current: { spend: 240, spendShare: 0.62, impressions: 12000, ctr: 0.014, cpm: 9.5, frequency: 3, platformPurchases: 7, creditedOrders: 4 },
  video: { state: "KNOWN", reason: null, plays: 5200, hookSeconds: 3, hookRate: 0.31, holdLabel: "ThruPlay", holdRate: 0.27, lengthSeconds: 30, averageWatchSeconds: 9.5, averageWatchShare: 0.32, curve: [{ at: 0.25, reachedRate: 0.6, atSeconds: 7.5 }, { at: 0.5, reachedRate: 0.35, atSeconds: 15 }, { at: 1, reachedRate: 0.1, atSeconds: 30 }], largestDrop: { stage: "P25_TO_50", rate: 0.25, fromSeconds: 7.5, toSeconds: 15 } },
  series: [week(0, { ctr: 0.03 }), week(1, { ctr: 0.024 }), week(2, { ctr: 0.018 }), week(3, { ctr: 0.014 })],
  evidence: { level: "HIGH", limits: ["Orders are credited by the Metrico pixel, not by the platform."] }, ...over,
});
const reads = (items: unknown[], over: Record<string, unknown> = {}) => ({ contractVersion: "1", state: items.length ? "OK" : "NO_RESULTS", blocked: null, window: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC", weekStarts: WEEKS }, method: { summary: "One read per creative from the platform's own numbers.", limit: "Based on checkpoints the platform reports, not a second-by-second view.", rules: {} }, total: items.length, items, ...over });

async function open(page: Page, route: unknown) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) }, [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) },
    [`GET ${scope}/creatives/reads`]: route,
  } as never);
  await page.goto("/app/ads?tab=creatives");
  await goLive(page);
}

test.beforeEach(({ page }) => openAdsMore(page));

test("a video creative opens to its figures, the curve in seconds, the biggest drop and the fatigue weeks, with the checkpoint note", async ({ page }) => {
  await open(page, { json: reads([read("v1"), read("i1", { media: "IMAGE", video: null, name: "Image ad" })]) });
  const table = page.getByTestId("creative-reads");
  await expect(table).toContainText("Creative v1");
  await expect(table).toContainText("62% of the platform's creative spend");
  await page.getByTestId("read-v1").click();
  const d = page.getByTestId("creative-read-drawer");
  await expect(d.getByTestId("creative-read-credited")).toHaveText("4 orders");
  await expect(d.getByTestId("curve-0.25")).toContainText("7.5s (25%)");
  await expect(d.getByTestId("creative-read-drop")).toHaveText("The biggest drop is between 7.5s and 15s: down 25%.");
  await expect(d.getByTestId("creative-read-checkpoint-note")).toHaveText("Based on checkpoints the platform reports, not a second-by-second view.");
  await expect(d.getByTestId("creative-read-fatigue")).toContainText("frequency up");
  await expect(d.getByTestId("creative-read-weeks").getByRole("row")).toHaveCount(5);
  await expect(d.getByTestId("creative-read-limits")).toContainText("credited by the Metrico pixel");
});

test("a video with no length shows shares of the video, never seconds; too few views shows no rates; unknown credited orders is Unknown, not 0", async ({ page }) => {
  const noLength = read("v2", { current: { ...read("v2").current, creditedOrders: null }, video: { ...read("v2").video!, lengthSeconds: null, averageWatchSeconds: null, hookSeconds: null, curve: [{ at: 0.5, reachedRate: 0.35, atSeconds: null }], largestDrop: { stage: "P25_TO_50", rate: 0.25, fromSeconds: null, toSeconds: null } } });
  const thin = read("v3", { evidence: { level: "LOW", limits: ["Fewer than 100 plays."] }, video: { state: "INSUFFICIENT_SAMPLE", reason: "Only 40 plays, not enough to read.", plays: 40, hookSeconds: null, hookRate: null, holdLabel: null, holdRate: null, lengthSeconds: null, averageWatchSeconds: null, averageWatchShare: null, curve: [], largestDrop: null } });
  await open(page, { json: reads([noLength, thin]) });
  await page.getByTestId("read-v2").click();
  const d = page.getByTestId("creative-read-drawer");
  await expect(d.getByTestId("curve-0.5")).toContainText("50% of the video");
  await expect(d.getByTestId("curve-0.5")).not.toContainText("s (");
  await expect(d.getByTestId("creative-read-drop")).toContainText("25% to 50% of the video");
  await expect(d.getByTestId("creative-read-credited")).toContainText("Unknown");
  await page.keyboard.press("Escape");
  await page.getByTestId("read-v3").click();
  const d3 = page.getByTestId("creative-read-drawer");
  await expect(d3.getByTestId("creative-read-video-note")).toHaveText("Only 40 plays, not enough to read.");
  await expect(d3.getByTestId("creative-read-curve")).toHaveCount(0);
  await expect(d3.getByTestId("creative-read-checkpoint-note")).toBeVisible();
});

test("a plan that has not chosen its ad channels is told so", async ({ page }) => {
  await open(page, { json: reads([], { state: "BLOCKED", blocked: "ADVERTISING_BLOCKED" }) });
  await expect(page.getByTestId("creative-reads")).toContainText("Creatives are not available yet");
});

test("a failed read says so and retries", async ({ page }) => {
  let fail = true;
  await open(page, () => (fail ? { status: 500, json: { message: "Could not read creatives", code: "INTERNAL" } } : { json: reads([read("v1")]) }));
  await expect(page.getByTestId("creative-reads")).toContainText("Could not read creatives");
  fail = false;
  await page.getByTestId("creative-reads").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("read-v1")).toBeVisible();
});

test("a viewer (403) never sees the creative reads", async ({ page }) => {
  await open(page, { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } });
  await expect(page.getByTestId("creative-reads")).toHaveCount(0);
  await expect(page.getByText("Creative reads")).toHaveCount(0);
});
