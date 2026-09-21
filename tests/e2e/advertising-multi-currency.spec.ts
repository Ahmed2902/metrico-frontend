import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

function metrics(spend: number, purchaseValue: number, purchases: number, impressions: number, clicks: number) {
  return {
    spend,
    impressions,
    clicks,
    purchases,
    purchaseValue,
    providerRoas: spend ? purchaseValue / spend : null,
    cpa: purchases ? spend / purchases : null,
    ctr: impressions ? clicks / impressions : null,
    cpc: clicks ? spend / clicks : null,
    cpm: impressions ? (spend / impressions) * 1000 : null,
    averageDailyFrequency: null,
  };
}

const usd = metrics(9340.8, 114038.4, 1505.28, 891088, 33206);
const egp = metrics(84672, 524160, 456.96, 251341, 10485);
const zeroChange = {
  spend: 0,
  impressions: 0,
  clicks: 0,
  purchases: 0,
  purchaseValue: 0,
  providerRoas: 0,
  cpa: 0,
  ctr: 0,
  cpc: 0,
  cpm: 0,
  averageDailyFrequency: null,
};

const report = {
  window: {
    days: 30,
    current: { from: "2026-08-22", to: "2026-09-20" },
    comparison: { from: "2026-07-23", to: "2026-08-21" },
  },
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 2,
  entityCounts: { campaigns: 6, ads: 24 },
  lastInsightsSyncedAt: "2026-09-20T12:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [
    { currency: "USD", current: usd, comparison: usd, change: zeroChange },
    { currency: "EGP", current: egp, comparison: egp, change: zeroChange },
  ],
};

test("Advertising defaults to the store currency and switches KPIs without blending currencies", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": { json: report },
  });

  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Meta performance" })).toBeVisible();

  const switcher = page.getByLabel("Advertising currency");
  await expect(switcher).toBeVisible();
  await expect(switcher.getByRole("button", { name: "USD", exact: true })).toHaveClass(/active/);
  await expect(page.getByText("$9,340.80", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta is reporting more than one currency.", { exact: true })).toBeVisible();

  await switcher.getByRole("button", { name: "EGP", exact: true }).click();
  await expect(switcher.getByRole("button", { name: "EGP", exact: true })).toHaveClass(/active/);
  await expect(page.getByText(/EGP\s*84,672\.00/).first()).toBeVisible();

  // Both provider currencies remain available individually; the selected KPI view changes instead of summing them.
  await expect(page.getByRole("heading", { name: "Performance by currency" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "USD", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "EGP", exact: true })).toBeVisible();
});
