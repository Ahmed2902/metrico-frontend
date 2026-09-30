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

test("Connections keeps the Stride Pixel anchor valid, graphite in both themes, and defers paid-provider links before Shopify is connected", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/app/integrations");

  const commerceConnections = page.getByRole("navigation", { name: "Commerce connections" });
  await expect(commerceConnections.getByRole("link", { name: "Stride Pixel" })).toHaveAttribute("href", "#pixel-integration");

  const pixelTarget = page.locator("#pixel-integration");
  await expect(pixelTarget).toBeVisible();
  await expect(pixelTarget).toContainText("Connect Shopify before installing Stride Pixel.");
  await expect(pixelTarget.getByRole("button", { name: "Install Stride Pixel" })).toHaveCount(0);

  for (const theme of ["light", "dark"] as const) {
    if (await page.locator("html").getAttribute("data-stride-theme") !== theme) {
      await page.getByRole("button", { name: `Switch to ${theme} mode` }).click();
    }
    const pixelTheme = await pixelTarget.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        surface: style.getPropertyValue("--ui-surface").trim().toLowerCase(),
        text: style.getPropertyValue("--ui-text").trim().toLowerCase(),
        colorScheme: style.colorScheme,
        backgroundImage: style.backgroundImage,
      };
    });
    expect(pixelTheme.surface).toBe("#111315");
    expect(pixelTheme.text).toBe("#f4f4f4");
    expect(pixelTheme.colorScheme).toContain("dark");
    expect(pixelTheme.backgroundImage).toContain("linear-gradient");
  }

  const paidDirectory = page.locator(".connection-directory-card").filter({ hasText: "Paid-media channels" });
  await expect(paidDirectory.getByRole("link")).toHaveCount(0);
  await expect(paidDirectory.getByText("Connect Shopify first to add paid-media channels.", { exact: true })).toBeVisible();
  await expect(page.locator("#google-ads-integration")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Google Ads", exact: true })).toHaveCount(0);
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
