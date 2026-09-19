import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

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
    lastSyncedAt: "2026-09-12T22:00:00.000Z",
  },
  adAccounts: [
    { metaAccountId: "act_1", name: "Test account", status: "ACTIVE", currency: "USD" },
  ],
  catalogs: [],
};

const currentMetrics = {
  spend: 120,
  impressions: 10_000,
  clicks: 270,
  purchases: 12,
  purchaseValue: 420,
  providerRoas: 3.5,
  cpa: 10,
  ctr: 0.027,
  cpc: 0.444,
  cpm: 12,
  averageDailyFrequency: 1.4,
};

const comparisonMetrics = {
  ...currentMetrics,
  spend: 100,
  clicks: 220,
  purchases: 10,
  purchaseValue: 300,
  providerRoas: 3,
  ctr: 0.022,
};

const changes = {
  spend: 0.2,
  impressions: 0,
  clicks: 0.227,
  purchases: 0.2,
  purchaseValue: 0.4,
  providerRoas: 0.167,
  cpa: 0,
  ctr: 0.227,
  cpc: null,
  cpm: null,
  averageDailyFrequency: null,
};

const retention = {
  source: "META_VIDEO_INSIGHTS",
  status: "READY",
  evidenceQuality: "HIGH",
  minimumDiagnosticPlays: 100,
  current: {
    plays: 10_000,
    watched25: 7_600,
    watched50: 5_900,
    watched75: 3_100,
    watched95: 2_550,
    watched100: 2_400,
    thruplays: 4_100,
    watched30Seconds: 1_800,
    averageTimeWatchedSeconds: 13.8,
    rates: { to25: 0.76, to50: 0.59, to75: 0.31, to95: 0.255, completion: 0.24 },
    transitions: {
      startTo25: 0.76,
      p25To50: 0.7763157895,
      p50To75: 0.5254237288,
      p75To95: 0.8225806452,
      p95To100: 0.9411764706,
    },
    largestDropStage: "P50_TO_75",
    largestDropRate: 0.4745762712,
  },
  comparison: {
    plays: 8_000,
    watched25: 5_600,
    watched50: 4_000,
    watched75: 2_000,
    watched95: 1_500,
    watched100: 1_400,
    thruplays: 3_000,
    watched30Seconds: 1_200,
    averageTimeWatchedSeconds: 11.2,
    rates: { to25: 0.7, to50: 0.5, to75: 0.25, to95: 0.1875, completion: 0.175 },
    transitions: {
      startTo25: 0.7,
      p25To50: 0.7142857143,
      p50To75: 0.5,
      p75To95: 0.75,
      p95To100: 0.9333333333,
    },
    largestDropStage: "P50_TO_75",
    largestDropRate: 0.5,
  },
  change: {
    to25RatePoints: 0.06,
    to50RatePoints: 0.09,
    to75RatePoints: 0.06,
    completionRatePoints: 0.065,
    averageTimeWatchedSeconds: 2.6,
  },
  limitations: [],
  interpretation: "Observed Meta video retention across selected ads using this creative. Stage drop-off is descriptive evidence, not causal creative-section analysis.",
};

const creativeEntity = {
  id: "creative_internal_1",
  metaCreativeId: "creative_meta_1",
  name: "UGC demo",
  title: "See the product in action",
  body: "A real customer walks through the product.",
  callToActionType: "SHOP_NOW",
  imageUrl: null,
  thumbnailUrl: null,
  videoId: "video_1",
  linkUrl: "https://example.com/products/widget",
  instagramPermalinkUrl: null,
  urlTags: null,
};

const window = {
  days: 30,
  current: { from: "2026-08-14", to: "2026-09-12" },
  comparison: { from: "2026-07-15", to: "2026-08-13" },
};

