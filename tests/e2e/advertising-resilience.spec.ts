import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const metaStatus = {
  connected: true,
  status: "ACTIVE",
  configured: true,
  connection: {
    id: "meta_connection_1",
    metaUserId: "meta_user_1",
    metaBusinessId: "meta_business_1",
    scopes: ["ads_read"],
    apiVersion: "v24.0",
    tokenExpiresAt: null,
    lastSyncedAt: "2026-09-18T12:00:00.000Z",
  },
  adAccounts: [{ metaAccountId: "act_1", name: "Test account", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

const metrics = {
  spend: 100,
  impressions: 10_000,
  clicks: 200,
  purchases: 8,
  purchaseValue: 320,
  providerRoas: 3.2,
  cpa: 12.5,
  ctr: 0.02,
  cpc: 0.5,
  cpm: 10,
  averageDailyFrequency: 1.2,
};

const change = {
  spend: 0.1,
  impressions: 0,
  clicks: 0,
  purchases: 0,
  purchaseValue: 0,
  providerRoas: 0,
  cpa: 0,
  ctr: 0,
  cpc: 0,
  cpm: 0,
  averageDailyFrequency: 0,
};

const analyticsWindow = {
  days: 30,
  current: { from: "2026-08-20", to: "2026-09-18" },
  comparison: { from: "2026-07-21", to: "2026-08-19" },
};

function creativeList(thumbnailUrl: string) {
  return {
    window: analyticsWindow,
    pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    items: [
      {
        entity: {
          id: "creative-1",
          metaCreativeId: "meta-creative-1",
          name: "Creative A",
          title: "Creative A",
          body: "Primary text",
          callToActionType: "SHOP_NOW",
          imageUrl: null,
          thumbnailUrl,
          videoId: null,
        },
        currency: "USD",
        current: metrics,
        comparison: metrics,
        change,
        videoRetention: { status: "NOT_VIDEO", evidenceQuality: "LOW", current: null, comparison: null, limitations: [], minimumDiagnosticPlays: 100, change: { to25RatePoints: null, to50RatePoints: null, to75RatePoints: null, completionRatePoints: null, averageTimeWatchedSeconds: null }, interpretation: "Not a video", source: "META_VIDEO_INSIGHTS" },
      },
    ],
  };
}

test("Meta hierarchy exposes a retryable status error when no cached active connection exists", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": {
      json: {
        stores: [{ ...testStore, metaConnection: { status: "DISCONNECTED", lastSyncedAt: null } }],
      },
    },
    "GET /v1/stores/store_test_1/integrations/meta/status": {
      status: 503,
      json: { message: "Meta status unavailable", code: "META_STATUS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/ads/campaigns");
  await expect(page.getByText("Meta connection status could not be loaded.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry Meta status" })).toBeVisible();
});

test("creative preview retries fresh provider media after a failed URL", async ({ page }) => {
  let analyticsReads = 0;
  const freshPreview = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10'%3E%3Crect width='10' height='10' fill='black'/%3E%3C/svg%3E";

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/creatives": () => {
      analyticsReads += 1;
      return {
        json: creativeList(analyticsReads === 1 ? "data:image/png;base64,broken" : freshPreview),
      };
    },
  });

  await page.goto("/app/ads/creatives");
  await expect(page.getByText("Preview unavailable", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => analyticsReads).toBeGreaterThanOrEqual(2);
  await expect(page.locator('img[alt="Creative A"]')).toBeVisible();
  await expect(page.getByText("Preview unavailable", { exact: true })).toHaveCount(0);
});
