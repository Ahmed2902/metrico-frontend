import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseShopifyListing } from "../../src/shared/config/shopify-listing.mjs";

test("install buttons use the configured Shopify listing across public pages", async ({ page }) => {
  const listing = parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL);
  const destination = listing ?? "/install";
  for (const path of ["/", "/pricing", "/integrations/tiktok-ads", "/guides/inventory-aware-advertising"]) {
    await page.goto(path);
    const links = page.getByRole("link", { name: /Install on Shopify|Explore plans in Shopify/i });
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) await expect(link).toHaveAttribute("href", destination);
  }
  if (listing) {
    await page.route("https://apps.shopify.com/**", route => route.fulfill({ contentType: "text/html", body: "<h1>Shopify listing test destination</h1>" }));
    await page.getByRole("link", { name: "Install on Shopify", exact: true }).first().click();
    await expect(page).toHaveURL(listing);
    await expect(page.getByRole("heading", { name: "Shopify listing test destination" })).toBeVisible();
  } else {
    await page.goto("/install");
    await expect(page.getByText(/Shopify App Store listing is coming soon/)).toBeVisible();
  }
});

test("pricing stays aligned and the comparison fits the viewport", async ({ page, isMobile }, testInfo) => {
  await page.goto("/pricing");
  const cards = page.locator(".metrico-plan");
  await expect(cards).toHaveCount(2);
  // Dark page: both plan cards sit on dark surfaces, and Pro is the raised one.
  await expect(cards.nth(0)).toHaveCSS("background-color", "rgba(216, 244, 246, 0.035)");
  await expect(cards.nth(0)).toHaveCSS("border-top-color", "rgba(214, 235, 253, 0.19)");
  // Pro is the active card: a stronger hairline and a faint top-to-bottom wash.
  await expect(cards.nth(1)).toHaveCSS("border-top-color", "rgba(217, 237, 255, 0.365)");
  expect(await cards.nth(1).evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("linear-gradient");
  await expect(cards.nth(1)).toHaveCSS("border-top-left-radius", "16px");
  const table = page.getByRole("table", { name: "Metrico Essentials and Pro feature comparison" });
  await expect(table.getByRole("columnheader", { name: "Essentials", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Pro", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  mkdirSync("artifacts/visual", { recursive: true });
  await page.locator("#pricing").screenshot({ path: `artifacts/visual/pricing-${testInfo.project.name}.png` });
  if (!isMobile) {
    const first = await cards.nth(0).locator(".metrico-plan-cta").boundingBox();
    const second = await cards.nth(1).locator(".metrico-plan-cta").boundingBox();
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
  }
});

test("landing leads with the merchant decision promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what's working. Know what to do next.", exact: true })).toBeVisible();
  const hero = page.locator("#top");
  await expect(hero.getByText(/one honest profit statement/)).toBeVisible();
  await expect(hero.getByRole("link", { name: "Install on Shopify", exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "View demo", exact: true })).toHaveAttribute("href", "/demo");
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.locator("#how-it-works").getByText(/stays under your control/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence/i)).toHaveCount(0);
  await expect(page.getByText(/confidence score/i)).toHaveCount(0);
});

test("landing is a dark page, and the integrations strip names Bosta, Paymob and Kashier only as Beta", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main").first();
  await expect(main).toHaveCSS("background-color", "rgb(0, 0, 0)");
  const strip = page.locator("#integrations");
  for (const name of ["Shopify", "Meta Ads", "TikTok Ads", "Google Ads (Beta)", "Bosta", "Paymob", "Kashier"]) await expect(strip.getByText(name, { exact: true })).toBeVisible();
  await expect(strip.getByText("Google Ads", { exact: true })).toHaveCount(0);
  for (const name of ["Bosta", "Paymob", "Kashier"]) await expect(strip.locator("li", { hasText: name }).getByText("Beta", { exact: true })).toBeVisible();
  await expect(strip).toContainText("Purchases sent to TikTok and Meta");
});

