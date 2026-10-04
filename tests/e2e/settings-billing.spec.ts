import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testBillingState } from "./helpers/mock-api";

test("Settings exposes subscription state and delegates plan setup to the billing portal", async ({ page }) => {
  let portalCalls = 0;
  let billingCalls = 0;

  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: {
        integrations: {
          shopify: { status: "ACTIVE", lastSyncedAt: "2026-09-17T22:00:00.000Z" },
          meta: { status: "ACTIVE", lastSyncedAt: "2026-09-17T22:00:00.000Z", adAccounts: [] },
          tiktok: { status: "DISCONNECTED", lastSyncedAt: null, advertisers: [] },
        },
      },
    },
    "GET /v1/stores/store_test_1/billing": () => {
      billingCalls += 1;
      return { json: testBillingState };
    },
    "GET /v1/stores/store_test_1/billing/portal": () => {
      portalCalls += 1;
      return {
        json: {
          mode: "INTERNAL_TRIAL",
          url: null,
          message: "Shopify App Pricing is not enabled yet. This store is using the pre-launch internal trial.",
        },
      };
    },
  });

  await page.goto("/app/settings");

  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Metrico subscription" })).toBeVisible();
  await expect(page.getByText("Pro", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Pre-launch internal trial", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open plan setup" })).toBeVisible();
  expect(billingCalls).toBe(1);

  await page.getByRole("button", { name: "Open plan setup" }).click();

  await expect(page.getByRole("status")).toContainText("Shopify App Pricing is not enabled yet");
  expect(portalCalls).toBe(1);

  await page.getByRole("button", { name: "Refresh billing" }).click();
  await expect.poll(() => billingCalls).toBe(2);
});

test("Settings shows the Shopify-managed action for a verified Shopify subscription", async ({ page }) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/integrations": {
      json: {
        integrations: {
          shopify: { status: "ACTIVE", lastSyncedAt: "2026-09-17T22:00:00.000Z" },
          meta: { status: "ACTIVE", lastSyncedAt: "2026-09-17T22:00:00.000Z", adAccounts: [] },
          tiktok: { status: "DISCONNECTED", lastSyncedAt: null, advertisers: [] },
        },
      },
    },
    "GET /v1/stores/store_test_1/billing": {
      json: {
        ...testBillingState,
        status: "ACTIVE",
        provider: "SHOPIFY",
        selectedPlan: "PRO",
        effectivePlan: "PRO",
        trial: { ...testBillingState.trial, active: false },
        currentPeriodEndsAt: "2026-10-18T00:00:00.000Z",
        shopifyPlanHandle: "stride-pro",
        verification: {
          source: "SHOPIFY_PARTNER_API",
          lastVerifiedAt: "2026-09-18T00:00:00.000Z",
          stale: false,
        },
      },
    },
  });

  await page.goto("/app/settings");

  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Metrico subscription" })).toBeVisible();
  await expect(page.getByText("Shopify App Pricing", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Manage plan in Shopify" })).toBeVisible();
  await expect(page.getByText(/Shopify · verified/)).toBeVisible();
});
