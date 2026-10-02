import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testBillingState, testStore } from "./helpers/mock-api";

const shopifyBilling = { ...testBillingState, provider: "SHOPIFY", status: "EXPIRED", accessActive: false,
  trial: { ...testBillingState.trial, active: false }, verification: { source: "SHOPIFY_PARTNER_API", lastVerifiedAt: null, stale: false } };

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