test("landing claims only what is real: honest Beta wording, no invented proof, samples are labelled", async ({ page }) => {
  await page.goto("/");
  const body = await page.locator("main").innerText();
  // Nothing says verified, guaranteed or reconciled automatically. Gateways and couriers are Unverified Beta.
  expect(body).not.toMatch(/(?<!un)verified/i);
  expect(body).not.toMatch(/automatic(ally)? reconcil|reconciliation/i);
  expect(body).not.toMatch(/guaranteed? (profit|revenue|roas|results)/i);
  expect(body).not.toMatch(/cohort/i);
  expect(body).not.toMatch(/trusted by|testimonial|★|rated \d|\d+\s*\+?\s*(merchants|brands|stores) (use|trust)/i);
  // Purchase sharing is TikTok and Meta only, never Google.
  expect(body).not.toMatch(/purchases? (are |is )?sent to[^.]*google/i);
  // Bosta, Paymob and Kashier are always marked Beta where they are named as features.
  const stage = page.locator("#feature-stage");
  await expect(stage.getByRole("heading", { name: "Know where the money actually is.", exact: true })).toBeVisible();
  await expect(stage).toContainText("exact order number only");
  await expect(stage).toContainText("Unverified");
  await expect(stage).toContainText("Not connected");
  await expect(stage).toContainText("At least");
  // Every drawn product panel says Sample data.
  const panels = page.locator("figure[aria-label$='shown with sample data']");
  expect(await panels.count()).toBeGreaterThanOrEqual(5);
  for (const panel of await panels.all()) await expect(panel).toContainText("Sample data");
  // The FAQ answers the courier and gateway question in the agreed words.
  const faq = page.locator("#faq");
  await expect(faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true })).toBeVisible();
  await faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true }).click();
  await expect(faq).toContainText("Bosta, Paymob and Kashier are available to every store in beta.");
  await expect(faq).toContainText("marked Unverified until you have checked them against your own statements");
});

test("merchant questions are concrete and easy to scan", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#outcomes");
  await expect(section.getByRole("heading", { name: "Know where the money actually is.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Every cost in one honest profit.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Stop paying to advertise what you cannot ship.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Know which campaigns deserve more, and which do not.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "See where visitors leave, and on which device.", exact: true })).toBeVisible();
  for (const link of await section.getByRole("link").all()) {
    const response = await page.request.get((await link.getAttribute("href"))!);
    expect(response.ok()).toBe(true);
  }
});

test("the hero shows a Money statement with sample data, and the interactive demo lives on /demo", async ({ page }) => {
  await page.goto("/");
  const shot = page.locator("#product");
  await expect(shot).toBeVisible();
  await expect(shot.getByText("Sample data", { exact: true }).first()).toBeVisible();
  const table = shot.getByRole("table");
  await expect(table.getByRole("row", { name: /Net revenue/ })).toContainText("$182,430");
  await expect(table.getByRole("row", { name: /Contribution after ads/ })).toContainText("$38,900");
  await expect(shot.getByText("Where the money is", { exact: true })).toBeVisible();
  await expect(shot.getByText("Not connected", { exact: true })).toBeVisible();
  await page.goto("/demo");
  const demo = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(demo.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(demo.getByText("Illustrative Shopify store", { exact: true })).toBeVisible();
  await demo.getByRole("tab", { name: "Advertising" }).click();
  await expect(demo.getByRole("heading", { name: "Understand delivery before changing budget.", exact: true })).toBeVisible();
  await demo.getByRole("tab", { name: "Products" }).click();
  await expect(demo.getByText("Classic Trouser", { exact: true })).toBeVisible();
  await demo.getByRole("tab", { name: "Storefront" }).click();
  await expect(demo.getByText("Observed funnel", { exact: true })).toBeVisible();
  await expect(page.locator('[data-track-view="product_walkthrough_view"]')).toHaveCount(1);
});

test("public demo route renders the interactive workspace", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { name: "Explore Metrico before you install.", exact: true })).toBeVisible();
  const demo = page.locator('[data-track-view="product_walkthrough_view"]');
  await expect(demo.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(demo.getByText("Illustrative Shopify store", { exact: true })).toBeVisible();
});

test("public CTAs share one glass button, white text on a dark page, 40px high with a 16px radius", async ({ page }) => {
  for (const [path, scope] of [["/integrations/tiktok-ads", "main section"], ["/use-cases/first-party-storefront-intelligence", "main section"], ["/guides/inventory-aware-advertising", "article"]] as const) {
    await page.goto(path);
    const install = page.locator(scope).getByRole("link", { name: "Install on Shopify", exact: true }).first();
    await expect(install, path).toBeVisible();
    await expect(install, path).toHaveCSS("color", /^rgba\(252, 253, 255, 0\.9\d*\)$/);
    await expect(install, path).toHaveCSS("border-top-left-radius", "16px");
    expect((await install.boundingBox())!.height, path).toBe(40);
    expect(await install.evaluate((el) => getComputedStyle(el).backgroundImage), path).toContain("linear-gradient");
  }
});

test("the primary button turns solid on hover and keeps a visible focus ring", async ({ page, isMobile }) => {
  test.skip(isMobile, "hover is a desktop behaviour");
  await page.goto("/");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await install.hover();
  await expect(install).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(install).toHaveCSS("background-color", "rgba(255, 255, 255, 0.9)");
  await page.mouse.move(0, 0);
  await install.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await install.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
});

test("every public page uses the same dark theme and the shared nav and footer", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/pricing", "/features", "/guides", "/guides/inventory-aware-advertising", "/privacy", "/demo", "/changelog", "/glossary", "/tools", "/definitely-not-a-page"]) {
    await page.goto(path);
    await expect(page.locator("main").first(), path).toHaveCSS("background-color", "rgb(0, 0, 0)");
    await expect(page.locator("header.lp-nav"), path).toBeVisible();
    await expect(page.locator("footer.lp-footer"), path).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
  }
});

