import { expect, test } from "@playwright/test";
import {
  installApiMock,
  installSignedInApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";

test("a temporary store-discovery failure never masquerades as an unconnected merchant", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": {
      status: 503,
      json: { message: "Store service temporarily unavailable", code: "UPSTREAM_UNAVAILABLE" },
    },
  });

  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.locator(".workspace-notice-warn[role='alert']")).toContainText(/could not load your stores/i);
  await expect(page.getByRole("button", { name: "Retry stores" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Shopify" })).toHaveCount(0);
});

test("store discovery can recover in place without forcing a new login", async ({ page }) => {
  let storeCalls = 0;
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": () => {
      storeCalls += 1;
      if (storeCalls === 1) {
        return {
          status: 503,
          json: { message: "Store service temporarily unavailable", code: "UPSTREAM_UNAVAILABLE" },
        };
      }
      return { json: { stores: [testStore] } };
    },
  });

  await page.goto("/app/overview");
  await expect(page.getByRole("button", { name: "Retry stores" })).toBeVisible();
  await page.getByRole("button", { name: "Retry stores" }).click();

  await expect(page.getByRole("button", { name: "Retry stores" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/app\/overview$/);
});

test("a genuinely new signed-in account gets the Shopify setup state", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/overview");

  await expect(page.getByText("Connect your Shopify store to populate this workspace.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Shopify" })).toHaveAttribute("href", "/app/integrations");
});

test("Shopify reauthorization is explicit at shell level", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": {
      json: {
        stores: [
          {
            ...testStore,
            shopifyConnection: { status: "REAUTH_REQUIRED" },
          },
        ],
      },
    },
  });

  await page.goto("/app/overview");

  await expect(page.getByText("Shopify needs to be re-authorized.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open integrations" }).first()).toBeVisible();
});

test("analytics provider failures render a retryable state instead of a blank workspace", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 503,
      json: { message: "Analytics read model unavailable", code: "ANALYTICS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/overview");

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText("Home could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
});

test("Advertising analytics outages never masquerade as a disconnected Meta provider", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/advertising": {
      status: 503,
      json: { message: "Advertising analytics temporarily unavailable", code: "ANALYTICS_UNAVAILABLE" },
    },
  });

  await page.goto("/app/ads");

  await expect(page.getByText("Meta analytics could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connect Meta Ads" })).toHaveCount(0);
});

test("CSRF refresh invalidation is retried once with a fresh token", async ({ page }) => {
  let csrfCalls = 0;
  let refreshCalls = 0;
  await installApiMock(page, {
    "GET /v1/auth/csrf": () => {
      csrfCalls += 1;
      return { json: { csrfToken: `csrf-${csrfCalls}` } };
    },
    "POST /v1/auth/refresh": () => {
      refreshCalls += 1;
      if (refreshCalls === 1) {
        return {
          status: 403,
          json: { message: "CSRF token invalid", code: "CSRF_INVALID" },
        };
      }
      return { json: testSession };
    },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByText("Connect your Shopify store to populate this workspace.")).toBeVisible();
  expect(csrfCalls).toBe(2);
  expect(refreshCalls).toBe(2);
});

test("an invalid refresh session returns the merchant to login", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": {
      status: 401,
      json: { message: "Invalid refresh session", code: "INVALID_SESSION" },
    },
  });

  await page.goto("/app/reports");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Freports/);
});

test("runtime access expiry signs out only when the refresh session is also invalid", async ({ page }) => {
  let refreshCalls = 0;
  await installApiMock(page, {
    "POST /v1/auth/refresh": () => {
      refreshCalls += 1;
      if (refreshCalls === 1) return { json: testSession };
      return {
        status: 401,
        json: { message: "Invalid refresh session", code: "INVALID_SESSION" },
      };
    },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 401,
      json: { message: "Access token expired", code: "ACCESS_TOKEN_EXPIRED" },
    },
  });

  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Foverview/);
  expect(refreshCalls).toBe(2);
});

test("a temporary refresh outage does not falsely sign the merchant out", async ({ page }) => {
  let refreshCalls = 0;
  await installApiMock(page, {
    "POST /v1/auth/refresh": () => {
      refreshCalls += 1;
      if (refreshCalls === 1) return { json: testSession };
      return {
        status: 503,
        json: { message: "Auth service unavailable", code: "AUTH_TEMPORARILY_UNAVAILABLE" },
      };
    },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 401,
      json: { message: "Access token expired", code: "ACCESS_TOKEN_EXPIRED" },
    },
  });

  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByText("Home could not be loaded.")).toBeVisible();
  expect(refreshCalls).toBe(2);
});

test("a protected endpoint that remains 401 after successful refresh does not clear the session", async ({ page }) => {
  let refreshCalls = 0;
  let dashboardCalls = 0;
  await installApiMock(page, {
    "POST /v1/auth/refresh": () => {
      refreshCalls += 1;
      return { json: testSession };
    },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "GET /v1/stores/store_test_1/analytics/dashboard": () => {
      dashboardCalls += 1;
      return {
        status: 401,
        json: { message: "Overview access denied", code: "ENDPOINT_UNAUTHORIZED" },
      };
    },
  });

  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByText("Home could not be loaded.")).toBeVisible();
  expect(refreshCalls).toBe(2);
  expect(dashboardCalls).toBe(2);
});

test("workspace theme persists across navigation and reload", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/overview");
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "light");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "light");
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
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
