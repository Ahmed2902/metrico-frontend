import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { servePictures } from "./helpers/pictures";
import { testStore } from "./helpers/mock-api";

/* The ad manager on real ad accounts: the server filters, pages and adds up; a field the platform does not report is a dash, never 0; nothing here edits an ad. */
const scope = "/v1/stores/store_test_1";
const item = (id: string, name: string, provider: string, over: Record<string, unknown> = {}) => ({
  id, name, status: "ACTIVE", effectiveStatus: "ACTIVE", statusGroup: "ACTIVE", activity: "SPENDING", provider, accountName: "Main", currency: "USD", objective: "OUTCOME_SALES", campaign: null, budget: { amount: 200, mode: "DAILY" },
  spendShareOfBudget: 0.5, daysLive: 30, spend: 1000, impressions: 50000, clicks: 700, results: 40, revenue: 4000, roas: 4, costPerResult: 25, costPerPurchase: 25, costPerAddToCart: provider === "META" ? 9 : null, cpm: 20,
  ctrLink: provider === "META" ? 0.0145 : null, lpvRate: provider === "META" ? 0.82 : null, atcRate: provider === "META" ? 0.19 : null, cvr: provider === "META" ? 0.052 : null, reach: null, frequency: null,
  spendSeries: [{ date: "2026-12-01", spend: 100 }, { date: "2026-12-02", spend: null }, { date: "2026-12-03", spend: 130 }], creative: null, ...over,
});
const response = (items: unknown[], over: Record<string, unknown> = {}) => ({
  level: "campaign", window: { from: "2026-11-18", to: "2026-12-17", days: 30 }, total: items.length, page: 1, limit: 10,
  counts: { byProvider: { META: 1, TIKTOK: 1 }, byStatus: { ACTIVE: 2, PAUSED: 0 }, byActivity: { SPENDING: 2, NO_SPEND: 0 } },
  totals: { spend: 2000, roas: 3.5, results: 80, revenue: 7000, costPerPurchase: 25, impressions: 100000, ctrLink: null }, totalsNote: null, notes: [], items, ...over,
});

/** One campaign or ad as the detail read sends it. */
const detail = (id: string, name: string) => ({
  entity: { id, providerEntityId: `p-${id}`, kind: "CAMPAIGN", name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider: "META", name: "Main", currency: "USD" }, metadata: { objective: "OUTCOME_SALES" } },
  channel: { provider: "META", label: "Meta", displayLabel: "Meta", beta: false }, currency: "USD", current: { evidenceAvailable: true, sourceRows: 10, spend: 1000 }, comparison: {}, change: {}, intelligence: { confidence: "HIGH", signals: [], limitations: [] },
});

