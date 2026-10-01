import { expect, test } from "@playwright/test";

test("landing leads with the historical decision-intelligence promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what deserves more.", exact: true })).toBeVisible();
  await expect(page.getByText(/stride connects shopify business truth with meta paid-media evidence/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.getByText(/explainable recommendations. explicit sources. no automatic ad changes/i)).toBeVisible();
});

test("primary CTAs keep readable dark text on white buttons", async ({ page }) => {
  await page.goto("/");
  const primaryCtas = page.getByRole("link", { name: /install on shopify/i });
  await expect(primaryCtas.first()).toBeVisible();
  await expect(primaryCtas.first()).toHaveCSS("color", "rgb(9, 9, 11)");
});

test("V1 public copy does not advertise the frozen predictor or budget optimizer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Inventory runway", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/predicted revenue/i)).toHaveCount(0);
  await expect(page.getByText(/optimal spend/i)).toHaveCount(0);
  await expect(page.getByText(/scale 14%/i)).toHaveCount(0);
  await expect(page.getByText(/reduce 18%/i)).toHaveCount(0);
  await expect(page.getByText(/historical decision intelligence/i).first()).toBeVisible();
});

test("decision intelligence section makes provenance and evidence explicit", async ({ page }) => {
  await page.goto("/");
  const section = page.locator('[data-track-view="ai_intelligence_view"]');
  await expect(section.getByRole("heading", { name: /know what changed.*what deserves investigation next/i })).toBeVisible();
  await expect(section.getByText("See what changed", { exact: true })).toBeVisible();
  await expect(section.getByText("Understand why it matters", { exact: true })).toBeVisible();
  await expect(section.getByText("Know what to inspect next", { exact: true })).toBeVisible();
  await expect(section.getByText(/every recommendation has evidence behind it/i)).toBeVisible();
});

test("hero stories keep Shopify Meta and Stride evidence separate", async ({ page }) => {
  await page.goto("/");
  const commerce = page.getByRole("tab", { name: /commerce/i });
  const meta = page.getByRole("tab", { name: /meta/i });
  const decide = page.getByRole("tab", { name: /decide/i });

  await expect(commerce).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /start with what the store actually did/i })).toBeVisible();

  await meta.click();
  await expect(meta).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /see how paid performance changed/i })).toBeVisible();

  await decide.click();
  await expect(decide).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: /turn the change into an explainable investigation/i })).toBeVisible();
  await expect(page.getByText(/merchant controlled/i)).toBeVisible();
});

test("campaign section diagnoses observed drivers instead of prescribing a budget", async ({ page }) => {
  await page.goto("/");
  const section = page.locator('[data-track-view="campaign_intelligence_view"]');
  await expect(section.getByRole("heading", { name: /understand why performance changed/i })).toBeVisible();
  await expect(section.getByText(/efficiency weakened while spend increased/i)).toBeVisible();
  await expect(section.getByText(/inspect audience and creative delivery before increasing spend/i)).toBeVisible();
  await expect(section.getByText(/historical diagnosis, not a predicted outcome/i)).toBeVisible();
});

test("creative section presents historical fatigue symptoms and insufficient evidence honestly", async ({ page }) => {
  await page.goto("/");
  const section = page.locator('[data-track-view="creative_intelligence_view"]');
  await expect(section.getByRole("heading", { name: /see the symptoms before you call it fatigue/i })).toBeVisible();
  await expect(section.getByRole("heading", { name: /ugc.*hook 03 is still holding/i })).toBeVisible();
  await expect(section.getByText("REVIEW", { exact: true }).first()).toBeVisible();
  await expect(section.getByText("MORE DATA", { exact: true }).first()).toBeVisible();
  await expect(section.getByText(/not a made-up probability/i)).toBeVisible();
});

test("workspace preview starts with findings and allows evidence drilldown", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /start with the finding. drill into the evidence/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: /three findings deserve review/i })).toBeVisible();
  await expect(page.getByText("Shopify · business truth", { exact: true })).toBeVisible();
  await expect(page.getByText("Meta · attributed evidence", { exact: true })).toBeVisible();

  const evidenceButtons = page.getByRole("button", { name: /view evidence|hide evidence/i });
  await expect(evidenceButtons.first()).toBeVisible();
  if (await evidenceButtons.first().getAttribute("aria-expanded") === "false") await evidenceButtons.first().click();
  await expect(page.getByText(/why stride flagged it/i).first()).toBeVisible();
});

test("commercial and auth paths remain available with the canonical launch plans", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pro", exact: true })).toBeVisible();
  await expect(page.getByText("$49.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$84.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$149", { exact: true })).toHaveCount(0);
  await expect(page.getByText("STRIDE", { exact: true }).last()).toBeVisible();

  const schemaTexts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const schemas = schemaTexts.map((schemaText) => JSON.parse(schemaText));
  const softwareSchema = schemas.find((schema) => schema["@type"] === "SoftwareApplication");
  expect(softwareSchema).toBeDefined();
  expect(softwareSchema.offers).toEqual([
    { "@type": "Offer", name: "Essentials", price: "49.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
    { "@type": "Offer", name: "Pro", price: "84.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
  ]);

  await page.goto("/signup");
  await expect(page.getByRole("link", { name: "Terms", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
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
