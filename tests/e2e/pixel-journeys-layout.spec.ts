import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const timestamp = "2026-09-12T10:00:00.000Z";
const session = {
  id: "session_layout", browserSessionId: "browser_session_layout", anonymousVisitorId: "visitor_layout",
  startedAt: timestamp, endedAt: "2026-09-12T10:12:00.000Z", eventCount: 59,
  pageViewCount: 15, productViewCount: 4, addToCartCount: 2, removeFromCartCount: 0,
  searchCount: 0, checkoutStartedAt: timestamp, checkoutCompletedAt: null,
  orderLinkStatus: "NONE", retentionExpiresAt: timestamp, materializedAt: timestamp,
  dataQualityFlags: [], products: [], collections: [], timeline: [], order: null,
  touches: Array.from({ length: 14 }, (_, index) => ({
    id: `touch_${index}`, ordinal: index + 1, source: "REFERRER", eventAt: timestamp,
    referrerUrl: "https://stride-test-store.myshopify.com", metaResolutionStatus: "NONE", metaAd: null,
  })),
};

test("Journeys index opens a retained visitor journey and its session", async ({ page }, testInfo) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, pixelInstallation: { status: "ACTIVE", lastEventAt: timestamp } }] } },
    "GET /v1/stores/store_test_1/pixel/sessions": { json: { items: [session], pagination: { page: 1, limit: 50, total: 1 } } },
    "GET /v1/stores/store_test_1/pixel/sessions/session_layout": { json: session },
    "GET /v1/stores/store_test_1/pixel/journeys/visitor_layout": { json: {
      anonymousVisitorId: "visitor_layout", sessionCount: 1, firstSeenAt: timestamp, lastSeenAt: session.endedAt,
      interpretation: "Observed visitor sequence", sessions: [session],
    } },
  });
  await page.goto("/app/behavior/sessions");
  await expect(page.getByRole("heading", { name: "Sessions", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show visit below", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/behavior\/sessions$/);
  await expect(page.getByRole("heading", { name: "Observed touches" })).toBeVisible();
  await expect(page.getByLabel("Traffic source").locator('option')).not.toContainText(["Meta", "Google"]);
  await page.setViewportSize({ width: 1900, height: 1000 });
  const cards = await page.locator(".pixel-session-detail .v1-kpi").evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().top)));
  expect(new Set(cards).size).toBe(1);
  const firstTouch = page.locator(".v1-evidence-list").first().locator(":scope > div").first();
  const title = await firstTouch.locator("strong").boundingBox();
  const detail = await firstTouch.locator("span").boundingBox();
  expect(detail!.y).toBeGreaterThan(title!.y + title!.height);
  await page.screenshot({ path: testInfo.outputPath("session-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("session-mobile.png"), fullPage: true });
});
