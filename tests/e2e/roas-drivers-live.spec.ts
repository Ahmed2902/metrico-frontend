import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

/* AHM-306 on real data: what moved a platform's ROAS, per channel, from providerReported.roasDrivers. */
const scope = "/v1/stores/store_test_1";
const label = (provider: string, name: string) => ({ provider, label: name, displayLabel: name, beta: false });
const spend = (amount: number) => ({ amount, knownAmount: amount, state: "KNOWN", coverage: { known: 1, total: 1 }, currency: "USD" });
const reported = (roasDrivers: unknown) => ({ label: "Reported by the platform", note: "n", impressions: 50000, clicks: 600, ctr: 0.012, cpc: 1.3, purchases: 30, purchaseValue: 2400, roas: 3, roasDrivers });
const shopify = { label: "Shopify orders credited by the Metrico pixel", note: "n", state: "PARTIAL", orders: 12, revenue: 1500, roas: 1.88 };
const quality = { freshness: { state: "FRESH", latestSyncedAt: "2026-12-05T20:00:00Z", hoursSinceSync: 4, staleAfterHours: 48 }, capabilityGaps: [], fx: { state: "SAME_CURRENCY", storeCurrency: "USD", accountCurrencies: ["USD"], note: "n" }, items: [] };
const channel = (provider: string, name: string, roasDrivers: unknown, connected = true) => ({ ...label(provider, name), connected, spend: spend(800), providerReported: reported(roasDrivers), shopify, dataQuality: quality });
const ok = { status: "OK", roas: { current: 3, previous: 2 }, roasChange: 1, biggest: "clickToPurchase", drivers: [
  { key: "cpm", current: 12, previous: 11, contribution: -0.2, sharePercent: -20 },
  { key: "clickRate", current: 0.012, previous: 0.011, contribution: 0.3, sharePercent: 30 },
  { key: "clickToPurchase", current: 0.05, previous: 0.04, contribution: 0.6, sharePercent: 60 },
  { key: "orderValue", current: 80, previous: 76, contribution: 0.3, sharePercent: 30 },
] };
const overview = (channels: unknown[]) => ({ contractVersion: "1", range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", state: "OK", blocked: null, spend: { amount: 1600, knownAmount: 1600, state: "KNOWN", coverage: { known: 2, total: 2 }, matchesMoneyLine: true }, channels, firstParty: { orders: 100, ordersWithEvidence: 60, coverage: 0.6, note: "n" }, labels: { googleAds: "Google Ads" } });

async function open(page: Page, channels: unknown[]) {
  await setupApproved(page, { [`GET ${scope}/ads/overview`]: { json: overview(channels) }, [`GET ${scope}/ads/campaigns`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } } } });
  await page.goto("/app/ads");
  await goLive(page);
  await expect(page.getByTestId("ads-overview-live")).toBeVisible();
  return page.getByTestId("roas-drivers-card");
}

test.beforeEach(({ page }) => openAdsMore(page));

