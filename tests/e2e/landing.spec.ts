import { expect, test } from "@playwright/test";

test("landing leads with the merchant decision promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what's working. Know what to do next.", exact: true })).toBeVisible();
  await expect(page.getByText(/brings shopify, advertising, inventory, and first-party storefront signals/i).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.getByText(/recommendations stay under merchant control/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence/i)).toHaveCount(0);
  await expect(page.getByText(/confidence score/i)).toHaveCount(0);
});

test("landing uses the approved public palette and supported integrations", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main").first();
  await expect(main).toHaveCSS("background-color", "rgb(247, 247, 245)");
  await expect(page.getByText("Shopify", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Google Ads", { exact: true }).first()).toBeVisible();
});

test("merchant questions are concrete and easy to scan", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#outcomes");
  await expect(section.getByRole("heading", { name: "Which campaign needs attention?", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Which product should I push—or protect?", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Where is the storefront funnel leaking?", exact: true })).toBeVisible();
  await expect(section.getByText("Prospecting · Broad", { exact: true })).toBeVisible();
  await expect(section.getByText("Protect stock", { exact: true })).toBeVisible();
  await expect(section.getByText(/checkout abandonment increased/i)).toBeVisible();
});

test("interactive product demo restores the full merchant workspace", async ({ page }) => {
  await page.goto("/");
  const section = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(section.getByRole("heading", { name: "Explore the actual decision workspace.", exact: true })).toBeVisible();
  await expect(section.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(section.getByText("Performance trend", { exact: true })).toBeVisible();

  await section.getByRole("tab", { name: "Advertising" }).click();
  await expect(section.getByRole("heading", { name: "Understand delivery before changing budget.", exact: true })).toBeVisible();
  await expect(section.getByText("Prospecting · Broad", { exact: true })).toBeVisible();

  await section.getByRole("tab", { name: "Products" }).click();
  await expect(section.getByRole("heading", { name: "Connect demand, margin, inventory, and paid exposure.", exact: true })).toBeVisible();
  await expect(section.getByText("Classic Trouser", { exact: true })).toBeVisible();

  await section.getByRole("tab", { name: "Storefront" }).click();
  await expect(section.getByRole("heading", { name: "See where the buying journey actually leaks.", exact: true })).toBeVisible();
  await expect(section.getByText("Observed funnel", { exact: true })).toBeVisible();
  await expect(section.locator("[data-stack-card]")).toHaveCount(0);
});

test("Shopify onboarding order is explicit", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#how-it-works");
  await expect(section.getByRole("heading", { name: "Install through Shopify", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Connect supported ad accounts", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Review performance and recommendations", exact: true })).toBeVisible();
});

test("commercial and install paths keep canonical launch plans", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pro", exact: true })).toBeVisible();
  await expect(page.getByText("$49.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$84.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$149", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/configured server-side purchase delivery for the selected paid channel/i)).toBeVisible();

  const schemaTexts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const schemas = schemaTexts.map((schemaText) => JSON.parse(schemaText));
  const softwareSchema = schemas.find((schema) => schema["@type"] === "SoftwareApplication");
  expect(softwareSchema).toBeDefined();
  expect(softwareSchema.offers).toEqual([
    { "@type": "Offer", name: "Essentials", price: "49.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
    { "@type": "Offer", name: "Pro", price: "84.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
  ]);

  await page.goto("/signup");
  await expect(page).toHaveURL(/\/install$/);
  await expect(page.getByRole("heading", { name: "Use Stride inside Shopify." })).toBeVisible();
  await expect(page.getByRole("button", { name: /continue with google/i })).toHaveCount(0);
});

test("contact page never publishes a guessed support mailbox", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByText("Support email is not configured for this deployment.")).toBeVisible();
  await expect(page.getByText("support@stride.app", { exact: true })).toHaveCount(0);
});

test("mobile navigation exposes conversion-critical sections", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile project only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const mobileMenu = page.locator("#landing-mobile-menu");
  const mobileNav = mobileMenu.getByLabel("Mobile navigation");
  await expect(mobileNav.getByRole("link", { name: "Solutions" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Integrations" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Resources" })).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: /install on shopify/i })).toBeVisible();
});