test("Shopify onboarding order is explicit", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#how-it-works");
  await expect(section.getByRole("heading", { name: "Start inside Shopify", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Connect your ad accounts", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { name: "Find your next move", exact: true })).toBeVisible();
});

test("landing logos load, nothing scrolls sideways, and the page works at 1440 and 375", async ({ page }) => {
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    if (process.env.CI) {
      const prefix = `artifacts/browser/${test.info().project.name}-${width}`;
      await page.screenshot({ path: `${prefix}-landing-header.png` });
      await page.locator("#outcomes").screenshot({ path: `${prefix}-landing-features.png` });
    }
    const marks = page.locator("#integrations img");
    await expect(marks).toHaveCount(4);
    for (const mark of await marks.all()) {
      await expect.poll(() => mark.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
    await expect(page.locator(".lp-footer")).toBeVisible();
    await expect(page.locator("#cta").getByRole("link", { name: "Install on Shopify", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});

test("landing keeps its anchors, JSON-LD and tracked install links, and the JSON-LD matches what the page says", async ({ page }) => {
  await page.goto("/");
  for (const id of ["product", "pricing", "integrations", "outcomes", "how-it-works", "faq", "cta"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
  const schemas = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const software = schemas.find((x) => x["@type"] === "SoftwareApplication");
  const features = (software.featureList as string[]).join(" | ");
  expect(features).toMatch(/Meta Ads, TikTok Ads and Google Ads \(Beta\)/);
  expect(features).toMatch(/Purchases sent to TikTok and Meta/);
  expect(features).toMatch(/Bosta courier cash/);
  expect(features).toMatch(/Paymob and Kashier gateway cash matched to Shopify orders by exact order number \(Beta, Unverified\)/);
  expect(features).not.toMatch(/cohort|google[^|]*purchase/i);
  expect(schemas.find((x) => x["@type"] === "Organization")).toBeDefined();
});

test("keyboard focus is visible on the dark landing, and reduced motion shows everything", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#faq")).toBeVisible();
  for (const el of await page.locator("[data-reveal]").all()) await expect(el).toHaveCSS("opacity", "1");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await install.focus();
  expect(await install.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
  expect(await install.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
});

test("commercial and install paths keep canonical launch plans", async ({ page }) => {
  await page.goto("/");
  const pricing = page.locator("#pricing");
  await expect(pricing.getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(pricing.getByRole("heading", { name: "Pro", exact: true })).toBeVisible();
  await expect(pricing.getByText("$34.99", { exact: true })).toBeVisible();
  await expect(pricing.getByText("$49.99", { exact: true })).toBeVisible();
  await expect(page.getByText("$149", { exact: true })).toHaveCount(0);
  await expect(pricing.getByRole("heading", { name: "Compare features", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Ad spend, ROAS and decisions, every channel (campaign level)", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Ad-level reads, creatives, ad exposure, Product × Ads", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Read-only AI assistant access", exact: true })).toBeVisible();

  const schemaTexts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const schemas = schemaTexts.map((schemaText) => JSON.parse(schemaText));
  const softwareSchema = schemas.find((schema) => schema["@type"] === "SoftwareApplication");
  expect(softwareSchema).toBeDefined();
  expect(softwareSchema.offers).toEqual([
    { "@type": "Offer", name: "Essentials", price: "34.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
    { "@type": "Offer", name: "Pro", price: "49.99", priceCurrency: "USD", url: expect.stringMatching(/\/pricing$/) },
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

test("AI discovery claims stay evidence-based and crawlable", async ({ page }) => {
  await page.goto("/product/ai-commerce-readiness");
  await expect(page.getByRole("heading", { name: "Prepare your Shopify catalog for AI-powered product discovery." })).toBeVisible();
  await expect(page.getByText(/does not guarantee AI recommendations/)).toBeVisible();
  await page.goto("/guides/shopify-ai-search-visibility");
  await expect(page.getByRole("heading", { name: "Shopify AI Search Visibility: A Practical GEO Checklist" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /metrico\.live\/guides\/shopify-ai-search-visibility$/);
});

test("measurements follow the public-site spec: container, type scale, rhythm, header", async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 800 } : { width: 1440, height: 900 });
  await page.goto("/");
  const px = (locator: ReturnType<typeof page.locator>, prop: string) => locator.evaluate((el, p) => parseFloat(getComputedStyle(el).getPropertyValue(p)), prop);
  // Hero headline: serif, 4rem on phones and 6rem on desktop, left on desktop and centred on phones.
  const h1 = page.locator("#top h1");
  expect(await px(h1, "font-size")).toBe(isMobile ? 64 : 96);
  expect(await h1.evaluate((el) => getComputedStyle(el).textAlign)).toBe(isMobile ? "center" : "start");
  expect(await h1.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/serif/i);
  expect(await px(h1, "line-height")).toBe(isMobile ? 64 : 96);
  // Section headings: 3rem on phones and 3.5rem on desktop, tracking -0.05em, line height 120%.
  const h2 = page.locator("#outcomes h2").first();
  const size = isMobile ? 48 : 56;
  expect(await px(h2, "font-size")).toBe(size);
  expect(Math.round((await px(h2, "letter-spacing")) * 100) / 100).toBeCloseTo(-0.05 * size, 1);
  expect(await px(h2, "line-height")).toBeCloseTo(size * 1.2, 1);
  expect(await h2.evaluate((el) => getComputedStyle(el).textAlign)).toBe(isMobile ? "center" : "start");
  // Section rhythm: 96px between sections from 640px, 48px on phones, each divided by a hairline.
  const features = page.locator("#outcomes");
  expect(await px(features, "padding-top")).toBe(isMobile ? 48 : 96);
  expect(await px(features, "padding-bottom")).toBe(isMobile ? 48 : 96);
  expect(await px(features, "border-top-width")).toBe(1);
  // Container: 80rem, 24px sides.
  const box = await page.locator("#outcomes .lp-container").boundingBox();
  expect(box!.width).toBe(isMobile ? 375 : 1280);
  expect(await px(page.locator("#outcomes .lp-container"), "padding-left")).toBe(24);
  // Header: 64px, sticky; clear at the top, blurred fill once the page scrolls.
  const header = page.locator("header.lp-nav");
  expect((await header.boundingBox())!.height).toBe(65);
  expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  const fill = () => header.evaluate((el) => parseFloat(getComputedStyle(el, "::before").opacity));
  expect(await fill()).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(fill).toBe(1);
  expect(await header.evaluate((el) => getComputedStyle(el, "::before").backdropFilter)).toContain("blur(12px)");
});

test("the public site loads its own fonts: Inter, Instrument Serif and Commit Mono, with no third-party font host", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (r) => { if (/\.(woff2?|ttf|otf)(\?|$)/.test(r.url())) hosts.add(new URL(r.url()).host); });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const families = await page.evaluate(() => Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family));
  expect(families.join(" ")).toMatch(/publicSerif/i);
  expect(families.join(" ")).toMatch(/productSans/i);
  expect([...hosts].every((h) => h === new URL(page.url()).host)).toBe(true);
});
