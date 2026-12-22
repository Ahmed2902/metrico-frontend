import { expect, test, type Page } from "@playwright/test";
import { board, channel, overview, scope, view } from "./helpers/ads-live-fixture";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* The Ads page offers a platform only once it is connected. */
const PROVIDER = { meta: "META", tiktok: "TIKTOK", google: "GOOGLE_ADS" } as const;
type Platform = keyof typeof PROVIDER;

async function open(page: Page, connected: Platform[]) {
  const views = Object.fromEntries([["all", view(connected, 3)], ...connected.map((p) => [p, view([p], 3)])]);
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview({ channels: (Object.keys(PROVIDER) as Platform[]).map((p) => channel(PROVIDER[p], { connected: connected.includes(p) })) }) },
    [`GET ${scope}/ads/board`]: { json: board({ platforms: connected, views }) },
  } as never);
  await page.goto("/app/ads");
  await goLive(page);
}
const tabs = (page: Page) => page.getByTestId("ads-board").getByRole("group", { name: "Platform", exact: true }).first().getByRole("button");
const cards = (page: Page) => page.getByTestId("spend-by-channel").locator("li[data-channel]");

for (const [name, connected, labels] of [
  ["every platform connected", ["meta", "tiktok", "google"], ["All platforms", "Meta", "TikTok", "Google Ads"]],
  ["only TikTok connected", ["tiktok"], ["All platforms", "TikTok"]],
  ["Meta and TikTok connected", ["meta", "tiktok"], ["All platforms", "Meta", "TikTok"]],
  ["Google Ads connected without Meta", ["tiktok", "google"], ["All platforms", "TikTok", "Google Ads"]],
] as [string, Platform[], string[]][]) {
  test(`${name}: the platform switch and the spend card list exactly those`, async ({ page }) => {
    await open(page, connected);
    await expect(tabs(page)).toHaveText(labels);
    await expect(cards(page)).toHaveCount(connected.length);
    for (const p of connected) await expect(page.getByTestId("spend-by-channel").locator(`li[data-channel="${p}"]`)).toBeVisible();
  });
}
