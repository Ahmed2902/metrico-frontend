import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

/* Ads on real data: pick a campaign and everything below it narrows to it (ad groups, ads, creatives); every figure the platform reported, with graphs for all
   campaigns, each channel, a campaign, an ad group and an ad. */
const scope = "/v1/stores/store_test_1";
const label = (provider: string) => ({ META: { provider, label: "Meta", displayLabel: "Meta", beta: false }, TIKTOK: { provider, label: "TikTok", displayLabel: "TikTok", beta: false }, GOOGLE_ADS: { provider, label: "Google Ads", displayLabel: "Google Ads", beta: true } } as Record<string, unknown>)[provider];
const CAMPAIGN = "11111111-1111-4111-8111-111111111111";
const GROUP = "22222222-2222-4222-8222-222222222222";
const AD = "33333333-3333-4333-8333-333333333333";
const CREATIVE = "44444444-4444-4444-8444-444444444444";
const entity = (id: string, kind: string, name: string, over: Record<string, unknown> = {}, metadata: Record<string, unknown> = {}) => ({
  entity: { id, providerEntityId: `p-${id}`, kind, name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider: "META", providerEntityId: "act_1", name: "Main account", currency: "USD" }, campaign: { id: CAMPAIGN, providerEntityId: "pc1", name: "Winter sale" }, ...(kind === "AD" ? { group: { id: GROUP, providerEntityId: "pg1", kind: "AD_SET", name: "Cairo 25-34" } } : {}), metadata },
  channel: label("META"), currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 10, spend: 420, impressions: 9000, clicks: 130, ctr: 0.014, cpc: 3.2, cpm: 46.7, providerConversions: 11, providerConversionValue: 1100, providerRoas: 2.6, ...over },
  comparison: { spend: 300, impressions: 9000, clicks: 100, ctr: 0.011, cpc: 3, cpm: 33, providerConversions: 10, providerConversionValue: 1000, providerRoas: 3.3 }, change: {}, intelligence: { confidence: "HIGH", signals: [{ code: "ROAS_DROP", severity: "WARNING", conclusion: "Platform ROAS fell against the previous period.", evidence: {} }], limitations: ["The platform reports no reach."] },
});
const list = (items: unknown[]) => ({ contractVersion: "1", schemaVersion: "1", items, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1 } });
const point = (date: string, spend: number, over: Record<string, unknown> = {}) => ({ date, currency: "USD", spend, purchaseValue: spend * 3, purchases: 2, impressions: 1000, clicks: 40, ...over });
const daily = (points: unknown[]) => ({ window: { days: 4, current: { from: "2026-12-01", to: "2026-12-04" }, comparison: { from: "2026-11-27", to: "2026-11-30" } }, provider: "ALL", accounts: [], points, methodology: "CANONICAL_PROVIDER_DAILY_FACTS_NO_CURRENCY_CONVERSION" });
const POINTS = [point("2026-12-01", 100), point("2026-12-02", 120), point("2026-12-03", 90), point("2026-12-04", 110)];
const overview = () => ({ contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "America/New_York" }, currency: "USD", state: "OK", blocked: null, spend: { amount: 420, knownAmount: 420, state: "KNOWN", coverage: { known: 1, total: 1 }, matchesMoneyLine: true }, channels: [], firstParty: { orders: 10, ordersWithEvidence: 6, coverage: 0.6, note: "n" }, labels: { googleAds: "Google Ads" } });
const trend = () => ({ contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "America/New_York", days: 4 }, currency: "USD", state: "OK", blocked: null, channels: [{ ...(label("META") as object), reportedBy: "PLATFORM", note: "n", totals: { spend: 300, impressions: 5000, clicks: 80, ctr: 0.016, cpc: 1.25, cpm: 20, conversions: 4, conversionValue: 400, costPerConversion: 25, roas: 4 }, daysWithData: 4, daysInOtherCurrency: 0, days: ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"].map((date) => ({ date, hasData: true, spend: 75, clicks: 20, conversions: 1 })), gaps: [] }], googleCampaignTypes: null, unavailable: { device: { state: "UNKNOWN", reason: "r" } } });

type Req = { path: string; query: URLSearchParams };
async function open(page: Page, opts: { dailyFail?: boolean; tab?: string } = {}) {
  const reqs: Req[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.includes("/v1/stores/")) reqs.push({ path: u.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, ""), query: u.searchParams }); });
  let fail = Boolean(opts.dailyFail);
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview() },
    [`GET ${scope}/ads/trend`]: { json: trend() },
    [`GET ${scope}/ads/campaigns`]: { json: list([entity(CAMPAIGN, "CAMPAIGN", "Winter sale", {}, { objective: "OUTCOME_SALES", dailyBudget: 250, accessToken: "secret", isActive: true })]) },
    [`GET ${scope}/ads/groups`]: { json: list([entity(GROUP, "GROUP", "Cairo 25-34")]) },
    [`GET ${scope}/ads/ads`]: { json: list([entity(AD, "AD", "Reel 1", { providerRoas: null })]) },
    [`GET ${scope}/analytics/advertising/unified/creatives`]: { json: { ...list([entity(CREATIVE, "CREATIVE", "Reel creative")]), entityKind: "CREATIVE" } },
    [`GET ${scope}/analytics/advertising/unified/daily`]: () => (fail ? { status: 500, json: { message: "Could not read daily data", code: "INTERNAL" } } : { json: daily(POINTS) }),
  } as never);
  await page.goto(`/app/ads?tab=${opts.tab ?? "campaigns"}`);
  await goLive(page);
  return { reqs, heal: () => { fail = false; } };
}
const dailyReqs = (reqs: Req[]) => reqs.filter((r) => r.path.endsWith("/advertising/unified/daily"));