test("each driver's signed share adds up to 100 and the biggest is marked", async ({ page }) => {
  const card = await open(page, [channel("META", "Meta", ok)]);
  const meta = card.locator("[data-provider='META']");
  await expect(meta).toContainText("ROAS went from 2.00x to 3.00x");
  const shares = await meta.locator("li[data-driver]").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-share"))));
  expect(shares).toEqual([-20, 30, 60, 30]);
  expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
  await expect(meta.locator("li[data-driver='clickToPurchase']")).toHaveAttribute("data-biggest", "true");
  await expect(meta.locator("li[data-driver='cpm']")).toContainText("−20%");
  await expect(meta.locator("li[data-driver='cpm']")).toContainText("a higher CPM counts against ROAS");
  await expect(meta.locator("li[data-driver='clickToPurchase'] .mx-driverbars-bar")).toHaveAttribute("data-sign", "up");
  await expect(meta.locator("li[data-driver='cpm'] .mx-driverbars-bar")).toHaveAttribute("data-sign", "down");
  // ROAS went up, so what made up the rise is green and what held it back is red.
  await expect(meta.locator("li[data-driver='clickToPurchase'] .mx-driverbars-bar")).toHaveAttribute("data-helped", "true");
  await expect(meta.locator("li[data-driver='cpm'] .mx-driverbars-bar")).toHaveAttribute("data-helped", "false");
  await expect(card.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("with a courier the ROAS on delivered orders is a second split, with the delivered share as a driver; without one it says so", async ({ page }) => {
  const delivered = { note: "Orders still on the way are not counted yet.", drivers: { status: "OK", roas: { current: 1.2, previous: 1.6 }, roasChange: -0.4, biggest: "deliveryRate", drivers: [
    { key: "cpm", current: 12, previous: 12, contribution: 0, sharePercent: 0 }, { key: "clickRate", current: 0.012, previous: 0.012, contribution: 0, sharePercent: 0 }, { key: "clickToOrder", current: 0.02, previous: 0.02, contribution: 0, sharePercent: 0 },
    { key: "itemsPerOrder", current: 1.5, previous: 1.4, contribution: 0.1, sharePercent: -25 }, { key: "itemValue", current: 50, previous: 50, contribution: 0, sharePercent: 0 }, { key: "deliveryRate", current: 0.6, previous: 0.85, contribution: -0.5, sharePercent: 125 },
  ] } };
  const none = { state: "NO_COURIER", orders: null, revenue: null }, sums = { platform: { orders: 1, revenue: 1 }, store: { orders: 1, revenue: 1 }, platformOverStorePercent: { orders: 0, revenue: 0 }, storeOverDeliveredPercent: { orders: null, revenue: null } };
  const card = await open(page, [{ ...channel("META", "Meta", ok), deliveredRoas: delivered }, { ...channel("TIKTOK", "TikTok", ok), deliveredRoas: null, comparison: { ...sums, delivered: none } }]);
  const meta = card.getByTestId("delivered-roas-META");
  await expect(meta).toContainText("ROAS went from 1.60x to 1.20x");
  await expect(meta.getByTestId("roas-main-driver")).toHaveText("Mostly because delivered share of order value went down (+125% of the change).");
  await expect(meta.locator("li[data-driver='itemsPerOrder']")).toContainText("1.40 → 1.50");
  await expect(meta.locator("li[data-driver='deliveryRate']")).toContainText("85% → 60%");
  await expect(card.getByTestId("delivered-roas-TIKTOK")).toContainText("Connect a courier to see this.");
  await expect(card.locator("[data-provider='META']").getByTestId("items-not-available")).toContainText("Not available from this platform");
});

test("nothing to compare and not available are said in words, never 0", async ({ page }) => {
  const card = await open(page, [
    channel("META", "Meta", { status: "NOTHING_TO_COMPARE", reason: "NO_PREVIOUS_SPEND" }),
    channel("TIKTOK", "TikTok", { status: "NOT_AVAILABLE", reason: "PURCHASES_NOT_REPORTED" }),
    channel("GOOGLE_ADS", "Google Ads", null),
  ]);
  await expect(card.locator("[data-provider='META']")).toContainText("There was no spend in the previous period, so there is nothing to compare.");
  await expect(card.locator("[data-provider='TIKTOK']").getByTestId("roas-drivers-unavailable")).toHaveText("Not available from this platform.");
  await expect(card.locator("[data-provider='GOOGLE_ADS']")).toContainText("No data to split");
  await expect(card).not.toContainText("0.00x");
});

test("what each driver did on its own is shown instead of its share, which can pass 100% when they pull against each other", async ({ page }) => {
  const card = await open(page, [channel("META", "Meta", { status: "OK", roas: { current: 2.8, previous: 3 }, roasChange: -0.2, biggest: "clickRate", drivers: [
    { key: "cpm", current: 12, previous: 12, contribution: 0, sharePercent: 0, effectPercent: 0 },
    { key: "clickRate", current: 0.009, previous: 0.018, contribution: -0.7, sharePercent: 800, effectPercent: -50 },
    { key: "clickToPurchase", current: 0.08, previous: 0.043, contribution: 0.6, sharePercent: -700, effectPercent: 86.7 },
  ] })]);
  const meta = card.locator("[data-provider='META']"), row = (key: string) => meta.locator(`li[data-driver='${key}']`);
  await expect(meta.getByTestId("roas-main-driver")).toHaveText("Mostly because click rate went down: on its own this would have cut the return by 50%.");
  await expect(row("clickRate")).toContainText("1.8% → 0.9%: on its own this would have cut the return by 50%");
  await expect(row("clickRate").locator(".mx-driverbars-bar")).toHaveAttribute("data-helped", "false");
  await expect(row("clickToPurchase")).toContainText("raised the return by 86.7%");
  await expect(row("clickToPurchase").locator(".mx-driverbars-bar")).toHaveAttribute("data-helped", "true");
  await expect(row("cpm")).toContainText("on its own this would not have changed the return");
  await expect(card).not.toContainText(/[78]00%/);
});

test("a return that barely moved is said with both numbers, and an older answer without them keeps its plain line", async ({ page }) => {
  const card = await open(page, [
    channel("META", "Meta", { status: "NOTHING_TO_COMPARE", reason: "NO_CHANGE", roas: { current: 4.01, previous: 3.98 } }),
    channel("TIKTOK", "TikTok", { status: "NOTHING_TO_COMPARE", reason: "NO_CHANGE" }),
  ]);
  await expect(card.locator("[data-provider='META']").getByTestId("roas-drivers-nothing")).toHaveText("Return stayed about the same (3.98x before, 4.01x now), so there is nothing to explain.");
  await expect(card.locator("[data-provider='TIKTOK']").getByTestId("roas-drivers-nothing")).toHaveText("ROAS did not change, so there is nothing to split.");
});

test("an older server with no roasDrivers shows no card", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/ads/overview`]: { json: overview([{ ...channel("META", "Meta", undefined), providerReported: { ...reported(undefined), roasDrivers: undefined } }]) }, [`GET ${scope}/ads/campaigns`]: { json: { contractVersion: "1", items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 1 } } } });
  await page.goto("/app/ads");
  await goLive(page);
  await expect(page.getByTestId("ads-overview-live")).toBeVisible();
  await expect(page.getByTestId("roas-drivers-card")).toHaveCount(0);
});

test("screenshots at 375 and 1440", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  const card = await open(page, [channel("META", "Meta", ok), channel("TIKTOK", "TikTok", { status: "NOT_AVAILABLE", reason: "PURCHASES_NOT_REPORTED" })]);
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: `artifacts/visual/roas-drivers-${testInfo.project.name}.png` });
});
