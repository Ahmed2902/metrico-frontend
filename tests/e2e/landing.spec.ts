import { expect, test } from "@playwright/test";

test("landing leads with AI outcomes instead of technical mechanics", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /know what deserves more/i })).toBeVisible();
  await expect(page.getByText(/northstar ai reads your store/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /get started/i }).first()).toBeVisible();
  await expect(page.getByText(/the ai does the analysis/i)).toBeVisible();
  await expect(page.getByText("Paid-demand structure", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Shopify operating truth", { exact: true })).toHaveCount(0);
});

test("primary CTAs keep readable dark text on white buttons", async ({ page }) => {
  await page.goto("/");
  const primaryCtas = page.getByRole("link", { name: /get started/i });
  await expect(primaryCtas.first()).toBeVisible();
  await expect(primaryCtas.first()).toHaveCSS("color", "rgb(9, 9, 11)");
});

test("platform proof shows Shopify Meta and TikTok without rollout badges", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/built around the systems already running your store/i)).toBeVisible();
  await expect(page.getByText("Shopify", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Beta", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/coming next/i)).toHaveCount(0);
});

test("AI section makes the analysis layer explicit", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /ai that does the analysis work for you/i })).toBeVisible();
  await expect(page.getByText(/northstar understands what the numbers mean together/i)).toBeVisible();
  await expect(page.getByText("Reads the business", { exact: true })).toBeVisible();
  await expect(page.getByText("Understands the context", { exact: true })).toBeVisible();
  await expect(page.getByText("Does the analysis work", { exact: true })).toBeVisible();
  await expect(page.getByText("Northstar AI", { exact: true }).first()).toBeVisible();
});

test("solution story explains the product without repeating taxonomy", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /grow without guessing/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /put more money behind what can actually grow/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /sell more without selling out/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /know what to keep, refresh, and test next/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /from connected to confident in three steps/i })).toBeVisible();
  await expect(page.getByText(/a recommendation should be specific/i)).toHaveCount(0);
});

test("hero tabs remain manually controllable while autoplay is enabled", async ({ page }) => {
  await page.goto("/");
  const protect = page.getByRole("tab", { name: /protect/i });
  const understand = page.getByRole("tab", { name: /understand/i });
  const act = page.getByRole("tab", { name: /act/i });
  await expect(protect).toHaveAttribute("aria-selected", "true");
  await act.click();
  await expect(act).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /keep the winner. move the money/i })).toBeVisible();
  await understand.click();
  await expect(understand).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /know what is driving the surge/i })).toBeVisible();
});

test("inventory runway control keeps both options readable and responds", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Inventory runway", { exact: true })).toBeVisible();
  const current = page.getByRole("button", { name: "Current pace" });
  const protect = page.getByRole("button", { name: "Protect the runway" });
  await expect(current).toBeVisible();
  await expect(protect).toBeVisible();
  await expect(current).toHaveAttribute("aria-pressed", "true");
  await protect.click();
  await expect(protect).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/bridge demand to the shipment/i)).toBeVisible();
  await expect(page.getByText(/the smaller spend adjustment carries the product to replenishment/i)).toBeVisible();
});

test("campaign inventory and creative sections sell outcomes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /make every ad dollar work harder/i })).toBeVisible();
  await expect(page.getByText(/keep the demand. change where the next dollar goes/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: /sell more without selling out/i }).last()).toBeVisible();
  await expect(page.getByRole("heading", { name: /keep winners winning/i })).toBeVisible();
  await expect(page.getByText("KEEP", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("REFRESH", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TEST MORE", { exact: true }).first()).toBeVisible();
});

test("workspace commercial sections trust FAQ and brand finish remain available", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /open northstar. see what matters today/i })).toBeVisible();
  await expect(page.getByText("$49")).toBeVisible();
  await expect(page.getByText("$149")).toBeVisible();
  await expect(page.getByRole("heading", { name: /you stay in control/i })).toBeVisible();
  await expect(page.getByText("NORTHSTAR", { exact: true }).last()).toBeVisible();
  await page.getByText("Does Northstar change my ad budgets automatically?").click();
  await expect(page.getByText(/recommendations are read-only by default/i)).toBeVisible();
});

test("signup has production legal consent and hides Google until backend OAuth is configured", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("link", { name: "Terms of Service" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toBeVisible();
  await expect(page.getByRole("link", { name: /continue with google/i })).toHaveCount(0);
});

test("mobile navigation exposes conversion-critical sections", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile project only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("link", { name: "Use cases" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(page.getByRole("link", { name: "FAQ" })).toBeVisible();
  await expect(page.getByRole("link", { name: /get started/i }).last()).toBeVisible();
});