test.beforeEach(({ page }) => openAdsMore(page));

test("the campaigns tab starts with a chart of all campaigns by day and asks to select a campaign", async ({ page }) => {
  const { reqs } = await open(page);
  const chart = page.getByTestId("all-campaigns-chart");
  await expect(chart.getByRole("heading", { name: "All campaigns by day" }).first()).toBeVisible();
  await expect(chart.getByTestId("chart-all")).toBeVisible();
  await expect(chart.getByTestId("chart-all")).toContainText("USD 420");
  // Each platform is asked for at the same moment, so which request arrives first says nothing.
  expect(dailyReqs(reqs).map((r) => r.query.get("provider"))).toContain("ALL");
  await expect(page.getByTestId("select-a-campaign")).toBeVisible();
  await expect(page.getByTestId("selected-campaign")).toHaveCount(0);
});

test("selecting a campaign shows every figure with how it moved, its own chart, and narrows ad groups, ads and creatives to it", async ({ page }) => {
  const { reqs } = await open(page);
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  const sel = page.getByTestId("selected-campaign");
  await expect(sel).toHaveAttribute("data-campaign", CAMPAIGN);
  const figures = sel.getByTestId("ad-entity-figures").first();
  for (const l of ["Spend", "Impressions", "Clicks", "CTR", "CPC", "CPM", "Platform conversions", "Platform conversion value", "Platform ROAS"]) await expect(figures.locator(".mx-kpi", { has: page.getByText(l, { exact: true }) })).toBeVisible();
  await expect(figures.locator(".mx-kpi", { hasText: "Spend" }).first()).toContainText("USD 420");
  await expect(figures.locator(".mx-kpi", { hasText: "Spend" }).first()).toContainText("+40% vs previous period");
  await expect(figures).toContainText("not Shopify orders or revenue");
  const facts = sel.getByTestId("ad-entity-facts").first();
  await expect(facts).toContainText("Objective");
  await expect(facts).toContainText("Outcome sales");
  await expect(facts).toContainText("Daily budget");
  await expect(facts).toContainText("USD 250");
  await expect(facts).not.toContainText("secret");
  await expect(sel.getByTestId("ad-entity-signals").first()).toContainText("Platform ROAS fell against the previous period.");
  await expect(sel.getByTestId("ad-entity-signals").first()).toContainText("The platform reports no reach.");
  // The lists below are narrowed to the campaign, on the server.
  await expect(page.getByTestId("ads-list-groups")).toHaveAttribute("data-scope", "campaign");
  await expect(page.getByTestId("ads-list-ads")).toHaveAttribute("data-scope", "campaign");
  expect(reqs.some((r) => r.path === "/ads/groups" && r.query.get("campaignId") === CAMPAIGN)).toBe(true);
  expect(reqs.some((r) => r.path === "/ads/ads" && r.query.get("campaignId") === CAMPAIGN)).toBe(true);
  expect(reqs.some((r) => r.path.endsWith("/unified/creatives") && r.query.get("campaignId") === CAMPAIGN)).toBe(true);
  expect(dailyReqs(reqs).some((r) => r.query.get("campaignId") === CAMPAIGN && r.query.get("provider") === "META")).toBe(true);
  await expect(page.getByTestId("campaign-creatives")).toContainText("Reel creative");
});

