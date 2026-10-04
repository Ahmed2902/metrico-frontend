import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const monitorPath = "/v1/stores/store_test_1/analytics/tiktok-monitor";
const tiktokEnabled = process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== "false";

function response(level: "campaigns" | "groups" | "ads") {
  return {
    connection: {
      status: "ACTIVE",
      configured: true,
      selectedAdvertisers: 1,
      lastSyncedAt: "2026-09-07T12:00:00.000Z",
    },
    window: { days: 14, from: "2026-08-25", to: "2026-09-07" },
    counts: { campaigns: 12, groups: 30, ads: 80 },
    summary: {
      rowCount: 20,
      currencies: [
        {
          currency: "USD",
          spend: 250,
          impressions: 10_000,
          clicks: 500,
          conversions: 25,
          conversionValue: 1_000,
          roas: 4,
          ctr: 5,
          cpc: 0.5,
          frequency: 1.5,
          rowCount: 20,
        },
      ],
    },
    hierarchy: {
      level,
      page: 1,
      limit: 50,
      total: level === "campaigns" ? 12 : level === "groups" ? 30 : 80,
      totalPages: level === "ads" ? 2 : 1,
      items: [
        {
          id: `${level}-1`,
          externalId: `${level}-external-1`,
          name: `Test ${level}`,
          status: "ENABLE",
          secondaryStatus: null,
          parentName: null,
          objective: level === "campaigns" ? "CONVERSIONS" : null,
          thumbnailUrl: null,
          targetScope: level === "ads" ? "PRODUCT" : null,
          metric: {
            currency: "USD",
            spend: 50,
            impressions: 2_000,
            clicks: 100,
            conversions: 5,
            conversionValue: 200,
            roas: 4,
            ctr: 5,
            cpc: 0.5,
          },
        },
      ],
    },
  };
}

test("TikTok monitor is not a launch route while the feature is disabled", async ({ page }) => {
  test.skip(tiktokEnabled, "Launch-disabled route test only");
  await installSignedInApiMock(page);

  const navigation = await page.goto("/app/ads/tiktok");
  expect(navigation?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "TikTok Ads monitor" })).toHaveCount(0);
  await expect(page.locator(".app-content").getByRole("heading", { name: "This workspace view isn’t available." })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary navigation", exact: true })).toHaveCount(0);
  const overview = page.getByRole("link", { name: "Return to overview" });
  await overview.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/overview$/);
});

test("TikTok monitor load, refresh and hierarchy switch each use one business request", async ({ page }) => {
  test.skip(!tiktokEnabled, "TikTok provider testing is disabled for launch builds");

  let authRefreshCalls = 0;
  const calls: string[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === monitorPath) calls.push(`${request.method()} ${url.pathname}?${url.searchParams.toString()}`);
  });

  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => {
      authRefreshCalls += 1;
      return { json: testSession };
    },
    [`GET ${monitorPath}`]: (request) => {
      const level = (new URL(request.url()).searchParams.get("level") ?? "campaigns") as "campaigns" | "groups" | "ads";
      return { json: response(level) };
    },
  });

  await page.goto("/app/ads/tiktok");
  await expect(page.getByRole("heading", { name: "TikTok Ads monitor" })).toBeVisible();
  await expect(page.getByText("Test campaigns")).toBeVisible();
  expect(calls).toHaveLength(1);

  await page.getByRole("button", { name: "Refresh view" }).click();
  await expect.poll(() => calls.length).toBe(2);
  expect(calls[1]).toContain("fresh=true");

  await page.getByRole("tab", { name: "Ad groups" }).click();
  await expect(page.getByText("Test groups")).toBeVisible();
  expect(calls).toHaveLength(3);

  expect(authRefreshCalls).toBe(0);
});
