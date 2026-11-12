import { expect, test } from "@playwright/test";
import { installApiMock, installSignedInApiMock, testAccessToken, testBillingState, testStore, testUser } from "./helpers/mock-api";

const shopifyBilling = { ...testBillingState, provider: "SHOPIFY", status: "EXPIRED", accessActive: false,
  trial: { ...testBillingState.trial, active: false }, verification: { source: "SHOPIFY_PARTNER_API", lastVerifiedAt: null, stale: false } };

test("a fresh install on Home offers plan selection instead of a dashboard failure", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/analytics/dashboard": {
      status: 402, json: { code: "SUBSCRIPTION_REQUIRED", message: "Choose a plan to continue using paid features." },
    },
    "GET /v1/stores/store_test_1/billing": { json: shopifyBilling },
  });
  await page.goto("/app");
  await expect(page.getByText("Choose a plan to get started.", { exact: true })).toBeVisible();
  await expect(page.getByText("Home could not be loaded.", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Choose a plan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Choose plan in Shopify" })).toBeVisible();
});

test("a declined or missing subscription can choose a plan and recover after Shopify approval", async ({ page }) => {
  let approved = false;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": () => ({ json: approved ? {
      ...shopifyBilling, status: "ACTIVE", accessActive: true,
      trial: { ...testBillingState.trial, active: true },
    } : shopifyBilling }),
    "GET /v1/stores/store_test_1/billing/portal": { json: { mode: "SHOPIFY_APP_PRICING", url: "https://admin.shopify.com/store/test/charges/stride/pricing_plans", message: "Managed by Shopify" } },
  });
  await page.addInitScript(() => { window.open = (url, target) => {
    (window as unknown as { planNavigation: { url: string; target: string } }).planNavigation = { url: String(url), target: String(target) };
    return null;
  }; });
  await page.goto("/app/billing");
  await expect(page.getByRole("heading", { name: "Plan & billing", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choose a plan to get started" })).toBeVisible();
  await expect(page.getByText("$49.99 USD", { exact: true })).toBeVisible();
  await expect(page.getByText("$84.99 USD", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Choose plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { planNavigation?: unknown }).planNavigation)).toEqual({ url: "https://admin.shopify.com/store/test/charges/stride/pricing_plans", target: "_top" });
  approved = true;
  await page.getByRole("button", { name: "Refresh subscription" }).click();
  await expect(page.getByRole("heading", { name: "Your trial is active" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Billing and privacy support" }).getByRole("link", { name: "Privacy policy" })).toHaveAttribute("target", "_blank");
});

test("external payment links are rejected", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": { json: shopifyBilling },
    "GET /v1/stores/store_test_1/billing/portal": { json: { mode: "SHOPIFY_APP_PRICING", url: "https://payments.attacker.invalid/charge", message: "bad" } },
  });
  await page.goto("/app/billing");
  await page.getByRole("button", { name: "Choose plan in Shopify" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "invalid plan-management URL" })).toContainText("invalid plan-management URL");
});

test("embedded documents constrain framing to Shopify and ignore malformed shop parameters", async ({ request }) => {
  const response = await request.get("/app/billing?shop=stride-test.myshopify.com");
  expect(response.headers()["content-security-policy"]).toBe("frame-ancestors https://admin.shopify.com https://stride-test.myshopify.com;");
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  const invalid = await request.get("/app/billing?shop=attacker.invalid%3B%20frame-ancestors%20*");
  expect(invalid.headers()["content-security-policy"]).toBe("frame-ancestors https://admin.shopify.com;");
});

test("Shopify-authenticated billing works with unavailable browser storage", async ({ page }) => {
  await installSignedInApiMock(page, { "GET /v1/stores/store_test_1/billing": { json: shopifyBilling } });
  await page.addInitScript(() => {
    for (const key of ["localStorage", "sessionStorage"]) Object.defineProperty(window, key, { get() { throw new DOMException("Storage is blocked", "SecurityError"); } });
  });
  await page.goto("/app/billing");
  await expect(page.getByRole("heading", { name: "Choose a plan to get started" })).toBeVisible();
});


test("members can inspect billing without subscription management controls", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    "GET /v1/stores/store_test_1/billing": { json: shopifyBilling },
  });
  await page.goto("/app/billing");
  await expect(page.getByText("Ask your store owner to manage the subscription in Shopify.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose plan in Shopify" })).toHaveCount(0);
});


