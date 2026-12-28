import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel } from "./helpers/home-live-fixture";
import { openAdsMore } from "./helpers/ads-more";

/* A campaign opens to where its shoppers drop off (ad, landing, cart, checkout, purchase) and whether its customers come back. */
const scope = "/v1/stores/store_test_1";
const CAMPAIGN = "11111111-1111-4111-8111-111111111111";
const item = (id: string, name: string, providerEntityId: string) => ({
  entity: { id, providerEntityId, kind: "CAMPAIGN", name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider: "META", providerEntityId: "act_1", name: "Main", currency: "USD" }, campaign: null, group: null, metadata: {} },
  channel: { provider: "META", label: "Meta", displayLabel: "Meta", beta: false }, currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 10, spend: 420, impressions: 9000, clicks: 130, ctr: 0.014, cpc: 3.2, cpm: 46.7, providerConversions: 11, providerConversionValue: 1100, providerRoas: 2.6 },
  comparison: { spend: 300, impressions: 9000, clicks: 100, ctr: 0.011, cpc: 3, cpm: 33, providerConversions: 10, providerConversionValue: 1000, providerRoas: 3.3 }, change: {}, intelligence: { confidence: "HIGH", signals: [], limitations: [] },
});
const list = (items: unknown[]) => ({ contractVersion: "1", schemaVersion: "1", items, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1 } });
const step = (stage: string, status: string, over: Record<string, unknown> = {}) => ({ stage, label: stage, status, entered: 1000, moved: 120, rate: 0.12, reference: 0.3, why: null, ...over });
const funnel = (over: Record<string, unknown> = {}) => ({ state: "READY", range: { from: "2026-11-22", to: "2026-12-05" }, linkedShare: 0.9, paidSessions: 5000, campaignSessions: 4500, notes: [], chains: [{ campaignId: CAMPAIGN, name: "Winter sale", provider: "META", sessions: 900, firstBroken: "CHECKOUT", adHealthy: true, steps: [step("AD", "OK", { rate: 0.02, reference: 0.018, entered: 9000, moved: 180 }), step("LANDING", "OK"), step("CART", "OK"), step("CHECKOUT", "BROKEN", { rate: 0.1, reference: 0.4 }), step("PURCHASE", "UNKNOWN", { rate: null, reference: null, entered: null, moved: null, why: "Only 12 checkouts started." })] }], ...over });
const pt = (days: number, customers: number, repeatRate: number | null, over: Record<string, unknown> = {}) => ({ days, customers, repeatRate, firstOrderContributionPerCustomer: 12, repeatContributionPerCustomer: 5, contributionState: "KNOWN", ...over });
const retention = (over: Record<string, unknown> = {}) => ({ state: "CAPTURED", store: { customers: 400, points: [] }, campaigns: [{ campaign: "META:p1", customers: 90, newCustomersLast30Days: 25, newCustomersLast7Days: 6, points: [pt(30, 80, 0.12), pt(60, 29, 0.2), pt(90, 5, null)] }], ...over });

async function open(page: Page, routes: Record<string, unknown>) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/ads/campaigns`]: { json: list([item(CAMPAIGN, "Winter sale", "p1")]) },
    ...routes,
  } as never);
  await page.goto("/app/ads?tab=campaigns");
  await goLive(page);
  await page.getByTestId(`open-${CAMPAIGN}`).click();
  await expect(page.getByTestId("selected-campaign")).toBeVisible();
}

test.beforeEach(({ page }) => openAdsMore(page));

test("a campaign shows its funnel with the first broken step highlighted; an unknown step says why and is never 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel() }, [`GET ${scope}/customers/campaigns`]: { json: retention() } });
  const f = page.getByTestId("campaign-funnel");
  await expect(f.getByTestId("campaign-funnel-headline")).toContainText("first broken step is the checkout");
  await expect(f.getByTestId("campaign-funnel-headline")).toContainText("cutting it would not fix this");
  await expect(f.getByTestId("funnel-step-CHECKOUT")).toHaveAttribute("data-first-broken", "true");
  await expect(f.getByTestId("funnel-step-CHECKOUT")).toContainText("10% against 40% for your other campaigns");
  await expect(f.getByTestId("funnel-step-AD")).toContainText("180 of 9,000 impressions clicked");
  await expect(f.getByTestId("funnel-step-LANDING")).toHaveAttribute("data-first-broken", "false");
  const purchase = f.getByTestId("funnel-step-PURCHASE");
  await expect(purchase).toContainText("Not enough data");
  await expect(purchase).toContainText("Only 12 checkouts started.");
  await expect(purchase).not.toContainText("0%");
  await expect(f).toContainText("Purchase means the pixel saw checkout complete");
});

test("when the funnel cannot be read the reason is shown and no chain", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel({ state: "TOO_FEW_LINKED", linkedShare: 0.31, chains: [] }) }, [`GET ${scope}/customers/campaigns`]: { json: retention() } });
  await expect(page.getByTestId("campaign-funnel-reason")).toContainText("31% do");
  await expect(page.getByTestId("funnel-step-AD")).toHaveCount(0);
});

test("a campaign the funnel did not judge says so", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel({ chains: [] }) }, [`GET ${scope}/customers/campaigns`]: { json: retention() } });
  await expect(page.getByTestId("campaign-funnel-none")).toBeVisible();
});

test("retention shows only horizons with enough customers; contribution that is only partly known reads at least", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel() }, [`GET ${scope}/customers/campaigns`]: { json: retention({ campaigns: [{ campaign: "META:p1", customers: 90, newCustomersLast30Days: 25, newCustomersLast7Days: 6, points: [pt(30, 80, 0.12, { contributionState: "PARTIAL" }), pt(60, 29, 0.2), pt(90, 5, null)] }] }) } });
  const r = page.getByTestId("campaign-retention");
  await expect(r.getByTestId("retention-30")).toContainText("12%");
  await expect(r.getByTestId("retention-30")).toContainText("At least USD 12");
  await expect(r.getByTestId("retention-60")).toHaveCount(0);
  await expect(r.getByTestId("retention-90")).toHaveCount(0);
});

test("customer identity being off says so instead of showing numbers", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel() }, [`GET ${scope}/customers/campaigns`]: { json: { state: "NOT_CAPTURED", campaigns: [] } } });
  await expect(page.getByTestId("campaign-retention-not-captured")).toContainText("Turn on customer identity");
});

test("fewer than 30 matured customers shows nothing for the campaign", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel() }, [`GET ${scope}/customers/campaigns`]: { json: retention({ campaigns: [{ campaign: "META:p1", customers: 12, newCustomersLast30Days: 12, newCustomersLast7Days: 3, points: [pt(30, 8, 0.1)] }] }) } });
  await expect(page.getByTestId("campaign-retention-small")).toContainText("Fewer than 30");
  await expect(page.getByTestId("campaign-retention-table")).toHaveCount(0);
});

test("a viewer (403) never sees the retention card", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/campaign-funnel`]: { json: funnel() }, [`GET ${scope}/customers/campaigns`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } });
  await expect(page.getByTestId("campaign-funnel")).toBeVisible();
  await expect(page.getByTestId("campaign-retention")).toHaveCount(0);
});
