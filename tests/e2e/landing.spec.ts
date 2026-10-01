import { expect, test } from "@playwright/test";

test("landing leads with the merchant decision promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what to promote. Know what to fix.", exact: true })).toBeVisible();
  await expect(page.getByText(/connect shopify and your ad channels/i).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.getByText(/does not silently change your ad campaigns/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence/i)).toHaveCount(0);
  await expect(page.getByText(/confidence score/i)).toHaveCount(0);
});

test("landing uses the approved public palette and supported integrations", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main").first();
  await expect(main).toHaveCSS("background-color", "rgb(250, 250, 248)");
  await expect(page.getByText("Shopify", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Google Ads", { exact: true }).first()).toBeVisible();
});

test("product walkthrough covers campaigns creatives and Product Ads", async ({ page }) => {
  await page.goto("/");
  const section = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(section.getByRole("heading", { name: /workspace built around the next merchant question/i })).toBeVisible();
  await expect(section.getByText("Campaigns", { exact: true })).toBeVisible();
  await expect(section.getByText("Creatives", { exact: true })).toBeVisible();
  await expect(section.getByText("Product × Ads", { exact: true })).toBeVisible();
  await expect(section.getByText(/illustrative data/i)).toBeVisible();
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
  await expect(mobileNav.getByRole("link", { name: "Use cases" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "Pricing" })).toBeVisible();
  await expect(mobileNav.getByRole("link", { name: "FAQ" })).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: /install on shopify/i })).toBeVisible();
});
