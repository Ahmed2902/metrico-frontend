import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const historicalWindow = {
  fromDate: "2026-08-30",
  toDate: "2026-09-28",
  metaFrom: "2026-08-30",
  metaTo: "2026-09-28",
  instantFrom: "2026-08-30T04:00:00.000Z",
  instantTo: "2026-09-29T04:00:00.000Z",
};

const quality = {
  state: "READY",
  limitations: [],
  lastRolledUpAt: "2026-09-28T10:00:00.000Z",
};

const methodology = {
  source: "STRIDE_PIXEL",
  lookbackDays: 30,
  firstTouch: "First observed touch",
  lastTouch: "Last observed touch",
  assistedTouch: "Observed assist",
  purchaseTruth: "Shopify-linked purchase truth",
  pathSemantics: "Observed journey sequence",
  interpretation: "Descriptive first-party journey evidence",
};

const zeroMetrics = {
  touchedSessions: 0,
  linkedPurchaseSessions: 0,
  firstTouchPurchaseSessions: 0,
  lastTouchPurchaseSessions: 0,
  assistedPurchaseSessions: 0,
  singleTouchPurchaseSessions: 0,
  crossSessionPurchaseSessions: 0,
  touchToPurchaseRate: null,
  averageJourneyToPurchaseMs: null,
  exactMetaResolutionSessions: 0,
};

function attributionList(dimension: "SOURCE" | "META_AD", items: unknown[] = []) {
  return {
    window: { current: historicalWindow, comparison: historicalWindow, days: 30 },
    dimension,
    items,
    pagination: { page: 1, limit: 50, total: items.length },
    dataQuality: quality,
    methodology,
  };
}

test("attribution exposes provider-neutral sources and Pro mapping without Meta-only tabs", async ({ page }, testInfo) => {
  let exactMetaReads = 0;
  let mappingReads = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores": {
      json: {
        stores: [{
          ...testStore,
          pixelInstallation: {
            status: "ACTIVE",
            lastEventAt: "2026-09-28T10:30:00.000Z",
            lastError: null,
          },
        }],
      },
    },
    "GET /v1/stores/store_test_1/pixel/attribution/sources": {
      json: attributionList("SOURCE", [{
        dimensionKey: "source:META",
        source: "META",
        current: { ...zeroMetrics, touchedSessions: 7 },
        comparison: zeroMetrics,
        change: {},
      }, {
        dimensionKey: "source:GOOGLE_ADS",
        source: "GOOGLE_ADS",
        current: { ...zeroMetrics, touchedSessions: 3 },
        comparison: zeroMetrics,
        change: {},
      }]),
    },
    "GET /v1/stores/store_test_1/pixel/attribution/meta-ads": () => {
      exactMetaReads += 1;
      return {
        json: attributionList("META_AD", [{
          dimensionKey: "meta-ad:ad_external_1",
          source: "META",
          ad: {
            id: "ad_1",
            metaAdId: "ad_external_1",
            name: "Retargeting · Hoodie",
            targetScope: "PRODUCT",
            targetScopeConfidence: 0.97,
            effectiveStatus: "ACTIVE",
          },
          metaCampaignExternalId: "campaign_1",
          metaAdSetExternalId: "adset_1",
          metaAdExternalId: "ad_external_1",
          current: { ...zeroMetrics, touchedSessions: 24, linkedPurchaseSessions: 5, touchToPurchaseRate: 5 / 24 },
          comparison: zeroMetrics,
          change: {},
        }]),
      };
    },
    "GET /v1/stores/store_test_1/pixel/attribution/mapping-evidence": () => {
      mappingReads += 1;
      return {
        json: {
          window: historicalWindow,
          targetType: "PRODUCT",
          items: [{
            ad: {
              id: "ad_1",
              metaAdId: "ad_external_1",
              name: "Retargeting · Hoodie",
              targetScope: "PRODUCT",
              targetScopeConfidence: 0.97,
              effectiveStatus: "ACTIVE",
            },
            targetType: "PRODUCT",
            product: {
              id: "product_1",
              shopifyProductId: "gid://shopify/Product/1",
              title: "Classic Hoodie",
              handle: "classic-hoodie",
              deletedAt: null,
            },
            collection: null,
            productExternalId: "gid://shopify/Product/1",
            variantExternalId: null,
            collectionExternalId: null,
            evidence: {
              interactedSessions: 18,
              viewedSessions: 16,
              addToCartSessions: 7,
              linkedPurchaseSessions: 4,
              firstTouchPurchaseSessions: 2,
              lastTouchPurchaseSessions: 3,
              assistedPurchaseSessions: 1,
              viewRate: 16 / 18,
              linkedPurchaseRate: 4 / 18,
            },
            suggestion: {
              status: "REVIEW_SUGGESTION",
              suggestedConfidence: 0.72,
              suggestedScope: "PRODUCT",
              automaticallyActivatesMapping: false,
              exactMappingThreshold: 0.9,
              limitation: "Observed association requires merchant review.",
            },
            existingMapping: null,
          }],
          pagination: { page: 1, limit: 50, total: 1 },
          thresholds: {
            minimumInteractedSessions: 10,
            minimumViewRate: 0.5,
            maximumPixelOnlySuggestedConfidence: 0.8,
          },
          dataQuality: quality,
          methodology,
        },
      };
    },
  });

  await page.goto("/app/attribution");

  const exactMeta = page.getByRole("button", { name: "Exact Meta ads" });
  const mapping = page.getByRole("button", { name: "Mapping evidence" });
  await expect(exactMeta).toHaveCount(0);
  await expect(page.locator(".attribution-provider-google")).toHaveCount(0);
  // Historical paid Google touches must not reintroduce the retired provider UI.
  await expect(page.getByRole("cell", { name: "Google Ads" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "Meta" }).first()).toBeVisible();
  await expect(page.getByText("Meta", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok", { exact: true }).first()).toBeVisible();
  await expect(mapping).toBeVisible();
  await expect(mapping).toBeEnabled();
  expect(exactMetaReads).toBe(0);
  await page.screenshot({ path: testInfo.outputPath("attribution-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("attribution-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  await mapping.click();
  await expect(page.getByText("Classic Hoodie")).toBeVisible();
  await expect(page.getByText("REVIEW SUGGESTION")).toBeVisible();
  await expect(page.getByRole("link", { name: "Review mapping ↗" })).toHaveAttribute("href", "/app/mappings");
  await expect(page.getByRole("columnheader", { name: /confidence/i })).toHaveCount(0);
  await expect(page.getByText(/confidence cap/i)).toHaveCount(0);
  await expect(page.getByText("72%", { exact: true })).toHaveCount(0);
  expect(mappingReads).toBeGreaterThan(0);
});
