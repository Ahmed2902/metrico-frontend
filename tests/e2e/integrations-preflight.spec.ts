import { expect, test } from "@playwright/test";
import { installApiMock, testSession } from "./helpers/mock-api";

test("Shopify setup rejects custom or malformed domains before OAuth", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/integrations");
  await page.getByLabel("Shopify store domain").fill("https://example.com");
  await page.getByRole("button", { name: "Connect securely" }).click();

  await expect(page.locator(".field-error")).toContainText("Enter your permanent Shopify .myshopify.com domain.");
});

test("Shopify setup normalizes the short shop name and surfaces OAuth-start failures", async ({ page }) => {
  let submittedBody: unknown = null;
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
    "POST /v1/integrations/shopify/install": async (request) => {
      submittedBody = await request.postDataJSON();
      return {
        status: 503,
        json: { message: "Shopify OAuth service temporarily unavailable", code: "SHOPIFY_OAUTH_UNAVAILABLE" },
      };
    },
  });

  await page.goto("/app/integrations");
  await page.getByLabel("Shopify store domain").fill("stride-test-store");
  await page.getByRole("button", { name: "Connect securely" }).click();

  await expect(page.locator(".field-error")).toContainText("Shopify OAuth service temporarily unavailable");
  expect(submittedBody).toEqual({ shop: "stride-test-store.myshopify.com" });
});

test("Shopify setup accepts a full permanent myshopify domain", async ({ page }) => {
  let submittedBody: unknown = null;
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
    "POST /v1/integrations/shopify/install": async (request) => {
      submittedBody = await request.postDataJSON();
      return {
        status: 503,
        json: { message: "Stop before external redirect", code: "TEST_REDIRECT_BOUNDARY" },
      };
    },
  });

  await page.goto("/app/integrations");
  await page.getByLabel("Shopify store domain").fill("stride-test-store.myshopify.com");
  await page.getByRole("button", { name: "Connect securely" }).click();

  await expect(page.locator(".field-error")).toContainText("Stop before external redirect");
  expect(submittedBody).toEqual({ shop: "stride-test-store.myshopify.com" });
});
