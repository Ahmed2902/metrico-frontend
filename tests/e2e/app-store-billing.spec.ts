import { expect, test } from "@playwright/test";
import {
  installApiMock,
  installSignedInApiMock,
  testAccessToken,
  testBillingState,
  testStore,
  testUser,
  openWorkspaceNavigation,
} from "./helpers/mock-api";

const portal = "https://admin.shopify.com/store/test/charges/stride/pricing_plans";
const inactiveBilling = {
  ...testBillingState,
  provider: "SHOPIFY",
  status: "EXPIRED",
  selectedPlan: "ESSENTIALS",
  effectivePlan: "ESSENTIALS",
  accessActive: false,
  trial: { ...testBillingState.trial, active: false, grantsProEntitlements: false },
  entitlements: {
    ...testBillingState.entitlements,
    productAds: false,
    readOnlyMcp: false,
    maxAdChannels: null,
    visitorJourneys: true,
    advancedAttribution: true,
    crossChannelIntelligence: false,
  },
  verification: {
    source: "SHOPIFY_PARTNER_API",
    lastVerifiedAt: null,
    stale: false,
  },
};

test("a fresh installation reaches the current Settings & billing screen from the legacy billing URL", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": { json: inactiveBilling },
  });
  await page.goto("/app/billing");
  await expect(page).toHaveURL(/\/app\/settings(?:[?#]|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  await expect(page.getByText("Your plan", { exact: true })).toBeVisible();
  // The prices on the plan list are the ones the server sent, so the test reads them from the fixture.
  for (const plan of inactiveBilling.plans) await expect(page.getByTestId("billing-plans").getByText(new RegExp(plan.monthlyUsd.toFixed(2).replace(".", "\\.")))).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeEnabled();
});

test("declined billing can open Shopify pricing and reflect a later approved plan", async ({ page }) => {
  let approved = false;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": () => ({
      json: approved
        ? { ...inactiveBilling, status: "ACTIVE", accessActive: true, trial: {
            ...inactiveBilling.trial, active: true, endsAt: "2026-11-26T11:23:08Z",
          } }
        : inactiveBilling,
    }),
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: portal, message: "Managed by Shopify" },
    },
  });
  await page.addInitScript(() => {
    window.open = (url, target) => {
      (window as unknown as { planNavigation: { url: string; target: string } }).planNavigation = {
        url: String(url), target: String(target),
      };
      return null;
    };
  });
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { planNavigation?: unknown }).planNavigation,
  )).toEqual({ url: portal, target: "_top" });

  approved = true;
  await page.getByRole("button", { name: "Refresh billing status" }).click();
  await expect(page.getByText(/^Trial ends/)).toBeVisible();
});

test("a malicious external payment URL is refused", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": { json: inactiveBilling },
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: "https://payments.attacker.invalid/charge", message: "bad" },
    },
  });
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect(page.locator("p.report-error[role=alert]")).toContainText("invalid plan-management URL");
});

test("embedded documents restrict framing and reject malicious shop parameters", async ({ request }) => {
  const response = await request.get("/app/settings?shop=stride-test.myshopify.com");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-security-policy"])
    .toBe("frame-ancestors https://admin.shopify.com https://stride-test.myshopify.com;");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");

  const invalid = await request.get("/app/settings?shop=attacker.invalid%3B%20frame-ancestors%20*");
  expect(invalid.headers()["content-security-policy"]).toBe("frame-ancestors https://admin.shopify.com;");
});

test("Shopify-authenticated billing works with blocked local and session storage", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": { json: inactiveBilling },
  });
  await page.addInitScript(() => {
    for (const key of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, key, {
        get() { throw new DOMException("Storage is blocked", "SecurityError"); },
      });
    }
  });
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  await expect(page.getByText("Your plan", { exact: true })).toBeVisible();
});

test("an authenticated member can open Shopify-hosted pricing without elevated Metrico permissions", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    "GET /v1/stores/store_test_1/billing": { json: inactiveBilling },
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: portal, message: "Managed by Shopify" },
    },
  });
  await page.addInitScript(() => {
    window.open = (url, target) => {
      (window as unknown as { planNavigation: { url: string; target: string } }).planNavigation = {
        url: String(url), target: String(target),
      };
      return null;
    };
  });
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { planNavigation?: unknown }).planNavigation,
  )).toEqual({ url: portal, target: "_top" });
});

