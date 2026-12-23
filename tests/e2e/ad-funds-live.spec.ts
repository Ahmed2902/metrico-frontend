import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { board, overview } from "./helpers/ads-live-fixture";
import { delivery, money } from "./helpers/home-live-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Days of ad spend left (AHM-298), on Ads and as an alert on Home. */
const scope = "/v1/stores/store_test_1";
const account = (over: Record<string, unknown>) => ({ id: "a", providerEntityId: "1", provider: "META", displayLabel: "Meta", name: "Main account", currency: "EGP", status: "OK", limitedBy: "SPEND_CAP", remaining: 9000, spendCap: 20000, averageDailySpend: 1000, daysLeft: 9, asOf: "2026-12-22T04:00:00Z", reason: null, ...over });
const LOW = account({ id: "t", provider: "TIKTOK", name: "TikTok shop", status: "LOW", limitedBy: "BALANCE", remaining: 1500, spendCap: null, daysLeft: 1.5 });
const NOT_KNOWN = account({ id: "g", provider: "GOOGLE_ADS", name: "Search", status: "UNKNOWN", limitedBy: null, remaining: null, spendCap: null, daysLeft: null, reason: "The balance is not read yet." });
const funds = (accounts: unknown[]) => ({ warningDays: 2, warningDaysIsDefault: true, spendWindow: { from: "2026-12-16", to: "2026-12-22" }, state: "OK", accounts });

async function open(page: Page, path: string, answer: unknown, extra: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) }, [`GET ${scope}/ads/overview`]: { json: overview() }, [`GET ${scope}/ads/board`]: { json: board() }, [`GET ${scope}/ads/funds`]: answer, ...extra } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto(path);
}

test("Ads lists every account with its days left, warns about the low one and says why one is not known", async ({ page }) => {
  await open(page, "/app/ads", { json: funds([LOW, account({}), NOT_KNOWN]) });
  const list = page.getByTestId("ad-funds");
  await expect(list.locator('[data-status="LOW"]')).toContainText("1.5 days");
  await expect(list.locator('[data-status="LOW"]')).toContainText("Top up in TikTok Ads Manager");
  await expect(list.locator('[data-status="OK"]')).toContainText("9 days");
  await expect(list.locator('[data-status="UNKNOWN"]')).toContainText("The balance is not read yet.");
  await expect(list.locator('[data-status="UNKNOWN"]')).not.toContainText("0");
  await expect(page.getByTestId("ad-funds-alert").getByRole("alert")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("Home shows an alert only for an account that is running out, with the way to Ads", async ({ page }) => {
  await open(page, "/app/overview", { json: funds([LOW, account({}), NOT_KNOWN]) });
  const alert = page.getByTestId("ad-funds-alert");
  await expect(alert.getByRole("alert")).toHaveCount(1);
  await expect(alert).toContainText("TikTok shop: 1.5 days of ad spend left");
  // It comes first: a warning below the numbers is read too late.
  const top = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y;
  expect(await top(alert)).toBeLessThan(await top(page.getByTestId("home-screen").locator(".mx-kpi, .mx-metric").first()));
  await expect(alert.getByRole("link", { name: "Open Ads" })).toHaveAttribute("href", /\/app\/ads/);
});

test("no alert when every account has enough", async ({ page }) => {
  await open(page, "/app/ads", { json: funds([account({})]) });
  await expect(page.getByTestId("ad-funds")).toBeVisible();
  await expect(page.getByTestId("ad-funds-alert")).toHaveCount(0);
});

test("a server without the read leaves the page as it was", async ({ page }) => {
  await open(page, "/app/ads", { status: 404, json: { code: "NOT_FOUND", message: "Route not found" } });
  await expect(page.getByTestId("ads-overview-live")).toBeVisible();
  await expect(page.getByText("Days of ad spend left")).toHaveCount(0);
  await expect(page.getByText("Could not load the ad balances")).toHaveCount(0);
});

test("a Viewer's Home does not ask for the balances", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/ads/funds")) asked.push(r.url()); });
  await open(page, "/app/overview", { json: funds([LOW]) }, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } });
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("ad-funds-alert")).toHaveCount(0);
  expect(asked).toEqual([]);
});
