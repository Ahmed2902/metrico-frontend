import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { startLive } from "./helpers/live";

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

test("Connections cannot install an arbitrary Shopify tenant from an authenticated workspace", async ({ page }) => {
  let installs = 0;
  await installSignedInApiMock(page, {
    "POST /v1/integrations/shopify/install": () => { installs++; return { status: 500 }; },
  });
  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Connections", exact: true })).toBeVisible();
  await expect(page.getByLabel("Shopify store domain")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect securely" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Shopify connection" })).toContainText(testStore.myshopifyDomain);
  expect(installs).toBe(0);
});

test("Connections keeps the Pixel anchor and paid-provider setup reachable for the verified shop", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/integrations");
  await expect(page.locator("#pixel-integration")).toBeVisible();
  await expect(page.locator("#google-ads-integration")).toBeVisible();
  await expect(page.getByLabel("Shopify store domain")).toHaveCount(0);
});

test("missing verified store blocks provider reads and can retry discovery", async ({ page }) => {
  let attempts = 0;
  let providerReads = 0;
  await installSignedInApiMock(page, {
    "GET /v1/stores": () => ({ json: { stores: ++attempts === 1 ? [] : [testStore] } }),
    "GET /v1/stores/store_test_1/integrations/google-ads/status": () => {
      providerReads++; return { json: { status: "DISCONNECTED" } };
    },
  });
  await page.goto("/app/integrations");
  await expect(page.getByRole("button", { name: "Retry stores" })).toBeVisible();
  expect(providerReads).toBe(0);
  await expect(page.getByLabel("Shopify store domain")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry stores" }).click();
  await expect(page.locator(".app-sidebar")).toContainText(testStore.name);
  await expect.poll(() => providerReads).toBeGreaterThan(0);
});

test("rejected Shopify sessions expose Shopify entry instead of manual domain setup", async ({ page }) => {
  await installSignedInApiMock(page, {
    "POST /v1/integrations/shopify/session/bootstrap": { status: 401, json: { message: "Shopify session expired" } },
  });
  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Open Metrico from Shopify." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Shopify" })).toHaveAttribute("href", "/install");
  await expect(page.getByLabel("Shopify store domain")).toHaveCount(0);
});
