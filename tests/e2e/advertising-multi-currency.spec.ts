import { expect, test, type Page } from "@playwright/test";
import { board, channel, overview, scope, spend } from "./helpers/ads-live-fixture";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openAdsMore } from "./helpers/ads-more";

/* A USD store whose Google Ads account bills in EGP. Nothing is converted, and no figure ever carries the other account's currency. */
const NOTE = "The filtered rows use more than one currency, so totals are not summed. Filter by account or currency.";
const item = (id: string, name: string, provider: string, currency: string | null, amount: number) => ({
  id, name, status: "ACTIVE", effectiveStatus: "ACTIVE", statusGroup: "ACTIVE", activity: "SPENDING", provider, accountName: "Main", currency, objective: "SALES", campaign: null, budget: { amount: amount / 10, mode: "DAILY" },
  spendShareOfBudget: 0.5, daysLive: 30, spend: amount, impressions: 50000, clicks: 700, results: 40, revenue: amount * 4, roas: 4, costPerResult: amount / 40, costPerPurchase: amount / 40, costPerAddToCart: null, cpm: 20,
  ctrLink: null, lpvRate: null, atcRate: null, cvr: null, reach: null, frequency: null, spendSeries: [], creative: null, media: null,
});
const usd = item("usd1", "US prospecting", "META", "USD", 1000), egp = item("egp1", "Cairo search", "GOOGLE_ADS", "EGP", 8000);

async function open(page: Page, tab = "", rows = [egp, usd]) {
  const seen: URLSearchParams[] = [];
  const google = channel("GOOGLE_ADS", { spend: spend(null, 0), /* The server sends no results for an account it cannot count in the store's currency. */ providerReported: { label: "Reported by the platform", note: "", impressions: null, clicks: null, ctr: null, cpc: null, purchases: null, purchaseValue: null, roas: null }, dataQuality: { freshness: { state: "FRESH", latestSyncedAt: "2026-12-05T20:00:00Z", hoursSinceSync: 4, staleAfterHours: 48 }, capabilityGaps: [], fx: { state: "NOT_CONVERTED", storeCurrency: "USD", accountCurrencies: ["EGP"], note: "" }, items: [] } });
  await setupApproved(page, {
    [`GET ${scope}/ads/overview`]: { json: overview({ channels: [channel("META"), channel("TIKTOK", { connected: false }), google] }) },
    [`GET ${scope}/ads/board`]: { json: board() },
    [`GET ${scope}/analytics/advertising/unified/manager`]: (r: { url(): string }) => {
      const q = new URL(r.url()).searchParams;
      seen.push(q);
      const items = rows.filter((i) => !q.get("provider") || i.provider === q.get("provider"));
      const mixed = new Set(items.map((i) => i.currency)).size > 1;
      const total = items.reduce((t, i) => t + i.spend, 0);
      return { json: { level: q.get("level"), total: items.length, page: 1, limit: 10, counts: { byProvider: { META: 1, GOOGLE_ADS: 1 }, byStatus: { ACTIVE: 2 }, byActivity: { SPENDING: 2 } }, totals: mixed ? null : { spend: total, revenue: total * 4 }, totalsNote: mixed ? NOTE : null, notes: [], items } };
    },
  } as never);
  await page.goto(`/app/ads${tab}`);
  await goLive(page);
  return seen;
}

test.beforeEach(({ page }) => openAdsMore(page));

test("each campaign is shown in its own account's currency, and mixed currencies are never added up", async ({ page }) => {
  await open(page);
  const table = page.getByTestId("ad-manager-table");
  await expect(table.locator("tr[data-row='usd1']")).toContainText("USD 1,000");
  const cairo = table.locator("tr[data-row='egp1']");
  await expect(cairo).toContainText("EGP 8,000");
  await expect(cairo).toContainText("EGP 200.00");
  await expect(cairo).not.toContainText("USD");
  await expect(table.locator("tr[data-row='usd1']")).not.toContainText("EGP");
  await expect(page.getByTestId("ad-manager-notes")).toContainText("more than one currency, so totals are not summed");
  await expect(table.locator("tfoot")).not.toContainText(/USD|EGP/);
});

test("filtering to one platform goes to the server and gives a total in that account's currency", async ({ page }) => {
  const seen = await open(page);
  await expect(page.getByTestId("ad-manager-table")).toBeVisible();
  await page.getByTestId("ad-manager").getByRole("group", { name: "Platform" }).getByRole("button", { name: /^Google Ads/ }).click();
  await expect.poll(() => seen.some((q) => q.get("provider") === "GOOGLE_ADS")).toBe(true);
  const table = page.getByTestId("ad-manager-table");
  await expect(table.locator("tr[data-row='usd1']")).toHaveCount(0);
  await expect(table.locator("tfoot")).toContainText("EGP 8,000");
  await expect(table).not.toContainText("USD");
});

test("an account in another currency leaves the store's total spend Unknown and says it was not converted", async ({ page }) => {
  await open(page);
  const total = page.getByTestId("ads-kpis").locator(".mx-kpi", { has: page.getByText("Total spend", { exact: true }) });
  await expect(total).toContainText("Unknown");
  await expect(total).toContainText("At least USD 1,000");
  await expect(page.getByTestId("ads-overview-live")).toContainText("Another currency, with no exchange rate: left out of spend");
  await expect(page.getByText("USD 8,000")).toHaveCount(0);
});

test("creatives in two currencies are ranked and charted one currency at a time", async ({ page }) => {
  await open(page, "?tab=creatives");
  const creatives = page.getByTestId("live-creatives"), table = creatives.getByTestId("creatives-table");
  const pick = creatives.getByRole("group", { name: "Currency" });
  await expect(pick.getByRole("button")).toHaveText(["EGP (1)", "USD (1)"]);
  await expect(table.locator("tr[data-row='egp1']")).toContainText("EGP 8,000");
  await expect(table.locator("tr[data-row='usd1']")).toHaveCount(0);
  await pick.getByRole("button", { name: /USD/ }).click();
  await expect(table.locator("tr[data-row='usd1']")).toContainText("USD 1,000");
  await expect(creatives.getByTestId("creatives-bars").locator("figure")).toHaveCount(1);
  await table.getByRole("button", { name: "Open US prospecting" }).click();
  await expect(page.getByTestId("ad-drawer")).toContainText("USD 1,000");
});

test("an ad whose currency the platform did not send shows no currency code", async ({ page }) => {
  await open(page, "", [usd, item("none1", "No currency", "TIKTOK", null, 500)]);
  const row = page.getByTestId("ad-manager-table").locator("tr[data-row='none1']");
  await expect(row).toContainText("500");
  await expect(row).not.toContainText(/USD|EGP/);
});
