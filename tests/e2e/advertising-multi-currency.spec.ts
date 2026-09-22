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

const metaStatus = {
  connected: true,
  status: "ACTIVE",
  configured: true,
  connection: {
    id: "meta_connection_1",
    metaUserId: "meta_user_1",
    metaBusinessId: null,
    scopes: ["ads_read"],
    apiVersion: "v24.0",
    tokenExpiresAt: null,
    lastSyncedAt: "2026-09-20T12:00:00.000Z",
  },
  adAccounts: [
    { metaAccountId: "act_usd", name: "US Account", status: "ACTIVE", currency: "USD" },
    { metaAccountId: "act_egp", name: "Egypt Account", status: "ACTIVE", currency: "EGP" },
  ],
  catalogs: [],
};

const emptyCampaigns = {
  window: report.window,
  pagination: { page: 1, limit: 8, total: 0, totalPages: 0 },
  items: [],
};

test("Advertising defaults to the store currency and switches KPIs without blending currencies", async ({ page }) => {
  let campaignCalls = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": { json: report },
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/campaigns": () => {
      campaignCalls += 1;
      return { json: emptyCampaigns };
    },
  });

  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Meta performance" })).toBeVisible();

  const switcher = page.getByLabel("Advertising currency");
  await expect(switcher).toBeVisible();
  await expect(switcher.getByRole("button", { name: "USD", exact: true })).toHaveClass(/active/);
  await expect(page.getByText("$9,340.80", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Multiple Meta currencies are active", { exact: true })).toBeVisible();
  await expect(page.getByText("Select one Meta account to preview campaigns here.", { exact: true })).toBeVisible();
  expect(campaignCalls).toBe(0);

  await switcher.getByRole("button", { name: "EGP", exact: true }).click();
  await expect(switcher.getByRole("button", { name: "EGP", exact: true })).toHaveClass(/active/);
  await expect(page.getByText(/EGP\s*84,672\.00/).first()).toBeVisible();
  expect(campaignCalls).toBe(0);

  await expect(page.getByRole("heading", { name: "Performance by currency" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "USD", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "EGP", exact: true })).toBeVisible();
});

test("Advertising scopes KPI and campaign requests to one selected Meta account", async ({ page }) => {
  const advertisingRequests: URL[] = [];
  const campaignRequests: URL[] = [];
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/advertising": (request) => {
      const url = new URL(request.url());
      advertisingRequests.push(url);
      if (url.searchParams.get("accountId") === "act_egp") {
        return { json: { ...report, selectedAdAccounts: 1, entityCounts: { campaigns: 2, ads: 8 }, currencies: [{ currency: "EGP", current: egp, comparison: egp, change: zeroChange }] } };
      }
      return { json: report };
    },
    "GET /v1/stores/store_test_1/analytics/campaigns": (request) => {
      campaignRequests.push(new URL(request.url()));
      return { json: emptyCampaigns };
    },
  });

  await page.goto("/app/ads");
  const account = page.getByLabel("Meta account scope");
  await expect(account).toBeVisible();
  await account.selectOption("act_egp");

  await expect.poll(() => advertisingRequests.at(-1)?.searchParams.get("accountId")).toBe("act_egp");
  await expect.poll(() => campaignRequests.at(-1)?.searchParams.get("accountId")).toBe("act_egp");
  await expect(page.getByText(/Egypt Account/).first()).toBeVisible();
  await expect(page.getByText(/EGP\s*84,672\.00/).first()).toBeVisible();
  await expect(page.getByText("1 account in this view", { exact: false })).toBeVisible();
  await expect(page.getByText("Switch to All selected accounts to view the store-level daily cross-channel trend.", { exact: true })).toBeVisible();
});
