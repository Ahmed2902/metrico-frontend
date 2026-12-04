import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const active = { status: "ACTIVE", lastSyncedAt: "2026-12-04T10:00:00.000Z" };

async function open(page: import("@playwright/test").Page, connections: Record<string, unknown>) {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, ...connections }] } },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { status: 500, json: { message: "not needed", code: "E2E" } },
  });
  await page.goto("/app/ads/campaigns");
}

const options = (page: import("@playwright/test").Page) => page.getByLabel("Marketing channel").locator("option");

test("the marketing channel selector lists every connected channel, with All channels once there are several", async ({ page }) => {
  await open(page, { metaConnection: active, tiktokConnection: active, googleAdsConnection: active });
  await expect(options(page)).toHaveText(["All channels", "Meta", "TikTok", "Google Ads"]);
});

test("a channel that is not connected is not offered", async ({ page }) => {
  await open(page, {
    metaConnection: active,
    tiktokConnection: { status: "DISCONNECTED", lastSyncedAt: null },
    googleAdsConnection: null,
  });
  await expect(options(page)).toHaveText(["Meta"]);
});

test("Google Ads appears as soon as it is connected, without Meta", async ({ page }) => {
  await open(page, {
    metaConnection: null,
    tiktokConnection: active,
    googleAdsConnection: active,
  });
  await expect(options(page)).toHaveText(["All channels", "TikTok", "Google Ads"]);
});
