import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { channel, overview, scope, spend } from "./helpers/ads-live-fixture";
import { financeBody } from "./helpers/finance-live-fixture";
import { ads, channel as homeChannel, creative, creatives, delivery, feed, finding } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

/* Up to which day ad spend is known (backend docs/MONEY_IN_OUT.md): beside net profit, on the chart, on the month's pace and on Ads. */
const note = (code: string, provider: string, date: string, message: string, severity = "WARNING") => ({ code, provider, date, message, severity });
const LATE = [note("AD_SPEND_NOT_READ_YET", "META", "2026-12-03", "Meta spend is known up to 2026-12-03. Later spend is not in these numbers yet, so profit can still go down.", "INFO")];
const STOPPED = note("AD_SPEND_STOPPED", "META", "2026-11-14", "Meta spend was last read for 2026-11-14. The days after it are Unknown, not zero. Check the connection.");
const GONE = note("AD_CHANNEL_DISCONNECTED", "TIKTOK", "2026-11-20", "TikTok is disconnected. The spend read for every account it had stays counted, up to 2026-11-20. Spend after that is not counted.");
type Quality = ReturnType<typeof note>[];
async function money(page: Page, quality: Quality, adChannels: unknown[] | null = [], kind: "known" | "partial" = "known") {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: (r: { url: () => string }) => ({ json: { ...financeBody(kind, new URL(r.url()).searchParams.get("groupBy") ?? "day"), dataQuality: quality, adChannels } }) } as never);
  await page.goto("/app/finance?days=30");
  await goLive(page);
  await expect(page.getByTestId("money-kpis")).toBeVisible();
}
const profit = (page: Page) => page.getByTestId("money-kpis").locator(".mx-metric").filter({ hasText: /^Net profit/ });
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.beforeEach(({ page }) => openAdsMore(page));

test("late ad days: net profit says up to which day, and the chart and table mark the period", async ({ page }) => {
  await money(page, LATE);
  await expect(profit(page)).toContainText("Ad spend known up to Dec 3");
  await expect(page.getByTestId("chart-waiting")).toHaveCount(1);
  await expect(page.getByTestId("money-in-out")).toContainText("Ad spend not complete yet after Dec 3");
  // Only the period that ends after that day.
  await expect(page.getByTestId("money-table").getByText("Ad spend not complete yet")).toHaveCount(1);
  await expect(page.getByTestId("ad-spend-warnings")).toHaveCount(0);
  await expect(page.getByTestId("money-data-quality")).toContainText("Meta spend is known up to Dec 3.");
  await noSideScroll(page);
});

test("a stopped and a removed channel warn under the numbers, each with its own text", async ({ page }) => {
  await money(page, [STOPPED, GONE], [], "partial");
  await expect(profit(page)).toContainText("Unknown");
  await expect(profit(page)).toContainText("Some days of ad spend are not known");
  const box = page.getByTestId("profit-gaps");
  await expect(box.getByRole("listitem")).toHaveCount(2);
  await expect(box).toContainText("last read for Nov 14");
  await expect(box).toContainText("stays counted, up to Nov 20");
  await expect(box.getByRole("link", { name: "Open Connections" }).first()).toHaveAttribute("href", "/app/integrations");
  await expect(page.getByTestId("chart-waiting")).toHaveCount(0);
  await expect(page.getByText(/AD_SPEND|AD_CHANNEL|2026-11-14/)).toHaveCount(0);
  await noSideScroll(page);
});

test("one channel stopped and one still read: the warning and the last known day are both there, each for its own channel", async ({ page }) => {
  await money(page, [{ ...LATE[0]!, provider: "TIKTOK", message: LATE[0]!.message.replace("Meta", "TikTok") }, STOPPED], [], "partial");
  await expect(profit(page)).toContainText("Some days of ad spend are not known");
  await expect(profit(page)).toContainText("Ad spend known up to Dec 3 for TikTok");
  await expect(page.getByTestId("profit-gaps").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByTestId("profit-gaps")).toContainText("Meta spend was last read for Nov 14");
  await expect(page.getByTestId("chart-waiting")).toHaveCount(1);
  await noSideScroll(page);
});

test("a store that does not check it shows nothing new", async ({ page }) => {
  await money(page, [], null);
  await expect(profit(page)).toBeVisible();
  await expect(page.getByText(/known up to|not complete yet/)).toHaveCount(0);
  await expect(page.getByTestId("chart-waiting")).toHaveCount(0);
});

for (const known of ["2026-12-03", null]) test(`Home says it beside net profit and on the month's pace (${known ?? "nothing to say"})`, async ({ page }) => {
  const fig = { actual: 1000, projected: 3000 };
  await setupApproved(page, {
    [`GET ${scope}/business-performance/money`]: { json: { ...financeBody("known", "day"), dataQuality: known ? LATE : [], adChannels: known ? [] : null } }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([homeChannel("META", "Meta")]) }, [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) },
    [`GET ${scope}/business-performance/month-pace`]: { json: { state: "PROJECTED", month: "2026-12", daysElapsed: 5, daysLeft: 26, daysInMonth: 31, weekdayAdjusted: false, currency: "EGP", sales: fig, adSpend: fig, contributionAfterAds: fig, netProfit: fig, target: null, margin: null, adSpendKnownThrough: known } },
  } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByTestId("month-pace")).toContainText("projected");
  if (!known) { await expect(page.getByText(/Ad spend known up to/)).toHaveCount(0); return; }
  await expect(page.getByTestId("pace-ad-spend")).toContainText("Ad spend known up to Dec 3.");
  await expect(page.getByTestId("hero-ad-spend")).toHaveText("Ad spend known up to Dec 3");
  await noSideScroll(page);
});

test("Ads keeps a removed channel that spent in the period, with its note, so the rows make up the total", async ({ page }) => {
  const base = channel("TIKTOK", { spend: spend(60) }) as Record<string, unknown> & { dataQuality: Record<string, unknown> };
  await setupApproved(page, { [`GET ${scope}/ads/overview`]: { json: overview({ channels: [channel("META"), { ...base, connected: false, dataQuality: { ...base.dataQuality, items: [{ code: GONE.code, message: GONE.message, provider: GONE.provider, status: "WARNING", surface: "PAID_MEDIA" }] } }, channel("GOOGLE_ADS", { connected: false, spend: spend(0) })], spend: spend(860) }) } } as never);
  await page.goto("/app/ads");
  await goLive(page);
  const table = page.getByRole("table", { name: "Data quality by platform" });
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.getByTestId("freshness-TIKTOK")).toContainText("no longer connected");
  await expect(page.getByRole("table", { name: "What each platform cannot report" })).toContainText(/up to Nov 20(, 2026)?\. Spend after that is not counted\./); // the year shows once it is not this year
});