test("creative list surfaces observed retention, including video inferred from provider evidence", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations/meta/status": { json: metaStatus },
    "GET /v1/stores/store_test_1/analytics/creatives": {
      json: {
        window,
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
        items: [{
          entity: { ...creativeEntity, videoId: null },
          currency: "USD",
          current: currentMetrics,
          comparison: comparisonMetrics,
          change: changes,
          videoRetention: retention,
        }],
      },
    },
  });

  await page.goto("/app/ads/creatives");

  await expect(page.getByRole("heading", { name: "Creatives", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByText("Video retention")).toBeVisible();
  await expect(page.getByText("76.0%")).toBeVisible();
  await expect(page.getByText("24.0%")).toBeVisible();
  await expect(page.getByText("50–75%")).toBeVisible();
  await expect(page.getByText(/observed Meta checkpoints, not semantic hook\/body analysis/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Inspect retention ↗" })).toHaveAttribute(
    "href",
    "/app/ads/creatives/creative_internal_1",
  );
});

test("creative detail keeps the 95% checkpoint in stage diagnosis", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/creatives/creative_internal_1": {
      json: {
        window,
        entity: creativeEntity,
        currency: "USD",
        current: currentMetrics,
        comparison: comparisonMetrics,
        change: changes,
        daily: [],
        attributionSettings: ["7d_click_1d_view"],
        videoRetention: retention,
      },
    },
  });

  await page.goto("/app/ads/creatives/creative_internal_1");

  await expect(page.getByRole("heading", { name: "See the product in action", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Video retention", exact: true })).toBeVisible();
  await expect(page.getByText("How far viewers progressed")).toBeVisible();
  await expect(page.getByText("Where the audience thinned out")).toBeVisible();
  await expect(page.getByText("75% → 95%", { exact: true })).toBeVisible();
  await expect(page.getByText("95% → 100%", { exact: true })).toBeVisible();
  await expect(page.getByText(/Largest observed loss: 50% → 75%/)).toBeVisible();
  const completedRow = page.getByRole("row").filter({ has: page.getByText("Completed 100%", { exact: true }) });
  await expect(completedRow.getByText("+6.5 pp vs previous")).toBeVisible();
  await expect(page.getByText(/do not identify the semantic hook, body, proof or CTA/i)).toBeVisible();
  await expect(page.getByText(/75% → 100%/i)).toHaveCount(0);
});

test("non-video creative never receives video-retention interpretation copy", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/creatives/creative_internal_1": {
      json: {
        window,
        entity: { ...creativeEntity, videoId: null },
        currency: "USD",
        current: currentMetrics,
        comparison: comparisonMetrics,
        change: changes,
        daily: [],
        attributionSettings: [],
        videoRetention: {
          source: "META_VIDEO_INSIGHTS",
          status: "NOT_VIDEO",
          evidenceQuality: "LOW",
          minimumDiagnosticPlays: 100,
          current: null,
          comparison: null,
          change: {
            to25RatePoints: null,
            to50RatePoints: null,
            to75RatePoints: null,
            completionRatePoints: null,
            averageTimeWatchedSeconds: null,
          },
          limitations: [{ code: "NOT_VIDEO", message: "Video retention applies only to video creatives." }],
          interpretation: "Not applicable to this creative format.",
        },
      },
    },
  });

  await page.goto("/app/ads/creatives/creative_internal_1");

  await expect(page.getByText("Not applicable to this creative.")).toBeVisible();
  await expect(page.getByText(/limits interpretation to provider delivery evidence/i)).toBeVisible();
  await expect(page.getByText(/Retention checkpoints describe where viewers stopped/i)).toHaveCount(0);
});

test("low-play video keeps raw evidence but refuses to name a drop-off stage", async ({ page }) => {
  const lowSample = {
    ...retention,
    status: "INSUFFICIENT_PLAYS",
    evidenceQuality: "LOW",
    current: {
      ...retention.current,
      plays: 80,
      largestDropStage: null,
      largestDropRate: null,
    },
    comparison: null,
    limitations: [
      { code: "INSUFFICIENT_PLAYS", message: "At least 100 Meta video plays are required for a stage diagnosis." },
      { code: "NO_COMPARISON_VIDEO_DATA", message: "No comparable Meta video retention evidence is available for the previous window." },
    ],
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/creatives/creative_internal_1": {
      json: {
        window,
        entity: creativeEntity,
        currency: "USD",
        current: currentMetrics,
        comparison: comparisonMetrics,
        change: changes,
        daily: [],
        attributionSettings: [],
        videoRetention: lowSample,
      },
    },
  });

  await page.goto("/app/ads/creatives/creative_internal_1");

  await expect(page.getByText("Insufficient Plays", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("No stage diagnosis")).toBeVisible();
  await expect(page.getByText(/waits for at least 100 video plays/i)).toBeVisible();
  await expect(page.getByText(/largest observed loss:/i)).toHaveCount(0);
});

test("nullable provider counts render as unavailable rather than observed zero", async ({ page }) => {
  const partialRetention = {
    ...retention,
    current: {
      ...retention.current,
      watched95: null,
      thruplays: null,
      watched30Seconds: null,
      rates: { ...retention.current.rates, to95: null },
      transitions: { ...retention.current.transitions, p75To95: null, p95To100: null },
    },
  };

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/creatives/creative_internal_1": {
      json: {
        window,
        entity: creativeEntity,
        currency: "USD",
        current: currentMetrics,
        comparison: comparisonMetrics,
        change: changes,
        daily: [],
        attributionSettings: [],
        videoRetention: partialRetention,
      },
    },
  });

  await page.goto("/app/ads/creatives/creative_internal_1");

  const thruPlayFact = page.getByText("ThruPlays", { exact: true }).locator("..");
  const thirtySecondFact = page.getByText("30-second views", { exact: true }).locator("..");
  await expect(thruPlayFact.getByText("—", { exact: true })).toBeVisible();
  await expect(thirtySecondFact.getByText("—", { exact: true })).toBeVisible();
  const ninetyFiveFunnel = page.getByText("95%", { exact: true }).first().locator("..");
  await expect(ninetyFiveFunnel.getByText(/— · —/)).toBeVisible();
});