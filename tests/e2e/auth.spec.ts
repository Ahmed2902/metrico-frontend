import { expect, test } from "@playwright/test";
import {
  installApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";

test("unauthenticated workspace routes return to sign in with a safe next path", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/app/overview");

  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Foverview/);
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
});

test("password login rejects unverified accounts with a direct verification recovery path", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/login": {
      status: 403,
      json: { message: "Verify your email before signing in", code: "EMAIL_NOT_VERIFIED" },
    },
  });
  await page.goto("/login");

  await page.getByLabel("Email address").fill("owner@example.com");
  await page.getByLabel("Password").fill("not-yet-verified");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.locator(".auth-error")).toContainText("Verify your email before signing in");
  await expect(page.getByRole("link", { name: "Resend verification email" })).toHaveAttribute(
    "href",
    "/auth/verify-email?email=owner%40example.com",
  );
});

test("successful password login enters the requested workspace route", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/login": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore] } },
  });
  await page.goto("/login?next=%2Fapp%2Finventory");

  await page.getByLabel("Email address").fill("owner@example.com");
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/app\/inventory$/);
  await expect(page.getByRole("heading", { name: "Inventory" })).toBeVisible();
});

test("signup never creates a password session before email verification", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/register": {
      json: {
        user: { id: "new_user", email: "new@example.com", name: "New Merchant" },
        emailVerificationRequired: true,
        verificationEmailSent: true,
      },
    },
  });
  await page.goto("/signup");

  await page.getByLabel("Name").fill("New Merchant");
  await page.getByLabel("Email address").fill("new@example.com");
  await page.getByLabel("Password").fill("long-enough-password");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/auth\/verify-email\?email=new%40example\.com$/);
  await expect(page.getByRole("heading", { name: "Check your inbox." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resend verification email" })).toBeVisible();
});

test("signup surfaces verification delivery failure without pretending the account is ready", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/register": {
      json: {
        user: { id: "new_user", email: "new@example.com", name: "New Merchant" },
        emailVerificationRequired: true,
        verificationEmailSent: false,
      },
    },
  });
  await page.goto("/signup");

  await page.getByLabel("Email address").fill("new@example.com");
  await page.getByLabel("Password").fill("long-enough-password");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/delivery=failed/);
  await expect(page.getByText(/first verification email could not be delivered/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Resend verification email" })).toBeVisible();
});

test("forgot-password keeps account existence private", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/forgot-password": { json: { accepted: true } },
  });
  await page.goto("/forgot-password");

  await page.getByLabel("Email address").fill("unknown-or-real@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByText(/if an eligible account exists/i)).toBeVisible();
  await expect(page.getByText(/link expires in 30 minutes/i)).toBeVisible();
});

test("reset-password blocks a missing token and offers recovery", async ({ page }) => {
  await installApiMock(page);
  await page.goto("/auth/reset-password");

  await expect(page.getByRole("button", { name: "Reset password" })).toBeDisabled();
  await expect(page.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute(
    "href",
    "/forgot-password",
  );
});

test("reset-password surfaces expired or consumed tokens", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/reset-password": {
      status: 400,
      json: {
        message: "Password reset token is invalid or expired",
        code: "PASSWORD_RESET_TOKEN_INVALID",
      },
    },
  });
  await page.goto("/auth/reset-password?token=expired-token");

  await page.getByLabel("New password").fill("new-secure-password");
  await page.getByLabel("Confirm password").fill("new-secure-password");
  await page.getByRole("button", { name: "Reset password" }).click();

  await expect(page.locator(".auth-error")).toContainText("Password reset token is invalid or expired");
});

test("successful password reset forces a fresh sign in", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/reset-password": { json: { reset: true } },
  });
  await page.goto("/auth/reset-password?token=valid-token");

  await page.getByLabel("New password").fill("new-secure-password");
  await page.getByLabel("Confirm password").fill("new-secure-password");
  await page.getByRole("button", { name: "Reset password" }).click();

  await expect(page.getByRole("heading", { name: "Password updated." })).toBeVisible();
  await expect(page.getByText(/existing refresh sessions were revoked/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue to sign in" })).toBeVisible();
});

test("email verification accepts a valid one-time token", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/verify-email": {
      json: { verified: true, user: { id: "verified", email: "owner@example.com", name: "Owner" } },
    },
  });
  await page.goto("/auth/verify-email?token=valid-token");

  await expect(page.getByRole("heading", { name: "Email verified." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue to sign in" })).toBeVisible();
});

test("expired email verification can request a fresh link", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/verify-email": {
      status: 400,
      json: {
        message: "Email verification token is invalid or expired",
        code: "EMAIL_VERIFICATION_TOKEN_INVALID",
      },
    },
    "POST /v1/auth/resend-verification": { json: { accepted: true } },
  });
  await page.goto("/auth/verify-email?token=expired-token&email=owner%40example.com");

  await expect(page.getByText(/email verification token is invalid or expired/i)).toBeVisible();
  await page.getByRole("button", { name: "Request a new verification link" }).click();
  await expect(page.getByText(/fresh email has been requested/i)).toBeVisible();
});

test("all auth surfaces inherit the premium light and dark theme tokens", async ({ page }) => {
  await installApiMock(page);
  const routes = [
    "/login",
    "/signup",
    "/forgot-password",
    "/auth/reset-password",
    "/auth/verify-email?email=owner%40example.com",
    "/auth/callback?error=THEME_TEST",
  ];
  const expected = {
    light: {
      ink: "#17191c",
      link: "#0f6b8f",
      canvas: "#f4f6f8",
      surface: "#ffffff",
      muted: "#626c75",
      linkRgb: "rgb(15, 107, 143)",
    },
    dark: {
      ink: "#f4f6f7",
      link: "#56c5eb",
      canvas: "#0f1113",
      surface: "#181b1d",
      muted: "#8f989f",
      linkRgb: "rgb(86, 197, 235)",
    },
  } as const;

  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const route of routes) {
      await page.goto(route);
      const frame = page.locator(".stride-auth");
      await expect(frame, `${route} / ${colorScheme}`).toBeVisible();
      const tokens = await frame.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          ink: style.getPropertyValue("--auth-ink").trim().toLowerCase(),
          link: style.getPropertyValue("--auth-link").trim().toLowerCase(),
          canvas: style.getPropertyValue("--auth-canvas").trim().toLowerCase(),
          surface: style.getPropertyValue("--auth-surface").trim().toLowerCase(),
          muted: style.getPropertyValue("--auth-muted").trim().toLowerCase(),
        };
      });
      const { linkRgb, ...expectedTokens } = expected[colorScheme];
      expect(tokens, `${route} / ${colorScheme} premium auth tokens`).toEqual(expectedTokens);

      const themedLinks = frame.locator(".auth-field-hint a, .auth-switch a, .auth-consent a");
      for (const link of await themedLinks.all()) {
        if (await link.isVisible()) await expect(link).toHaveCSS("color", linkRgb);
      }
    }
  }
});