test("selecting an ad group narrows ads and creatives again and charts the group", async ({ page }) => {
  const { reqs } = await open(page);
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  await page.getByTestId(`open-${GROUP}`).click();
  await expect(page.getByTestId("selected-group")).toHaveAttribute("data-group", GROUP);
  await expect.poll(() => reqs.some((r) => r.path === "/ads/ads" && r.query.get("groupId") === GROUP && r.query.get("campaignId") === CAMPAIGN)).toBe(true);
  await expect.poll(() => reqs.some((r) => r.path.endsWith("/unified/creatives") && r.query.get("groupId") === GROUP)).toBe(true);
  await expect.poll(() => dailyReqs(reqs).some((r) => r.query.get("groupId") === GROUP)).toBe(true);
  await page.getByRole("button", { name: "Show every ad group" }).click();
  await expect(page.getByTestId("selected-group")).toHaveCount(0);
});

test("an ad opens in a side panel with every figure and a chart for that ad; an unreported ROAS is Unknown", async ({ page }) => {
  const { reqs } = await open(page);
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  await page.getByTestId(`open-${AD}`).click();
  const panel = page.getByRole("dialog").getByTestId("ad-entity-panel");
  await expect(panel).toHaveAttribute("data-kind", "AD");
  await expect(panel).toContainText("Campaign: Winter sale");
  await expect(panel).toContainText("Ad group: Cairo 25-34");
  await expect(panel.locator(".mx-kpi", { hasText: "Platform ROAS" })).toContainText("Unknown");
  await expect(panel.getByTestId("ad-entity-chart")).toBeVisible();
  expect(dailyReqs(reqs).some((r) => r.query.get("adId") === AD)).toBe(true);
});

test("a creative opens with its figures and says why it has no chart yet", async ({ page }) => {
  await open(page);
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  await page.getByTestId(`open-${CREATIVE}`).click();
  const panel = page.getByRole("dialog").getByTestId("ad-entity-panel");
  await expect(panel).toHaveAttribute("data-kind", "CREATIVE");
  await expect(panel.getByTestId("ad-entity-no-chart")).toContainText("cannot be filtered by creative");
  await expect(panel.getByTestId("ad-entity-chart")).toHaveCount(0);
});

test("each channel on the overview has its own chart for that provider", async ({ page }) => {
  const { reqs } = await open(page, { tab: "overview" });
  await expect(page.getByTestId("chart-META")).toBeVisible();
  expect(dailyReqs(reqs).some((r) => r.query.get("provider") === "META")).toBe(true);
});

test("the ad groups list under Creatives opens a side panel too", async ({ page }) => {
  await open(page, { tab: "creatives" });
  await page.getByTestId(`open-${GROUP}`).click();
  await expect(page.getByRole("dialog").getByTestId("ad-entity-panel")).toHaveAttribute("data-kind", "GROUP");
});

test("a failed daily read says so with a retry, and the figures stay", async ({ page }) => {
  const { heal } = await open(page, { dailyFail: true });
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  const sel = page.getByTestId("selected-campaign");
  await expect(sel.getByTestId("ad-entity-figures").first()).toContainText("USD 420");
  await expect(sel.getByText("Could not read daily data").first()).toBeVisible();
  heal();
  await sel.getByRole("button", { name: "Try again" }).first().click();
  await expect(sel.getByTestId("ad-entity-chart").first()).toBeVisible();
});
