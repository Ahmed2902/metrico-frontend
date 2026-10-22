import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore, testSession } from "./helpers/mock-api";
import { dashboard, unifiedHome, decisions } from "./helpers/home-fixture";

function testOverview() {
  // Keep the fixture inside this release's enabled Meta/TikTok provider scope.
  return JSON.parse(JSON.stringify(unifiedHome(true)).replaceAll('"GOOGLE_ADS"', '"TIKTOK"')) as ReturnType<typeof unifiedHome>;
}
function responseFor(request: import("@playwright/test").Request, body: object) {
  return { json: request.headers()["x-metrico-data-mode"] === "demo" ? { ...body, dataMode: { mode: "DEMO", simulated: true, readOnly: true } } : body };
}

test("Demo toggle scopes reads, persists across analytics routes, and restores live data", async ({ page }) => {
  const calls: Array<{ path: string; demo: boolean }> = [];
  const overview = (request: import("@playwright/test").Request) => {
    const demo = request.headers()["x-metrico-data-mode"] === "demo";
    calls.push({ path: new URL(request.url()).pathname, demo });
    const body = testOverview();
    return responseFor(request, { ...body, blendedEconomics: { ...body.blendedEconomics, current: { ...body.blendedEconomics.current, compatiblePaidSpend: demo ? 9876 : 300 } } });
  };
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": { json: { ...testSession, storeId: testStore.id } },
    [`GET /v1/stores/${testStore.id}/demo`]: { json: { available: true, hasLiveCampaigns: false, productCount: 4, reason: null } },
    [`GET /v1/stores/${testStore.id}/analytics/dashboard`]: request => responseFor(request, dashboard),
    [`GET /v1/stores/${testStore.id}/analytics/unified/home`]: overview,
    [`GET /v1/stores/${testStore.id}/analytics/advertising/unified`]: overview,
    [`GET /v1/stores/${testStore.id}/analytics/unified/decisions`]: request => responseFor(request, decisions),
    [`GET /v1/stores/${testStore.id}/analytics/advertising/unified/campaigns`]: request => {
      calls.push({ path: new URL(request.url()).pathname, demo: request.headers()["x-metrico-data-mode"] === "demo" });
      return responseFor(request, { items: [], accounts: [], pagination: { total: 0, page: 1, limit: 50, totalPages: 0 }, filters: { provider: "TIKTOK" }, window: testOverview().window, dataQuality: { items: [] }, limitations: [] });
    },
  });
  await page.goto("/app/overview");
  await expect(page.getByRole("button", { name: "Explore demo data", exact: true })).toBeVisible();
  const spend = page.locator(".v3-metric-card").filter({ has: page.getByText("Paid spend", { exact: true }) });
  await expect(spend).toContainText("$300.00");
  await page.getByRole("button", { name: "Demo Data", exact: true }).click();
  await expect(page.getByRole("button", { name: "Demo Data", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(spend).toContainText("$9,876.00");
  await expect(page.getByText("Demo workspace", { exact: true })).toBeVisible();
  await page.goto("/app/ads/campaigns");
  await expect(page.getByRole("button", { name: "Demo Data", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => calls.some(call => call.path.endsWith("/campaigns") && call.demo)).toBe(true);
  await page.goto("/app/integrations");
  await expect(page.getByText("This page uses live account settings.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Live Data", exact: true }).click();
  await page.goto("/app/overview");
  await expect(spend).toContainText("$300.00");
  await expect(page.getByRole("button", { name: "Live Data", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("Demo is unavailable until real Shopify product and variant identities are synchronized", async ({ page }) => {
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": { json: { ...testSession, storeId: testStore.id } },
    [`GET /v1/stores/${testStore.id}/demo`]: { json: { available: false, hasLiveCampaigns: false, productCount: 0, reason: "Sync at least one Shopify product and variant first." } },
    [`GET /v1/stores/${testStore.id}/analytics/dashboard`]: request => responseFor(request, dashboard),
    [`GET /v1/stores/${testStore.id}/analytics/unified/home`]: { json: testOverview() },
    [`GET /v1/stores/${testStore.id}/analytics/unified/decisions`]: request => responseFor(request, decisions),
  });
  await page.goto("/app/overview");
  await expect(page.getByRole("button", { name: "Demo Data", exact: true })).toBeDisabled();
  await expect(page.getByText(/Demo Data: Sync at least one Shopify product/)).toBeVisible();
});

test("Demo refuses an unlabeled live response from an older backend", async ({ page }) => {
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": { json: { ...testSession, storeId: testStore.id } },
    [`GET /v1/stores/${testStore.id}/demo`]: { json: { available: true, hasLiveCampaigns: false, productCount: 4, reason: null } },
    // Deliberately return live bodies even when the client requests demo data.
    [`GET /v1/stores/${testStore.id}/analytics/dashboard`]: { json: dashboard },
    [`GET /v1/stores/${testStore.id}/analytics/unified/home`]: { json: testOverview() },
    [`GET /v1/stores/${testStore.id}/analytics/advertising/unified`]: { json: testOverview() },
    [`GET /v1/stores/${testStore.id}/analytics/unified/decisions`]: { json: decisions },
  });
  await page.goto("/app/overview");
  await page.getByRole("button", { name: "Demo Data", exact: true }).click();
  await expect(page.getByText(/The server did not return labeled demo data/).first()).toBeVisible();
  await expect(page.locator(".v3-metric-card")).toHaveCount(0);
});
