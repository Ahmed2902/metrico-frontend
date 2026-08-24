import { expect, test } from "@playwright/test";

test("landing explains the complete product without repeating one inventory story", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /know where your next ad dollar should go/i })).toBeVisible();
  await expect(page.getByText(/products, inventory, campaigns, ads, and creatives together/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: /not another dashboard/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /put more money behind the products that can actually support it/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /know what to keep, what to refresh/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /see demand collide with inventory/i })).toBeVisible();
});

test("hero tabs remain manually controllable while autoplay is enabled", async ({ page }) => {
  await page.goto("/");
  const store = page.getByRole("tab", { name: /store/i });
  const ads = page.getByRole("tab", { name: /ads/i });
  const decision = page.getByRole("tab", { name: /decision/i });
  await expect(store).toHaveAttribute("aria-selected", "true");
  await decision.click();
  await expect(decision).toHaveAttribute("aria-selected", "true");
  await ads.click();
  await expect(ads).toHaveAttribute("aria-selected", "true");
});

test("campaign and creative sections sell merchant outcomes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/keep the demand. change where the next dollar goes/i)).toBeVisible();
  await expect(page.getByText(/keep the creative. inventory is the constraint/i)).toBeVisible();
  await expect(page.getByText(/the product is healthy. the creative needs new attention/i)).toBeVisible();
  await expect(page.getByText(/good early signal. earn confidence before scaling/i)).toBeVisible();
});

test("commercial sections include truthful providers, plans, trust, and FAQ", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Shopify", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("COMING NEXT")).toBeVisible();
  await expect(page.getByText("$49")).toBeVisible();
  await expect(page.getByText("$149")).toBeVisible();
  await expect(page.getByText(/read-only by default/i).first()).toBeVisible();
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
});
