import { expect, test, type Request } from "@playwright/test";
import { setupApproved, scope, session } from "./helpers/approved-fixture";
import { openWorkspaceNavigation, testBillingState, testStore } from "./helpers/mock-api";

const metadata = { mode: "DEMO", simulated: true, readOnly: true };
function labeled(request: Request, body: object) {
  return { json: request.headers()["x-metrico-data-mode"] === "demo"
    ? { ...body, dataMode: metadata } : body };
}
const availability = { available: true, hasLiveCampaigns: false, productCount: 4, reason: null };
const location = { id: "location-1", name: "Live warehouse", isActive: true,
  availableInventory: 8, onHandInventory: 9, incomingInventory: 2 };

test("Demo locations unwrap labeled arrays and return to live locations after switching", async ({ page }) => {
  const calls: boolean[] = [];
  await setupApproved(page, {
    [`GET ${scope}/demo`]: { json: availability },
    [`GET ${scope}/integrations/shopify/locations`]: request => {
      const demo = request.headers()["x-metrico-data-mode"] === "demo";
      calls.push(demo);
      return { json: demo ? { items: [{ ...location, id: "demo-location", name: "Demo warehouse" }],
        dataMode: { ...metadata, responseShape: "ARRAY" } } : [location] };
    },
  });
  await page.goto("/app/products/classic/inventory?locationId=live-location");
  await expect(page.getByRole("cell", { name: "Live warehouse", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Demo Data", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Demo warehouse", exact: true })).toBeVisible();
  await expect(page.getByText("Locations could not be loaded.")).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).searchParams.has("locationId")).toBe(false);
  await page.getByRole("button", { name: "Live Data", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Live warehouse", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Demo warehouse", exact: true })).toHaveCount(0);
  expect(calls).toContain(true);
  expect(calls).toContain(false);
});

test("Demo refuses an unlabeled array instead of displaying live locations as simulated", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/demo`]: { json: availability },
    [`GET ${scope}/integrations/shopify/locations`]: { json: [location] },
  });
  await page.goto("/app/products/classic/inventory");
  await expect(page.getByRole("cell", { name: "Live warehouse", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Demo Data", exact: true }).click();
  await expect(page.getByRole("region", { name: "Locations", exact: true }).getByText("Locations could not be loaded.", { exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Live warehouse", exact: true })).toHaveCount(0);
});

test("Demo visits and timelines work without a live pixel and clear session identities on mode changes", async ({ page }) => {
  const seen: string[] = [];
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, pixelInstallation: null }] } },
    [`GET ${scope}/demo`]: { json: availability },
    [`GET ${scope}/pixel/sessions`]: request => {
      seen.push(request.headers()["x-metrico-data-mode"] ?? "live");
      return labeled(request, { items: [session], pagination: { page: 1, limit: 25, total: 1 } });
    },
    [`GET ${scope}/pixel/sessions/session-1`]: request => labeled(request, session),
    [`GET ${scope}/pixel/journeys/visitor-1`]: request => labeled(request, { sessions: [session], sessionCount: 1 }),
    [`GET ${scope}/pixel/analytics/overview`]: request => labeled(request, {
      current: { sessions: 35, productViewSessions: 27, addToCartSessions: 5,
        checkoutStartSessions: 4, linkedPurchaseSessions: 1 },
    }),
  });
  await page.goto("/app/tracking/classic/sessions");
  await expect(page.getByText("Connect storefront tracking to see visits.")).toBeVisible();
  await page.getByRole("button", { name: "Demo Data", exact: true }).click();
  await expect(page.getByRole("link", { name: /Open visit/ })).toBeVisible();
  await page.getByRole("link", { name: /Open visit/ }).click();
  await expect(page.getByRole("heading", { name: "Visit timeline", exact: true })).toBeVisible();
  expect(seen).toContain("demo");
  await page.getByRole("button", { name: "Live Data", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/tracking\/classic\/sessions(?:\?|$)/);
  await expect(page.getByText("Connect storefront tracking to see visits.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Visit timeline", exact: true })).toHaveCount(0);
});

test("Demo is unavailable until a Shopify product and variant are synchronized", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/demo`]: { json: { ...availability, available: false, productCount: 0 } },
  });
  await page.goto("/app/products/classic/inventory");
  await expect(page.getByRole("button", { name: "Demo Data", exact: true })).toBeDisabled();
});

test("AI assistants remains discoverable on Essentials and explains its Pro requirement", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/billing`]: { json: { ...testBillingState, effectivePlan: "ESSENTIALS",
      entitlements: { ...testBillingState.entitlements, readOnlyMcp: false, productAds: false } } },
  });
  await page.goto("/app/integrations");
  await openWorkspaceNavigation(page);
  await page.getByLabel("Connections views").getByRole("link", { name: "AI connections", exact: true }).click();
  await expect(page.getByText("AI assistants are included in Pro.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Connection address")).toHaveCount(0);
});

test("Pro opens MCP setup from its sidebar link", async ({ page }) => {
  await setupApproved(page);
  await page.goto("/app/integrations");
  await openWorkspaceNavigation(page);
  await page.getByLabel("Connections views").getByRole("link", { name: "AI connections", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Connect your AI assistant", exact: true })).toBeVisible();
  await expect(page.getByLabel("Connection address")).toHaveValue(/\/mcp$/);
});

