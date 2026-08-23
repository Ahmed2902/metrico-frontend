import { expect, test } from "@playwright/test";

test("landing communicates inventory, ads, campaigns, creatives, pricing, and trust", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Inventory knows what happened");
  await expect(page.getByText("Meta + TikTok paid demand")).toBeVisible();
  await expect(page.getByRole("link", { name: /Pricing/i })).toBeVisible();
  await expect(page.getByText("Know what deserves the next unit of budget.")).toBeVisible();
  await expect(page.getByText("Starter", { exact: true })).toBeVisible();
  await expect(page.getByText("Growth", { exact: true })).toBeVisible();
});

test("hero story is manual and exposes campaign and creative intelligence", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: /Ads/i }).click();
  await expect(page.getByText("Cloud Runner Prospecting")).toBeVisible();
  await expect(page.getByText("UGC · Hook 03")).toBeVisible();
  await page.getByRole("tab", { name: /Decision/i }).click();
  await expect(page.getByText("REDUCE Cloud Runner spend 18%")).toBeVisible();
});

test("signup includes Google OAuth surface and legal consent", async ({ page }) => {
  await page.goto("/signup");
  const googleButton = page.getByRole("button", { name: /Continue with Google/i });
  const googleLink = page.getByRole("link", { name: /Continue with Google/i });
  await expect(googleButton.or(googleLink)).toBeVisible();
  await expect(page.getByText(/Terms of Service/)).toBeVisible();
  await expect(page.getByText(/Privacy Policy/)).toBeVisible();
});
