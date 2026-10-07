import { expect, test } from "@playwright/test";

test("landing leads with the merchant decision promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what's working. Know what to do next.", exact: true })).toBeVisible();
  const hero = page.locator("#top");
  await expect(hero.getByText(/Send consented shopping events to Meta and TikTok/)).toBeVisible();
  await expect(hero.getByText(/Meta Conversions API \(CAPI\)/)).toBeVisible();
  await expect(page.locator("#outcomes").getByRole("heading", { name: "Give your ad platforms more of the picture." })).toBeVisible();
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.getByText(/recommendations stay under merchant control/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence/i)).toHaveCount(0);
  await expect(page.getByText(/confidence score/i)).toHaveCount(0);
});

test("landing uses the approved public palette and supported integrations", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main").first();
  await expect(main).toHaveCSS("background-color", "rgb(247, 246, 242)");
  await expect(page.getByText("Shopify", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Meta Ads", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("TikTok Ads", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Google Ads", { exact: true }).filter({ visible: true }).first()).toBeVisible();
});

test("merchant questions are concrete and easy to scan", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#outcomes");
  await expect(section.getByRole("heading", { name: "Your best-selling product is running out.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Your ad spend looks good. Your store tells another story.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "People arrive. Where do they leave?", exact: true })).toBeVisible();
  for (const link of await section.getByRole("link").all()) {
    const response = await page.request.get((await link.getAttribute("href"))!);
    expect(response.ok()).toBe(true);
  }
});

test("interactive product demo is the hero proof surface", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(demo).toBeVisible();
  await expect(demo.getByText("Illustrative Shopify store", { exact: true })).toBeVisible();
  await expect(demo.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(demo.getByText("Performance trend", { exact: true })).toBeVisible();

  await demo.getByRole("tab", { name: "Advertising" }).click();
  await expect(demo.getByRole("heading", { name: "Understand delivery before changing budget.", exact: true })).toBeVisible();
  await expect(demo.getByText("Prospecting · Broad", { exact: true })).toBeVisible();

  await demo.getByRole("tab", { name: "Products" }).click();
  await expect(demo.getByRole("heading", { name: "Connect demand, margin, inventory, and paid exposure.", exact: true })).toBeVisible();
  await expect(demo.getByText("Classic Trouser", { exact: true })).toBeVisible();

  await demo.getByRole("tab", { name: "Storefront" }).click();
  await expect(demo.getByRole("heading", { name: "See where the buying journey actually leaks.", exact: true })).toBeVisible();
  await expect(demo.getByText("Observed funnel", { exact: true })).toBeVisible();
  await expect(page.locator('[data-track-view="product_walkthrough_view"]')).toHaveCount(1);
  await expect(page.locator("[data-stack-card]")).toHaveCount(0);
  await expect(page.getByText("Metrico workspace", { exact: true })).toHaveCount(0);
});

test("public demo route renders the interactive workspace", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { name: "Explore Metrico before you install.", exact: true })).toBeVisible();
  const demo = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(demo.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(demo.getByText("Illustrative Shopify store", { exact: true })).toBeVisible();
});

test("public CTA text keeps contrast across shared page templates", async ({ page }) => {
  await page.goto("/integrations/tiktok-events-api");
  const integrationInstall = page.getByRole("link", { name: "Install on Shopify", exact: true }).first();
  await expect(integrationInstall).toBeVisible();
  await expect(integrationInstall).toHaveCSS("background-color", "rgb(36, 40, 45)");
  await expect(integrationInstall).toHaveCSS("color", "rgb(255, 255, 255)");

  await page.goto("/use-cases/first-party-storefront-intelligence");
  const useCaseInstall = page.getByRole("link", { name: "Install on Shopify", exact: true }).first();
  await expect(useCaseInstall).toBeVisible();
  await expect(useCaseInstall).toHaveCSS("background-color", "rgb(36, 40, 45)");
  await expect(useCaseInstall).toHaveCSS("color", "rgb(255, 255, 255)");

  await page.goto("/guides/inventory-aware-advertising");
  const guideInstall = page.locator("article").getByRole("link", { name: "Install on Shopify", exact: true });
  await expect(guideInstall).toBeVisible();
  await expect(guideInstall).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(guideInstall).toHaveCSS("color", "rgb(36, 40, 45)");
});

test("Shopify onboarding order is explicit", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#how-it-works");
  await expect(section.getByRole("heading", { name: "Start inside Shopify", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Connect your ad accounts", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Find your next move", exact: true })).toBeVisible();
});

test("reference-led landing surfaces load their marks and fit narrow screens", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (process.env.CI) {
      const prefix = `artifacts/browser/${test.info().project.name}-${width}`;
      await page.screenshot({ path: `${prefix}-landing-header.png` });
      await page.locator("#outcomes").screenshot({ path: `${prefix}-landing-features.png` });
    }
    const strip = page.locator("#integrations");
    await expect(strip).toHaveCSS("background-color", "rgb(25, 25, 25)");
    const marks = strip.locator("img");
    await expect(marks).toHaveCount(5);
    for (const mark of await marks.all()) {
      await expect.poll(() => mark.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
    await expect(page.locator(".metrico-footer-wordmark")).toHaveText("metrico");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

test("commercial and install paths keep canonical launch plans", async ({ page }) => {
  await page.goto("/");
  const pricing = page.locator("#pricing");
  await expect(pricing.getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(pricing.getByRole("heading", { name: "Pro", exact: true })).toBeVisible();
  await expect(pricing.getByText("$49.99", { exact: true })).toBeVisible();
  await expect(pricing.getByText("$84.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$149", { exact: true })).toHaveCount(0);
  await expect(pricing.getByRole("heading", { name: "Compare features", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Server-side purchase delivery", exact: true })).toBeVisible();
  await expect(pricing.getByText("Selected paid channel", { exact: true })).toBeVisible();
  await expect(pricing.getByText("Configured multi-channel", { exact: true })).toBeVisible();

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
  await expect(page.getByRole("heading", { name: "Use Metrico inside Shopify." })).toBeVisible();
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