test("embedded Shopify HTML loads App Bridge before framework scripts", async ({ request }) => {
  for (const path of ["/app/settings", "/app/products/document-order", "/app/developer/mcp"]) {
    const response = await request.get(path, { headers: { Accept: "text/html" } });
    expect(response.status()).toBe(200);
    const html = await response.text();
    const firstScript = html.match(/<script\b[^>]*>/i)?.[0];
    expect(firstScript).toBe('<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js">');
    expect(html.indexOf('name="shopify-api-key"')).toBeLessThan(html.indexOf(firstScript!));
    expect(html.match(/<script\b[^>]*src="https:\/\/cdn.shopify.com\/shopifycloud\/app-bridge.js"/g))
      .toHaveLength(1);
  }
  const direct = await request.get("/internal/shopify-document?path=/app/settings");
  expect(direct.status()).toBe(200);
  expect(direct.headers()["content-security-policy"]).toBe("frame-ancestors https://admin.shopify.com;");
  const flight = await request.get("/app/settings", { headers: { RSC: "1" } });
  expect(flight.headers()["content-type"]).toContain("text/x-component");
  expect(await flight.text()).not.toContain('<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js">');
  const rejected = await request.get("/internal/shopify-document?path=https://attacker.invalid/app");
  expect(rejected.status()).toBe(503);
});

test("embedded App Bridge initializes the Shopify session without duplicate CDN injection", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await installApiMock(page, {
    "POST /v1/integrations/shopify/session/bootstrap": {
      json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: {
        id: testUser.id, shopifyUserId: "123", role: "OWNER",
      } },
    },
    "GET /v1/stores": { json: { stores: [testStore] } },
  });
  let loads = 0;
  await page.route("https://cdn.shopify.com/shopifycloud/app-bridge.js", route => {
    loads += 1;
    return route.fulfill({
      contentType: "application/javascript",
      body: `window.bridgeWasFirst = document.scripts[0] === document.currentScript; window.shopify = { idToken: async () => ${JSON.stringify(testAccessToken)} };`,
    });
  });
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { bridgeWasFirst: boolean }).bridgeWasFirst)).toBe(true);
  await openWorkspaceNavigation(page);
  await page.getByRole("navigation", { name: "Application navigation" })
    .getByRole("link", { name: "Home", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/overview$/);
  expect(loads).toBe(1);
  expect(errors).toEqual([]);
});

test("Shopify billing 503 leaves a retry and hosted plan-management path for the owner", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": {
      status: 503,
      json: { code: "SHOPIFY_PLAN_CONFIGURATION_MISMATCH", message: "Shopify plan verification failed" },
    },
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: portal, message: "Managed by Shopify" },
    },
  });
  await page.addInitScript(() => {
    window.open = (url, target) => {
      (window as unknown as { planNavigation: { url: string; target: string } }).planNavigation = {
        url: String(url), target: String(target),
      };
      return null;
    };
  });
  await page.goto("/app/settings");
  await expect(page.getByText("Your plan could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { planNavigation?: unknown }).planNavigation,
  )).toEqual({ url: portal, target: "_top" });
});

test("a failed refresh hides stale trial information", async ({ page }) => {
  let failed = false;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": () => failed
      ? { status: 503, json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification unavailable" } }
      : { json: { ...inactiveBilling, status: "ACTIVE", accessActive: true,
          trial: { ...inactiveBilling.trial, active: true, endsAt: "2026-11-26T11:23:08Z" },
        } },
  });
  await page.goto("/app/settings");
  await expect(page.getByText(/^Trial ends/)).toBeVisible();
  failed = true;
  await page.getByRole("button", { name: "Refresh billing status" }).click();
  await expect(page.getByText("Your plan could not be loaded.")).toBeVisible();
  await expect(page.getByText(/^Trial ends/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeVisible();
});

test("a member retains access to Shopify-hosted pricing when verification is unavailable", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    "GET /v1/stores/store_test_1/billing": {
      status: 503,
      json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification temporarily unavailable" },
    },
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: portal, message: "Managed by Shopify" },
    },
  });
  await page.addInitScript(() => {
    window.open = (url, target) => {
      (window as unknown as { planNavigation: { url: string; target: string } }).planNavigation = {
        url: String(url), target: String(target),
      };
      return null;
    };
  });
  await page.goto("/app/settings");
  await expect(page.getByText("Your plan could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { planNavigation?: unknown }).planNavigation,
  )).toEqual({ url: portal, target: "_top" });
});

test("portal failure visibly explains that recovery also failed", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": {
      status: 503,
      json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification unavailable" },
    },
    "GET /v1/stores/store_test_1/billing/portal": {
      status: 503,
      json: { code: "SHOPIFY_APP_PRICING_NOT_CONFIGURED", message: "Plan management temporarily unavailable" },
    },
  });
  await page.goto("/app/settings");
  await expect(page.getByText("Your plan could not be loaded.")).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect(page.locator("p.report-error[role=alert]")).toContainText("Plan management temporarily unavailable");
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
});