async function open(page: Page, handler: (q: URLSearchParams) => unknown, extra: Record<string, unknown> = {}) {
  const seen: URLSearchParams[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/analytics/advertising/unified/manager`]: (r: { url(): string }) => { const q = new URL(r.url()).searchParams; seen.push(q); return handler(q); },
    ...extra,
  } as never);
  await page.goto("/app/ads");
  await goLive(page);
  return seen;
}

test("the table shows what the server sent: dashes for what a platform does not report, the server totals, and no switches", async ({ page }) => {
  await open(page, () => ({ json: response([item("c1", "Meta · Prospecting", "META"), item("c2", "TikTok · Spark", "TIKTOK")]) }));
  const m = page.getByTestId("ad-manager");
  await expect(m.getByRole("button", { name: "Open Meta · Prospecting" })).toBeVisible();
  const row = m.locator("tr[data-row='c2']");
  await expect(row).toContainText("USD 1,000");
  await expect(row).toContainText("4.00×");
  await m.getByRole("button", { name: "Funnel" }).click();
  await expect(m.locator("tr[data-row='c2']").getByText("—").first()).toBeVisible();
  await expect(m.locator("tr[data-row='c1']")).toContainText("82%");
  await expect(m.getByTestId("ad-manager-table").locator("tfoot")).toContainText("Result from 2 campaigns");
  await expect(m.getByTestId("ad-manager-table").locator("tfoot")).toContainText("USD 2,000");
  await expect(m.getByRole("switch")).toHaveCount(0);
  await expect(m.getByText("Profit after ads")).toHaveCount(0);
});

test("a campaign opens its drawer with what moved its own ROAS; a failed read says so and keeps the numbers", async ({ page }) => {
  const drivers = { status: "OK", roas: { current: 4, previous: 5 }, roasChange: -1, biggest: "cpm", drivers: [{ key: "cpm", current: 20, previous: 15, contribution: -1.2, sharePercent: 120 }, { key: "clickRate", current: 0.014, previous: 0.013, contribution: 0.2, sharePercent: -20 }] };
  await open(page, () => ({ json: response([item("c1", "Meta · Prospecting", "META"), item("c2", "TikTok · Spark", "TIKTOK")]) }), {
    [`GET ${scope}/ads/campaigns/c1`]: { json: { items: [{ ...detail("c1", "Meta · Prospecting"), roasDrivers: drivers }] } },
    [`GET ${scope}/ads/campaigns/c2`]: { status: 500, json: { message: "Could not read this campaign", code: "INTERNAL" } },
  });
  const m = page.getByTestId("ad-manager"), drawer = page.getByTestId("ad-drawer");
  await m.getByRole("button", { name: "Open Meta · Prospecting" }).click();
  await expect(drawer.getByTestId("row-roas-drivers")).toContainText("ROAS went from 5.00x to 4.00x");
  await expect(drawer.getByTestId("roas-main-driver")).toContainText("Mostly because CPM");
  // ROAS fell because of CPM, so its bar is red, not green.
  await expect(drawer.locator("li[data-driver='cpm'] .mx-driverbars-bar")).toHaveAttribute("data-helped", "false");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await m.getByRole("button", { name: "Open TikTok · Spark" }).click();
  await expect(drawer.getByTestId("row-roas-drivers").getByRole("status")).toBeVisible();
  await expect(drawer).toContainText("USD 1,000");
});

test("an ad opens its drawer with what moved its own ROAS; a failed read says so and keeps the numbers", async ({ page }) => {
  const drivers = { status: "OK", roas: { current: 4, previous: 5 }, roasChange: -1, biggest: "cpm", drivers: [{ key: "cpm", current: 20, previous: 15, contribution: -1.2, sharePercent: 120 }, { key: "clickRate", current: 0.014, previous: 0.013, contribution: 0.2, sharePercent: -20 }] };
  await open(page, () => ({ json: response([item("c1", "Meta · Prospecting", "META"), item("c2", "TikTok · Spark", "TIKTOK")]) }), {
    [`GET ${scope}/ads/ads/c1`]: { json: { items: [{ ...detail("c1", "Meta · Prospecting"), roasDrivers: drivers }] } },
    [`GET ${scope}/ads/ads/c2`]: { status: 500, json: { message: "Could not read this ad", code: "INTERNAL" } },
  });
  const m = page.getByTestId("ad-manager"), drawer = page.getByTestId("ad-drawer");
  await m.getByRole("button", { name: /^Ads/ }).click();
  await m.getByRole("button", { name: "Open Meta · Prospecting" }).click();
  await expect(drawer.getByTestId("row-roas-drivers")).toContainText("ROAS went from 5.00x to 4.00x");
  await expect(drawer.getByTestId("roas-main-driver")).toContainText("Mostly because CPM");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await m.getByRole("button", { name: "Open TikTok · Spark" }).click();
  await expect(drawer.getByTestId("row-roas-drivers").getByRole("status")).toBeVisible();
  await expect(drawer).toContainText("USD 1,000");
});

test("filters and paging go to the server; a failed read says so with Try again", async ({ page }) => {
  let fail = false;
  const seen = await open(page, () => (fail ? { status: 500, json: { message: "Could not read the manager", code: "INTERNAL" } } : { json: response([item("c1", "Meta · Prospecting", "META")], { total: 25 }) }));
  const m = page.getByTestId("ad-manager");
  await expect(m).toContainText("1–1 of 25");
  await m.getByRole("group", { name: "Platform" }).getByRole("button", { name: /^TikTok/ }).click();
  await expect.poll(() => seen.some((q) => q.get("provider") === "TIKTOK")).toBe(true);
  await m.getByRole("button", { name: "Next page" }).click();
  await expect.poll(() => seen.some((q) => q.get("page") === "2")).toBe(true);
  await m.getByRole("button", { name: /^Ads/ }).click();
  await expect.poll(() => seen.some((q) => q.get("level") === "ad")).toBe(true);
  fail = true;
  await m.getByRole("search").or(m.getByLabel("Search ads")).fill("reel");
  await expect(m.getByText("Could not read the manager")).toBeVisible();
  fail = false;
  await m.getByRole("button", { name: "Try again" }).click();
  await expect(m.getByTestId("ad-manager-table")).toBeVisible();
});

test("Creatives on real data: bars with artwork, a neutral square when there is none, dashes for fields a platform does not report, and the best third shaded", async ({ page }) => {
  const seen: URLSearchParams[] = [];
  const media = (img: string | null) => ({ format: img ? "VIDEO" : null, imageUrl: img, thumbnailUrl: img, videoId: img ? "v1" : null });
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/analytics/advertising/unified/manager`]: (r: { url(): string }) => {
      const q = new URL(r.url()).searchParams; seen.push(q);
      return { json: response([
        item("a1", "Reel one", "META", { spend: 3000, roas: 5, media: media("https://img.example.test/a.png"), creative: { threeSecondViewRate: 0.3, holdRate: 0.1, outboundCtr: 0.02, clickToPurchase: 0.03, averageOrder: 90 } }),
        item("a2", "Spark two", "TIKTOK", { spend: 2000, roas: 2, media: null }),
        item("a3", "Search three", "GOOGLE_ADS", { spend: 1000, roas: 1, media: null }),
      ], { level: "ad", total: 3 }) };
    },
  } as never);
  await servePictures(page, "img.example.test");
  await page.goto("/app/ads?tab=creatives");
  await goLive(page);
  await expect.poll(() => seen.some((q) => q.get("level") === "ad" && q.get("limit") === "100")).toBe(true);
  const board = page.getByTestId("live-creatives");
  await expect(board.getByTestId("creatives-bars")).toBeVisible();
  await expect(board.getByTestId("creatives-bars").locator("img").first()).toHaveAttribute("src", "https://img.example.test/a.png");
  await expect(board.getByRole("img", { name: "No artwork from the platform" }).first()).toBeVisible();
  const spark = board.locator("tr[data-row='a2']");
  await expect(spark).toContainText("—");
  await expect(board.getByTestId("best-roas")).toContainText("Reel one");
  await expect(board.locator("tr[data-row='a1'] td[data-best='true']").first()).toBeVisible();
});
