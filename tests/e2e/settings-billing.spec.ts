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
  const plan = page.getByRole("region", { name: "Your plan" });
  await expect(plan.getByRole("heading", { name: "Pro" }).first()).toBeVisible();
  await expect(plan).toContainText("Trial ends");
  const readsBefore = billingCalls;

  await plan.getByRole("button", { name: "Manage plan in Shopify" }).click();
  await expect(plan).toContainText("Shopify App Pricing is not enabled yet");
  expect(portalCalls).toBe(1);

  await plan.getByRole("button", { name: "Refresh billing status" }).click();
  await expect.poll(() => billingCalls).toBeGreaterThan(readsBefore);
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
  const plan = page.getByRole("region", { name: "Your plan" });
  await expect(plan.getByRole("heading", { name: "Pro" }).first()).toBeVisible();
  await expect(plan).toContainText("Active");
  await expect(plan).toContainText("Current period ends");
  await expect(plan.getByRole("button", { name: "Manage plan in Shopify" })).toBeEnabled();
});
