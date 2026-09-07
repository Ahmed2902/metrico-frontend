import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const storePrefix = "/v1/stores/store_test_1/";

const advertisingOverview = {
  window: {
    days: 30,
    current: { from: "2026-08-08", to: "2026-09-06" },
    comparison: { from: "2026-07-09", to: "2026-08-07" },
  },
  connection: { connected: true, status: "ACTIVE", configured: true },
  selectedAdAccounts: 1,
  entityCounts: { campaigns: 4, ads: 18 },
  lastInsightsSyncedAt: "2026-09-06T22:00:00.000Z",
  attributionSettings: ["7d_click_1d_view"],
  currencies: [],
};

test("Advertising load and Refresh each spend exactly one business API request", async ({ page }) => {
  let advertisingCalls = 0;
  let authRefreshCalls = 0;
  const businessRequests: string[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith(storePrefix)) return;
    // AppShell owns Shopify status independently from the page's business data budget.
    if (url.pathname === `${storePrefix}status`) return;
    businessRequests.push(`${request.method()} ${url.pathname}`);
  });

  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => {
      authRefreshCalls += 1;
      return { json: testSession };
    },
    "GET /v1/stores/store_test_1/status": { json: {} },
    "GET /v1/stores/store_test_1/analytics/advertising": () => {
      advertisingCalls += 1;
      return { json: advertisingOverview };
    },
  });

  await page.goto("/app/ads");
  await expect(page.getByRole("heading", { name: "Advertising" })).toBeVisible();
  await expect(page.getByText("No Meta Insights in this window.")).toBeVisible();

  expect(authRefreshCalls).toBe(1);
  expect(advertisingCalls).toBe(1);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/advertising",
  ]);

  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(() => advertisingCalls).toBe(2);

  // A data refresh must never rotate the auth refresh session while the signed
  // access JWT is still fresh.
  expect(authRefreshCalls).toBe(1);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/analytics/advertising",
    "GET /v1/stores/store_test_1/analytics/advertising",
  ]);
});
