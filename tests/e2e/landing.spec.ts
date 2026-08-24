import { expect, test } from "@playwright/test";

test("landing leads with outcomes and truthful platform proof", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /know where your next ad dollar should go/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /get started/i }).first()).toBeVisible();
  await expect(page.getByText(/built around the systems already running your store/i)).toBeVisible();
  await expect(page.getByText("Shopify", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).first()).toBeVisible();
});

test("value props replace the technical-manual sections", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /make better growth decisions/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /sell more without running out/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /put budget behind safer winners/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /know what deserves another test/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /three signals. one clearer next move/i })).toBeVisible();
  await expect(page.getByText("Paid-demand structure", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Shopify operating truth", { exact: true })).toHaveCount(0);
});

test("hero tabs remain manually controllable while autoplay is enabled", async ({ page }) => {
  await page.goto("/");
  const store = page.getByRole("tab", { name: /store/i });
  const ads = page.getByRole("tab", { name: /ads/i });
  const decision = page.getByRole("tab", { name: /decision/i });
  await expect(store).toHaveAttribute("aria-selected", "true");
  await decision.click();
  await expect(decision).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /move the next dollar somewhere safer/i })).toBeVisible();
  await ads.click();
  await expect(ads).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /see what is creating the demand/i })).toBeVisible();
});

test("campaign and creative sections sell merchant outcomes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /scale the winners that can actually support more demand/i })).toBeVisible();
  await expect(page.getByText(/keep the demand. change where the next dollar goes/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: /keep the ads that win/i })).toBeVisible();
  await expect(page.getByText("KEEP", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("REFRESH", { exact: true })).toBeVisible();
  await expect(page.getByText("TEST MORE", { exact: true })).toBeVisible();
});

test("commercial sections include truthful providers, plans, trust, and FAQ", async ({ page }) => {
  await page.goto("/");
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
  await expect(page.getByRole("link", { name: /get started/i }).last()).toBeVisible();
});
