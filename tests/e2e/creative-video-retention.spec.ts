import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const window = {
  days: 30,
  current: { from: "2026-08-22", to: "2026-09-20" },
  comparison: { from: "2026-07-23", to: "2026-08-21" },
};

const creativeEntity = {
  id: "creative_internal_1",
  metaCreativeId: "creative_meta_1",
  name: "Autumn Launch Video",
  title: "Autumn Launch",
  body: "Shop the new autumn edit.",
  imageUrl: null,
  thumbnailUrl: null,
  objectStorySpec: null,
  assetFeedSpec: null,
  callToActionType: "SHOP_NOW",
  linkUrl: "https://example.com/products/autumn-launch",
  videoId: null,
};

const currentMetrics = {
  spend: 100,
  impressions: 10000,
  clicks: 500,
  purchases: 25,
  purchaseValue: 1000,
  providerRoas: 10,
  cpa: 4,
  ctr: 0.05,
  cpc: 0.2,
  cpm: 10,
  averageDailyFrequency: 1.4,
};

const comparisonMetrics = { ...currentMetrics, spend: 80, impressions: 9000, clicks: 420, purchases: 20, purchaseValue: 800 };
const metricChange = { spend: 0.25, impressions: 0.111, clicks: 0.19, purchases: 0.25, purchaseValue: 0.25, providerRoas: 0, cpa: 0, ctr: 0.071, cpc: 0.05, cpm: 0.125, averageDailyFrequency: 0 };

const retention = {
  status: "READY",
  evidenceQuality: "HIGH",
  minimumDiagnosticPlays: 100,
  current: {
    plays: 1000,
    watched25: 760,
    watched50: 600,
    watched75: 420,
    watched95: 320,
    watched100: 240,
    thruplays: 340,
    watched30Seconds: 290,
    averageTimeWatchedSeconds: 13.4,
    rates: { to25: 0.76, to50: 0.6, to75: 0.42, to95: 0.32, completion: 0.24 },
    transitions: { startTo25: 0.76, p25To50: 600 / 760, p50To75: 0.7, p75To95: 320 / 420, p95To100: 0.75 },
    largestDropStage: "P50_TO_75",
    largestDropRate: 0.3,
  },
  comparison: {
    plays: 900,
    watched25: 675,
    watched50: 522,
    watched75: 351,
    watched95: 270,
    watched100: 198,
    thruplays: 300,
    watched30Seconds: 250,
    averageTimeWatchedSeconds: 12.2,
    rates: { to25: 0.75, to50: 0.58, to75: 0.39, to95: 0.3, completion: 0.22 },
    transitions: { startTo25: 0.75, p25To50: 522 / 675, p50To75: 351 / 522, p75To95: 270 / 351, p95To100: 198 / 270 },
    largestDropStage: "P50_TO_75",
    largestDropRate: 1 - 351 / 522,
  },
  change: { to25RatePoints: 0.01, to50RatePoints: 0.02, to75RatePoints: 0.03, completionRatePoints: 0.02 },
  limitations: [],
  interpretation: "Observed Meta video checkpoints only.",
};

function listResponse(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: "2.0", entityKind: "CREATIVE", filters: { provider: "ALL", accountId: null, currency: null }, window,
    pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    items: [{
      entity: { id: creativeEntity.id, providerEntityId: creativeEntity.metaCreativeId, kind: "CREATIVE", name: creativeEntity.name, status: null, effectiveStatus: null,
        account: { id: "11111111-1111-4111-8111-111111111111", provider: "META", providerEntityId: "act_1", name: "Meta Main", currency: "USD" }, metadata: { ...creativeEntity, ...overrides } },
      currency: "USD", current: { ...currentMetrics, providerConversions: 25, providerConversionValue: 1000 }, comparison: comparisonMetrics, change: metricChange,
      intelligence: { confidence: "HIGH", signals: [], limitations: [] }, videoRetention: retention,
    }],
  };
}

const metaStatus = {
  connected: true,
  configured: true,
  status: "ACTIVE",
  connection: { id: "meta_connection_1", metaUserId: "meta_user_1", metaBusinessId: null, scopes: ["ads_read"], apiVersion: "v24.0", tokenExpiresAt: null, lastSyncedAt: "2026-09-20T00:00:00.000Z" },
  adAccounts: [{ metaAccountId: "act_1", name: "Meta Main", status: "ACTIVE", currency: "USD" }],
  catalogs: [],
};

test("creative list surfaces observed retention, including video inferred from provider evidence", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-12T12:00:00Z") });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/creatives": { json: listResponse() },
  });

  await page.goto("/app/ads/creatives");

  await expect(page.getByRole("heading", { name: "Creatives / assets", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Video retention")).toBeVisible();
  await expect(page.getByText("76.0%")).toBeVisible();
  await expect(page.getByText("24.0%")).toBeVisible();
  await expect(page.getByText("50–75%")).toBeVisible();
  await expect(page.getByText(/observed Meta checkpoints, not semantic hook\/body analysis/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect retention ↗" })).toHaveAttribute(
    "href",
    "/app/ads/creatives/creative_internal_1?from=2026-09-13&to=2026-10-12&days=30&provider=META&accountId=11111111-1111-4111-8111-111111111111&metaAccountId=act_1",
  );
});

test("creative detail keeps the 95% checkpoint and canonical scope on its return link", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-10-12T12:00:00Z") });
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/creatives/creative_internal_1": {
      json: {
        window,
        entity: creativeEntity,
        currency: "USD",
        current: currentMetrics,
        comparison: comparisonMetrics,
        change: metricChange,
        attributionSettings: [],
        videoRetention: retention,
      },
    },
  });

  const detailRequests: URL[] = [];
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.endsWith("/analytics/creatives/creative_internal_1")) detailRequests.push(url);
  });
  await page.goto("/app/ads/creatives/creative_internal_1?from=2026-09-13&to=2026-10-12&days=30&provider=META&accountId=11111111-1111-4111-8111-111111111111&metaAccountId=act_1&currency=USD");
  await expect(page.getByRole("heading", { name: "Video retention" })).toBeVisible();
  await expect(page.getByText("75% → 95%", { exact: true })).toBeVisible();
  await expect(page.getByText("95% → 100%", { exact: true })).toBeVisible();
  await expect(page.getByText(/largest observed loss: 50% → 75%/i)).toBeVisible();
  expect(detailRequests.at(-1)?.searchParams.get("accountId")).toBe("act_1");
  expect(detailRequests.at(-1)?.searchParams.has("canonicalAccountId")).toBe(false);
  await expect(page.getByRole("link", { name: "Back to creatives" })).toHaveAttribute("href", "/app/ads/creatives?from=2026-09-13&to=2026-10-12&days=30&provider=META&accountId=11111111-1111-4111-8111-111111111111&currency=USD");
});

test("non-video creatives never receive fabricated retention metrics", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/advertising/unified/creatives": {
      json: {
        ...listResponse({ videoId: null }),
        items: [{
          entity: { ...listResponse().items[0]!.entity, id: "creative_static_1", name: "Static image", metadata: { videoId: null } },
          intelligence: { confidence: "HIGH", signals: [], limitations: [] },
          currency: "USD",
          current: currentMetrics,
          comparison: comparisonMetrics,
          change: metricChange,
          videoRetention: { ...retention, status: "NOT_VIDEO", current: null, comparison: null },
        }],
      },
    },
  });

  await page.goto("/app/ads/creatives");
  await expect(page.getByText("Not applicable to this creative format.")).toBeVisible();
  await expect(page.getByText("76.0%")).toHaveCount(0);
});
