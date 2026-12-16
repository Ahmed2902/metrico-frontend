import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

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
  await expect(card.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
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
