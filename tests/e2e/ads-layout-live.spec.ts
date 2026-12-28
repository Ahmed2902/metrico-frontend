import { expect, test, type Page } from "@playwright/test";
import { board, label, overview, scope } from "./helpers/ads-live-fixture";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* The Ads page is short: what a merchant looks at every day is on it, and the detail is one click away, in a campaign's own panel or under one closed More section. */
const list = (items: unknown[]) => ({ contractVersion: "1", items, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1 } });
const entity = (id: string, kind: string, name: string) => ({
  entity: { id, providerEntityId: `p-${id}`, kind, name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider: "META", name: "Main", currency: "USD" }, campaign: { id: "k1", providerEntityId: "pk1", name: "Winter sale" }, metadata: { objective: "OUTCOME_SALES" } },
  channel: label("META"), currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 10, spend: 420, impressions: 9000, clicks: 130, ctr: 0.014, cpc: 3.2, cpm: 40, providerConversions: 11, providerConversionValue: 1100, providerRoas: 2.6 },
  comparison: {}, change: {}, intelligence: { confidence: "HIGH", signals: [], limitations: [] },
});
const managerItem = { id: "k1", name: "Winter sale", status: "ACTIVE", effectiveStatus: "ACTIVE", statusGroup: "ACTIVE", activity: "SPENDING", provider: "META", accountName: "Main", currency: "USD", objective: null, campaign: null, budget: null, spendShareOfBudget: null, daysLive: 30, spend: 420, impressions: 9000, clicks: 130, results: 11, revenue: 1100, roas: 2.6, costPerResult: 38, costPerPurchase: 38, costPerAddToCart: null, cpm: 40, ctrLink: null, lpvRate: null, atcRate: null, cvr: null, reach: null, frequency: null, spendSeries: [], creative: null };
const manager = { level: "campaign", window: { from: "2026-11-18", to: "2026-12-17", days: 30 }, total: 1, page: 1, limit: 10, counts: { byProvider: { META: 1 }, byStatus: { ACTIVE: 1, PAUSED: 0 }, byActivity: { SPENDING: 1, NO_SPEND: 0 } }, totals: { spend: 420, roas: 2.6, results: 11, revenue: 1100, costPerPurchase: 38, impressions: 9000, ctrLink: null }, totalsNote: null, notes: [], items: [managerItem] };
const events = (provider: string, state: string, acceptanceRate: number | null) => ({ provider, state, purchases: { acceptanceRate } });

async function openAds(page: Page, routes: Record<string, unknown> = {}, tab = "") {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.headers()["x-metrico-data-mode"] !== "demo") asked.push(new URL(r.url()).pathname); });
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview() }, [`GET ${scope}/ads/board`]: { json: board() },
    [`GET ${scope}/analytics/advertising/unified/manager`]: { json: manager },
    [`GET ${scope}/ads/campaigns`]: { json: list([entity("k1", "CAMPAIGN", "Winter sale")]) }, [`GET ${scope}/ads/campaigns/k1`]: { json: list([entity("k1", "CAMPAIGN", "Winter sale")]) },
    [`GET ${scope}/ads/groups`]: { json: list([entity("g1", "GROUP", "Cairo 25-34")]) }, [`GET ${scope}/ads/ads`]: { json: list([entity("a1", "AD", "Reel 1")]) },
    ...routes,
  } as never);
  await page.goto(`/app/ads${tab}`);
  await goLive(page);
  return asked;
}

test("the detail is closed under More and is not read until it is opened; it stays open for next time", async ({ page }) => {
  const asked = await openAds(page);
  await expect(page.getByTestId("ads-board")).toBeVisible();
  const more = page.getByRole("button", { name: /More from your ad accounts/ });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("ads-more")).toHaveCount(0);
  expect(asked.filter((p) => p.endsWith("/ads/trend") || p.endsWith("/ads/campaigns"))).toEqual([]);
  await more.click();
  await expect(page.getByTestId("ads-more")).toBeVisible();
  await expect(page.getByTestId("channel-results")).toBeVisible();
  await expect.poll(() => asked.some((p) => p.endsWith("/ads/trend"))).toBe(true);
  await page.reload();
  await expect(page.getByTestId("ads-more")).toBeVisible();
});

test("a campaign's panel holds its days, its funnel, and the ad groups and ads in it", async ({ page }) => {
  await openAds(page);
  await page.getByTestId("ad-manager").getByRole("button", { name: "Open Winter sale" }).click();
  const drawer = page.getByTestId("ad-drawer");
  await expect(drawer.getByTestId("ad-entity-panel")).toBeVisible();
  await expect(drawer.getByRole("heading", { name: "Day by day" })).toBeVisible();
  await expect(drawer.getByTestId("row-in-campaign")).toContainText("Cairo 25-34");
  await expect(drawer.getByTestId("row-in-campaign")).toContainText("Reel 1");
});

test("data quality says how many purchase events reached each platform; not measured is Unknown, never 0", async ({ page }) => {
  await openAds(page, { [`GET ${scope}/event-delivery`]: { json: { contractVersion: "1", providers: [events("META", "LIVE", 0.982), events("TIKTOK", "LIVE", null)] } } });
  await expect(page.getByTestId("events-META")).toHaveText("98.2%");
  await expect(page.getByTestId("events-TIKTOK")).toHaveText("Unknown");
});

test("Creatives starts with the board, and the rest is closed under More", async ({ page }) => {
  await openAds(page, {}, "?tab=creatives");
  const more = page.getByRole("button", { name: /More about your creatives/ });
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("creatives-more")).toHaveCount(0);
  await more.click();
  await expect(page.getByTestId("creatives-more")).toBeVisible();
});
