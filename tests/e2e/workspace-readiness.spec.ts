import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

test("store-discovery failure preserves Shopify identity and exposes retry", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores": { status: 503, json: { message: "Store service temporarily unavailable" } } });
  await page.goto("/app/overview/classic");
  await expect(page.locator(".workspace-notice-warn[role='alert']")).toContainText("Store service temporarily unavailable");
  await expect(page.getByRole("button", { name: "Retry stores" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Shopify" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/overview$/);
});

test("store discovery recovers in place with the verified shop", async ({ page }) => {
  let calls = 0;
  await installSignedInApiMock(page, { "GET /v1/stores": () => ++calls === 1 ? { status: 503, json: { message: "Unavailable" } } : { json: { stores: [testStore] } } });
  await page.goto("/app/overview/classic");
  await page.getByRole("button", { name: "Retry stores" }).click();
  await expect(page.getByRole("button", { name: "Retry stores" })).toHaveCount(0);
  await expect(page.locator(".app-sidebar")).toContainText(testStore.name);
});

test("missing Shopify store never opens a manual-install tenant picker", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores": { json: { stores: [] } } });
  await page.goto("/app/overview/classic");
  await expect(page.getByRole("button", { name: "Retry stores" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Shopify" })).toHaveCount(0);
});

test("Shopify reauthorization stays explicit at shell level", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, shopifyConnection: { status: "REAUTH_REQUIRED" } }] } } });
  await page.goto("/app/overview/classic");
  await expect(page.getByText("Shopify needs to be re-authorized.")).toBeVisible();
  await expect(page.locator(".workspace-notice").getByRole("link")).toHaveAttribute("href", "/app/integrations");
});

test("Home analytics failures remain retryable", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores/store_test_1/analytics/dashboard": { status: 503, json: { message: "Analytics read model unavailable" } } });
  await page.goto("/app/overview/classic");
  await expect(page.getByText("Home could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
});

test("paid analytics outage never masquerades as a disconnected provider", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores/store_test_1/analytics/advertising/unified": { status: 503, json: { message: "Advertising analytics temporarily unavailable" } } });
  await page.goto("/app/ads?provider=META");
  await expect(page.getByText("Meta advertising could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Meta Ads" })).toHaveCount(0);
});

test("Shopify token retry requires the server retry header and never calls legacy CSRF or refresh", async ({ page }) => {
  let calls = 0; let legacy = 0;
  await installSignedInApiMock(page, {
    "GET /v1/auth/csrf": () => { legacy++; return { status: 500 }; },
    "POST /v1/auth/refresh": () => { legacy++; return { status: 500 }; },
    "GET /v1/stores": () => ++calls === 1 ? { status: 401, headers: { "X-Shopify-Retry-Invalid-Session-Request": "1" }, json: { message: "Expired" } } : { json: { stores: [testStore] } },
  });
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  expect(calls).toBe(2); expect(legacy).toBe(0);
});

test("invalid Shopify bootstrap exposes Shopify entry without legacy login redirect", async ({ page }) => {
  await installSignedInApiMock(page, { "POST /v1/integrations/shopify/session/bootstrap": { status: 401, json: { message: "Invalid Shopify session" } } });
  await page.goto("/app/reports");
  await expect(page.getByRole("heading", { name: "Open Metrico from Shopify." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Shopify" })).toHaveAttribute("href", "/install");
  await expect(page).toHaveURL(/\/app\/reports$/);
});

for (const status of [401, 503]) {
  test(`a protected read failing with ${status} preserves Shopify identity`, async ({ page }) => {
    let calls = 0;
    await installSignedInApiMock(page, { "GET /v1/stores/store_test_1/analytics/dashboard": () => { calls++; return { status, json: { message: "Read unavailable" } }; } });
    await page.goto("/app/overview/classic");
    await expect(page.getByText("Home could not be loaded.")).toBeVisible();
    await expect(page.locator(".app-sidebar")).toContainText(testStore.name);
    await expect(page).toHaveURL(/\/app\/overview$/);
    expect(calls).toBe(1);
  });
}

test("a retry-requested read that remains unauthorized stops after one retry", async ({ page }) => {
  let calls = 0;
  await installSignedInApiMock(page, { "GET /v1/stores/store_test_1/analytics/dashboard": () => { calls++; return { status: 401, headers: { "X-Shopify-Retry-Invalid-Session-Request": "1" }, json: { message: "Denied" } }; } });
  await page.goto("/app/overview/classic");
  await expect(page.getByText("Home could not be loaded.")).toBeVisible();
  expect(calls).toBe(2);
});

test("workspace theme persists across navigation and reload", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/overview/classic");
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "light");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
});

test("legacy workspace aliases redirect to canonical V2 routes", async ({ page }) => {
  await installSignedInApiMock(page);

  await page.goto("/app/recommendations");
  await expect(page).toHaveURL(/\/app\/intelligence$/);

  await page.goto("/app/ads/mappings");
  await expect(page).toHaveURL(/\/app\/mappings$/);
});

test("critical workspace routes degrade to controlled UI states when backend reads fail", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop route-matrix preflight; mobile behavior is covered by focused specs");
  test.slow();
  await installSignedInApiMock(page);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const routes = [
    "/app/overview",
    "/app/products",
    "/app/customers",
    "/app/collections",
    "/app/inventory",
    "/app/orders",
    "/app/locations",
    "/app/ads",
    "/app/ads/campaigns",
    "/app/ads/ad-sets",
    "/app/ads/ads",
    "/app/ads/creatives",
    "/app/mappings",
    "/app/intelligence",
    "/app/intelligence/opportunities",
    "/app/intelligence/risks",
    "/app/intelligence/product-ads",
    "/app/behavior",
    "/app/behavior/sessions",
    "/app/attribution",
    "/app/reports",
    "/app/activity",
    "/app/integrations",
    "/app/settings",
    "/app/settings/data-quality",
    "/app/settings/inventory",
  ];

  for (const route of routes) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(`${route.replaceAll("/", "\\/")}$`));
    await expect(page.getByText("This page could not be found.")).toHaveCount(0);
    await expect(page.getByText("This view hit an unexpected error.")).toHaveCount(0);
    await expect(page.locator("h1").first()).toBeVisible();
  }

  expect(pageErrors).toEqual([]);
});