test("every embedded HTML document loads the latest App Bridge before framework scripts", async ({ request }) => {
  for (const path of ["/app/billing", "/app/products/document-order", "/app/developer/mcp"]) {
    const response = await request.get(path, { headers: { Accept: "text/html" } });
    expect(response.status()).toBe(200);
    const html = await response.text();
    const firstScript = html.match(/<script\b[^>]*>/i)?.[0];
    expect(firstScript).toBe('<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js">');
    expect(html.indexOf('name="shopify-api-key"')).toBeLessThan(html.indexOf(firstScript!));
    expect(html.match(/<script\b[^>]*src="https:\/\/cdn.shopify.com\/shopifycloud\/app-bridge.js"/g)).toHaveLength(1);
  }
  const direct = await request.get("/internal/shopify-document?path=/app/billing");
  expect(direct.status()).toBe(200);
  expect(direct.headers()["content-security-policy"]).toBe("frame-ancestors https://admin.shopify.com;");
  const flight = await request.get("/app/billing", { headers: { RSC: "1" } });
  expect(flight.headers()["content-type"]).toContain("text/x-component");
  expect(await flight.text()).not.toContain('<script src="https://cdn.shopify.com/shopifycloud/app-bridge.js">');
  const rejected = await request.get("/internal/shopify-document?path=https://attacker.invalid/app", { headers: { Accept: "text/html" } });
  expect(rejected.status()).toBe(503);
});


test("the first CDN script initializes authentication and survives client navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await installApiMock(page, {
    "POST /v1/integrations/shopify/session/bootstrap": { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: "123", role: "OWNER" } } },
    "GET /v1/stores": { json: { stores: [testStore] } },
  });
  let loads = 0;
  await page.route("https://cdn.shopify.com/shopifycloud/app-bridge.js", route => {
    loads++;
    return route.fulfill({ contentType: "application/javascript", body: `window.bridgeWasFirst = document.scripts[0] === document.currentScript; window.shopify = { idToken: async () => ${JSON.stringify(testAccessToken)} };` });
  });
  await page.goto("/app/billing");
  await expect(page.getByRole("heading", { name: "Plan & billing", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { bridgeWasFirst: boolean }).bridgeWasFirst)).toBe(true);
  await page.getByRole("navigation", { name: "Application navigation" }).getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  expect(loads).toBe(1);
  expect(errors).toEqual([]);
});

test("a Shopify verification 503 still lets the owner open hosted plan management", async ({ page }) => {
  const portal = "https://admin.shopify.com/store/test/charges/stride/pricing_plans";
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
  await page.goto("/app/billing");
  await expect(page.getByText("Your subscription could not be confirmed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry billing" })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { planNavigation?: unknown }).planNavigation))
    .toEqual({ url: portal, target: "_top" });

  await page.goto("/app/settings");
  await expect(page.getByText("Your plan could not be loaded.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { planNavigation?: unknown }).planNavigation))
    .toEqual({ url: portal, target: "_top" });
});

test("a failed billing refresh does not present stale trial state as confirmed", async ({ page }) => {
  let failVerification = false;
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": () => failVerification
      ? { status: 503, json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification temporarily unavailable" } }
      : { json: { ...shopifyBilling, status: "ACTIVE", accessActive: true, trial: { ...testBillingState.trial, active: true } } },
    "GET /v1/stores/store_test_1/billing/portal": {
      json: { mode: "SHOPIFY_APP_PRICING", url: "https://admin.shopify.com/store/test/charges/stride/pricing_plans", message: "Managed by Shopify" },
    },
  });
  await page.goto("/app/billing");
  await expect(page.getByRole("heading", { name: "Your trial is active" })).toBeVisible();
  failVerification = true;
  await page.getByRole("button", { name: "Refresh subscription" }).click();
  await expect(page.getByText("Your subscription could not be confirmed.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your trial is active" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeVisible();
});

test("member cannot manage Shopify pricing when verification fails", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } },
    "GET /v1/stores/store_test_1/billing": {
      status: 503, json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification temporarily unavailable" },
    },
  });
  await page.goto("/app/billing");
  await expect(page.getByText("Your subscription could not be confirmed.")).toBeVisible();
  await expect(page.getByText("Ask your store owner to manage the subscription in Shopify.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toHaveCount(0);
});

test("billing portal failure reports a visible error even if subscription verification has no data", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/billing": {
      status: 503,
      json: { code: "SHOPIFY_BILLING_UNAVAILABLE", message: "Shopify verification temporarily unavailable" },
    },
    "GET /v1/stores/store_test_1/billing/portal": {
      status: 503,
      json: { code: "SHOPIFY_APP_PRICING_NOT_CONFIGURED", message: "Plan management temporarily unavailable" },
    },
  });
  await page.goto("/app/billing");
  await expect(page.getByText("Your subscription could not be confirmed.")).toBeVisible();
  await page.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Plan management temporarily unavailable" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry billing" })).toBeVisible();
});
