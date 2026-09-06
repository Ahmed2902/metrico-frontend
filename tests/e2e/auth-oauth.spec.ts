import { expect, test } from "@playwright/test";
import { installApiMock, testSession } from "./helpers/mock-api";

test("login never honors an external next redirect", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/login": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/login?next=https%3A%2F%2Fevil.example%2Fsteal");
  await page.getByLabel("Email address").fill("owner@example.com");
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page).not.toHaveURL(/evil\.example/);
});

test("Google callback enters Operations when the backend session cookie is valid", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [] } },
  });

  await page.goto("/auth/callback");

  await expect(page).toHaveURL(/\/app\/overview$/);
  await expect(page.getByText("Connect your Shopify store to populate this workspace.")).toBeVisible();
});

test("Google callback failure stays in the auth surface with a safe retry path", async ({ page }) => {
  await installApiMock(page);

  await page.goto("/auth/callback?error=GOOGLE_OAUTH_DENIED");

  await expect(page.getByRole("heading", { name: "Google sign-in needs attention." })).toBeVisible();
  await expect(page.locator(".auth-error")).toContainText("GOOGLE_OAUTH_DENIED");
  await expect(page.getByRole("link", { name: "Return to sign in" })).toHaveAttribute("href", "/login");
});

test("Google callback never claims success if OAuth returned but the session cannot be restored", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": {
      status: 401,
      json: { message: "Invalid refresh session", code: "INVALID_SESSION" },
    },
  });

  await page.goto("/auth/callback");

  await expect(page.getByRole("heading", { name: "Google sign-in needs attention." })).toBeVisible();
  await expect(page.locator(".auth-error")).toContainText(/could not restore the session/i);
});
