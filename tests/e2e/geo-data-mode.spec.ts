import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

test("AI Discovery blocks live reads in Demo and loads only after switching to Live", async ({ page }) => {
  let reportReads = 0;
  await page.addInitScript((storeId) => {
    window.sessionStorage.setItem(`metrico:data-mode:${storeId}`, "demo");
  }, testStore.id);
  await installSignedInApiMock(page, {
    [`GET /v1/stores/${testStore.id}/demo`]: {
      json: { available: true, hasLiveCampaigns: false, productCount: 4, reason: null },
    },
    [`GET /v1/stores/${testStore.id}/geo/overview`]: (request) => {
      reportReads += 1;
      expect(request.headers()["x-metrico-data-mode"]).not.toBe("demo");
      return { json: {
        window: { days: 30, from: "2026-10-08T00:00:00Z", to: "2026-11-07T00:00:00Z" },
        store: { domain: "https://example.com", shopifyConnected: true, lastShopifySync: null },
        catalog: { scannedProducts: 4, truncated: false, checkedProductLimit: 200,
          productsWithImprovements: 0, productsWithIncompleteEvidence: 4, products: [], notes: [] },
        referrals: { currency: "USD", total: { observedSessions: 12, linkedOrders: 1, linkedRevenue: 40 },
          bySource: [], truncated: false, sessionLimit: 3000, methodology: "Observed live sessions.", limitations: [] },
      } };
    },
  });
  await page.goto("/app/geo");
  await expect(page.getByText("AI Discovery uses live store data.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "AI Discovery", exact: true })).toHaveCount(0);
  expect(reportReads).toBe(0);
  await page.getByRole("button", { name: "Switch to Live Data", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Observed AI referral traffic", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Live Data", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Demo Data", exact: true })).toBeDisabled();
  expect(reportReads).toBe(1);
});
