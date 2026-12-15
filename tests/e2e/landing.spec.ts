import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseShopifyListing } from "../../src/shared/config/shopify-listing.mjs";

test("install buttons use the configured Shopify listing across the public pages and open in the same tab", async ({ page }) => {
  const listing = parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL);
  const destination = listing ?? "/install";
  for (const path of ["/", "/privacy", "/contact"]) {
    await page.goto(path);
    const links = page.getByRole("link", { name: /Install on Shopify/i });
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", destination);
      // An external listing opens in the same tab; the in-site /install page is an ordinary link.
      if (listing) await expect(link).toHaveAttribute("target", "_top");
    }
  }
  if (listing) {
    await page.goto("/");
    await page.route("https://apps.shopify.com/**", route => route.fulfill({ contentType: "text/html", body: "<h1>Shopify listing test destination</h1>" }));
    await page.getByRole("link", { name: "Install on Shopify", exact: true }).first().click();
    await expect(page).toHaveURL(listing);
    await expect(page.getByRole("heading", { name: "Shopify listing test destination" })).toBeVisible();
  } else {
    // Without a listing the install page is tiny and honest: where to find Metrico, and a way to reach support. No dead loop back to itself.
    await page.goto("/install");
    await expect(page.getByRole("heading", { name: "Find Metrico on the Shopify App Store", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Contact support" })).toHaveAttribute("href", "/contact");
    await expect(page.getByText(/coming soon/i)).toHaveCount(0);
  }
});

test("removed pages redirect permanently to the matching section of the home page", async ({ request }) => {
  const cases: [string, string][] = [
    ["/pricing", "/#pricing"], ["/faq", "/#faq"], ["/demo", "/#demo"], ["/product/mcp-advisor", "/#mcp"],
    ["/product/stride-pixel", "/#product"], ["/features", "/#product"], ["/use-cases/first-party-storefront-intelligence", "/#product"],
    ["/compare", "/#product"], ["/alternatives", "/#product"], ["/guides", "/#product"], ["/guides/inventory-aware-advertising", "/#product"],
    ["/glossary", "/#product"], ["/tools/contribution-margin-calculator", "/#product"], ["/for/agencies", "/#product"], ["/docs", "/#product"],
    ["/integrations", "/#product"], ["/integrations/tiktok-ads", "/#product"], ["/about", "/"], ["/changelog", "/"], ["/templates", "/"], ["/checklists", "/"],
  ];
  for (const [from, to] of cases) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers()["location"], from).toBe(to);
  }
  // The OAuth return page is not a marketing page and stays where it is.
  expect((await request.get("/integrations/complete?provider=TIKTOK&status=connected", { maxRedirects: 0 })).status()).toBe(200);
});

test("the sitemap, llms.txt and footer list only the home page, install and the legal pages", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const gone of ["/pricing", "/features", "/guides", "/glossary", "/tools", "/integrations", "/use-cases", "/compare", "/docs", "/changelog"]) expect(sitemap, gone).not.toContain(`${gone}<`);
  expect(sitemap).toContain("/privacy<");
  expect(sitemap).toContain("/install<");
  expect((await request.get("/feed.xml", { maxRedirects: 0 })).status()).toBe(308);
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).not.toMatch(/\/(guides|glossary|tools|features|use-cases|compare)\b/);
  await page.goto("/");
  const links = await page.locator("footer.lp-footer a").evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  for (const href of links) expect(href, String(href)).toMatch(/^(\/#(product|mcp|demo|pricing|faq)|\/(security|data-processing|subprocessors|data-deletion|responsible-disclosure|accessibility|contact|privacy|terms|cookies|refund-policy|install)|\/)$/);
});

test("pricing: a centred serif heading and two equal cards in Resend's layout, with our content", async ({ page, isMobile }, testInfo) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 800 } : { width: 1440, height: 900 });
  await page.goto("/#pricing");
  const section = page.locator("#pricing");
  const heading = section.getByRole("heading", { level: 2, name: "Pricing", exact: true });
  await expect(heading).toBeVisible();
  expect(await heading.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/serif/i);
  expect(await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(isMobile ? 64 : 96);
  expect(await heading.evaluate((el) => getComputedStyle(el).textAlign)).toBe("center");
  await expect(section).toContainText("Pick a plan. Shopify handles app billing.");
  await expect(section).toContainText("Eligible stores get a 14-day trial of their selected plan, confirmed by Shopify.");
  const cards = section.locator(".lp-plan");
  await expect(cards).toHaveCount(2);
  await expect(section.getByText(/enterprise/i)).toHaveCount(0);
  // Rounded-3xl cards with a slate-6 hairline; Pro is the active card with a brighter hairline and a faint top wash.
  await expect(cards.nth(0)).toHaveCSS("border-top-left-radius", "24px");
  await expect(cards.nth(0)).toHaveCSS("border-top-color", "rgba(214, 235, 253, 0.19)");
  await expect(cards.nth(1)).toHaveCSS("border-top-color", "rgba(217, 237, 255, 0.365)");
  expect(await cards.nth(1).evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("linear-gradient");
  // Name, big price with USD / 30 days (never per month), key line, checklist with green check icons, glass CTA.
  await expect(cards.nth(0).getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(cards.nth(0).getByText("$34.99", { exact: true })).toBeVisible();
  await expect(cards.nth(1).getByText("$49.99", { exact: true })).toBeVisible();
  await expect(section.getByText("USD / 30 days", { exact: true })).toHaveCount(2);
  await expect(section).not.toContainText(/\/ ?mo(nth)?\b/i);
  await expect(cards.nth(0).locator(".lp-plan-key")).toHaveText("3 team seats · 10 top recommendations");
  await expect(cards.nth(1).locator(".lp-plan-key")).toHaveText("10 team seats · 50 top recommendations");
  const icon = cards.nth(0).locator(".lp-plan-list svg").first();
  await expect(icon).toHaveCSS("color", "rgb(34, 197, 94)");
  await expect(cards.nth(0).locator(".lp-plan-list li").first()).toHaveCSS("font-size", "14px");
  await expect(cards.nth(1).locator(".lp-plan-list li").first()).toContainText("Everything in Essentials");
  for (const card of await cards.all()) await expect(card.getByRole("link", { name: "Install on Shopify", exact: true })).toHaveClass(/lp-btn-primary/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  mkdirSync("artifacts/visual", { recursive: true });
  await section.screenshot({ path: `artifacts/visual/pricing-${testInfo.project.name}.png` });
  const boxes = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
  if (isMobile) {
    expect(boxes[1]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 1);
  } else {
    // One row, equal heights, CTAs on one line.
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
    expect(Math.abs(boxes[0]!.height - boxes[1]!.height)).toBeLessThan(2);
    const first = await cards.nth(0).getByRole("link").boundingBox();
    const second = await cards.nth(1).getByRole("link").boundingBox();
    expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
  }
});

test("the plan comparison sits behind a quiet, keyboard-operable disclosure", async ({ page }) => {
  await page.goto("/");
  const details = page.locator("#pricing .lp-compare");
  const summary = details.getByText("Compare plans", { exact: true });
  await expect(summary).toBeVisible();
  await expect(details.getByRole("table")).toBeHidden();
  await summary.focus();
  await page.keyboard.press("Enter");
  const table = details.getByRole("table", { name: "Metrico Essentials and Pro feature comparison" });
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Essentials", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Pro", exact: true })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: "Ad-level reads, creatives, ad exposure, Product × Ads", exact: true })).toBeVisible();
});

test("landing leads with the merchant decision promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Know what's working. Know what to do next.", exact: true })).toBeVisible();
  const hero = page.locator("#top");
  await expect(hero.getByText(/one honest profit statement/)).toBeVisible();
  await expect(hero.getByRole("link", { name: "Install on Shopify", exact: true })).toBeVisible();
  await expect(hero.getByRole("link", { name: "View demo", exact: true })).toHaveAttribute("href", "/#demo");
  await expect(page.getByRole("link", { name: /install on shopify/i }).first()).toBeVisible();
  await expect(page.locator("#product").getByText(/never changes your campaigns/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence/i)).toHaveCount(0);
  await expect(page.getByText(/confidence score/i)).toHaveCount(0);
});

test("landing is a dark page, and the integrations strip names Bosta, Paymob and Kashier without a Beta tag", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main").first();
  await expect(main).toHaveCSS("background-color", "rgb(0, 0, 0)");
  const strip = page.locator("#integrations");
  for (const name of ["Shopify", "Meta Ads", "TikTok Ads", "Google Ads (Beta)", "Bosta", "Paymob", "Kashier"]) await expect(strip.getByText(name, { exact: true })).toBeVisible();
  await expect(strip.getByText("Google Ads", { exact: true })).toHaveCount(0);
  for (const name of ["Bosta", "Paymob", "Kashier"]) await expect(strip.locator("li", { hasText: name }).getByText("Beta", { exact: true })).toHaveCount(0);
  await expect(strip.getByRole("link")).toHaveCount(0);
  await expect(strip).toContainText("Purchases sent to TikTok and Meta");
});

test("landing claims only what is real: honest wording, no invented proof, samples are labelled", async ({ page }) => {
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
  // Bosta, Paymob and Kashier are not tagged Beta anywhere; only Google Ads is.
  expect(body).not.toMatch(/(bosta|paymob|kashier)[^.\n]{0,40}\(?beta/i);
  expect(body).not.toMatch(/in beta, your courier|beta, shown as reported/i);
  const stage = page.locator("#feature-stage");
  await expect(stage.getByRole("heading", { name: "Money by stage", exact: true })).toBeVisible();
  await expect(stage).toContainText("exact order number only");
  await expect(stage).toContainText("Unverified");
  const demo = page.locator("#demo");
  await expect(demo).toContainText("Not connected");
  await expect(demo).toContainText("At least");
  // Every drawn product panel says Sample data.
  const panels = page.locator("figure[aria-label$='shown with sample data'], figure[aria-label$='Metrico, shown with sample data']");
  expect(await panels.count()).toBeGreaterThanOrEqual(5);
  for (const panel of await panels.all()) await expect(panel).toContainText("Sample data");
  // The FAQ answers the courier and gateway question in the agreed words.
  const faq = page.locator("#faq");
  await expect(faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true })).toBeVisible();
  await faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true }).click();
  await expect(faq).toContainText("Bosta, Paymob and Kashier are available to every store.");
  await expect(faq).toContainText("marked Unverified until you have checked them against your own statements");
  await expect(faq).not.toContainText("in beta");
});

test("the feature trio names money by stage, ad decisions and visitor journeys", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("#outcomes");
  await expect(section.getByRole("heading", { name: "One system for money, ads and visitors.", exact: true })).toBeVisible();
  for (const name of ["Money by stage", "Ad decisions", "Visitor journeys"]) await expect(section.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(section.locator("article")).toHaveCount(3);
  await expect(section.getByRole("link")).toHaveCount(0);
});

test("the hero shows a small Money statement with sample data", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("#top");
  await expect(hero.getByText("Sample data", { exact: true })).toBeVisible();
  const table = hero.getByRole("table");
  await expect(table.getByRole("row", { name: /Net revenue/ })).toContainText("$182,430");
  await expect(table.getByRole("row", { name: /Contribution after ads/ })).toContainText("$38,900");
});

test("public CTAs share one glass button, white text on a dark page, 40px high with a 16px radius", async ({ page }) => {
  await page.goto("/");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await expect(install).toBeVisible();
  await expect(install).toHaveCSS("color", /^rgba\(252, 253, 255, 0\.9\d*\)$/);
  await expect(install).toHaveCSS("border-top-left-radius", "16px");
  expect((await install.boundingBox())!.height).toBe(40);
  expect(await install.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain("linear-gradient");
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
  for (const path of ["/", "/privacy", "/install", "/contact", "/security", "/definitely-not-a-page"]) {
    await page.goto(path);
    await expect(page.locator("main").first(), path).toHaveCSS("background-color", "rgb(0, 0, 0)");
    await expect(page.locator("header.lp-nav"), path).toBeVisible();
    await expect(page.locator("footer.lp-footer"), path).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
  }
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
  for (const id of ["top", "integrations", "product", "mcp", "demo", "outcomes", "pricing", "faq", "cta"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
  const schemas = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const software = schemas.find((x) => x["@type"] === "SoftwareApplication");
  const features = (software.featureList as string[]).join(" | ");
  expect(features).toMatch(/Meta Ads, TikTok Ads and Google Ads \(Beta\)/);
  expect(features).toMatch(/Purchases sent to TikTok and Meta/);
  expect(features).toMatch(/Read-only MCP access for AI assistants/);
  expect(features).toMatch(/Bosta courier cash/);
  expect(features).toMatch(/Paymob and Kashier gateway cash matched to Shopify orders by exact order number; shown as reported and Unverified/);
  expect(features).not.toMatch(/cohort|google[^|]*purchase|\bbeta\b[^|]*(bosta|paymob|kashier)|(bosta|paymob|kashier)[^|]*\(beta/i);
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
  await pricing.getByText("Compare plans", { exact: true }).click();
  await expect(pricing.getByRole("rowheader", { name: "Ad spend, ROAS and decisions, every channel (campaign level)", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Ad-level reads, creatives, ad exposure, Product × Ads", exact: true })).toBeVisible();
  await expect(pricing.getByRole("rowheader", { name: "Read-only AI assistant access", exact: true })).toBeVisible();

  const schemaTexts = await page.locator('script[type="application/ld+json"]').allTextContents();
  const schemas = schemaTexts.map((schemaText) => JSON.parse(schemaText));
  const softwareSchema = schemas.find((schema) => schema["@type"] === "SoftwareApplication");
  expect(softwareSchema).toBeDefined();
  expect(softwareSchema.offers).toEqual([
    { "@type": "Offer", name: "Essentials", price: "34.99", priceCurrency: "USD", url: expect.stringMatching(/\/#pricing$/) },
    { "@type": "Offer", name: "Pro", price: "49.99", priceCurrency: "USD", url: expect.stringMatching(/\/#pricing$/) },
  ]);

  await page.goto("/signup");
  await expect(page).toHaveURL(/\/install$/);
  await expect(page.getByRole("heading", { name: "Find Metrico on the Shopify App Store" })).toBeVisible();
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
  for (const [name, href] of [["Product", "/#product"], ["MCP", "/#mcp"], ["Demo", "/#demo"], ["Pricing", "/#pricing"], ["FAQ", "/#faq"]] as const) {
    await expect(mobileNav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
  await expect(mobileMenu.getByRole("link", { name: /install on shopify/i })).toBeVisible();
});

test("the old product and guide pages are gone, and the one page carries the AI-assistant claims without guarantees", async ({ page }) => {
  await page.goto("/");
  const body = await page.locator("main").innerText();
  expect(body).not.toMatch(/guarantee(s|d)? (ai|rank|mention|recommend)/i);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /^https?:\/\/[^/]+\/?$/);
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

/* ---- Landing flow: hero, works with, explainer, MCP, demo window, trio, pricing, FAQ, closing band ---- */

test("the landing follows one flow, in order", async ({ page }) => {
  await page.goto("/");
  const ids = ["top", "integrations", "product", "mcp", "demo", "outcomes", "pricing", "faq", "cta"];
  let last = -1;
  for (const id of ids) {
    const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(top, id).toBeGreaterThan(last);
    last = top;
  }
});

test("the hero has one glass primary button and a small View demo link, and a calm panel instead of invented art", async ({ page, isMobile }) => {
  await page.goto("/");
  const hero = page.locator("#top");
  await expect(hero.getByRole("link", { name: "Install on Shopify", exact: true })).toHaveClass(/lp-btn-primary/);
  const demo = hero.getByRole("link", { name: "View demo", exact: true });
  await expect(demo).toHaveAttribute("href", "/#demo");
  await expect(demo).not.toHaveClass(/lp-btn/);
  await expect(hero.locator(".lp-hero-visual")).toBeVisible();
  await expect(hero.locator("img, video, canvas, svg:not([aria-hidden])")).toHaveCount(0);
  if (!isMobile) {
    const copy = await hero.locator(".lp-hero-copy").boundingBox();
    const visual = await hero.locator(".lp-hero-visual").boundingBox();
    expect(visual!.x).toBeGreaterThan(copy!.x + copy!.width - 1);
  }
});

test("works-with strip: the line above, no customer logos, no link out", async ({ page }) => {
  await page.goto("/");
  const strip = page.locator("#integrations");
  await expect(strip.getByText("Connects to the tools your store already runs on.", { exact: true })).toBeVisible();
  await expect(strip.getByRole("link")).toHaveCount(0);
  expect((await page.locator("main").innerText()).toLowerCase()).not.toContain("trusted by");
});

test("the explainer: a plain white headline and two panels with the finished content under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const section = page.locator("#product");
  const heading = section.getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Connect this morning");
  await expect(heading.locator(".lp-amber")).toHaveCount(0);
  const statement = section.getByRole("figure", { name: /Money statement/ });
  await expect(statement.getByText("Sample data", { exact: true })).toBeVisible();
  const rows = statement.locator("li");
  await expect(rows).toHaveCount(7);
  for (const row of await rows.all()) await expect(row).toHaveCSS("opacity", "1");
  // A missing cost is Unknown, never 0, and the partial total says At least.
  await expect(rows.nth(4)).toContainText("Payment fees");
  await expect(rows.nth(4).locator("strong")).toHaveText("Unknown");
  await expect(rows.nth(5).locator("strong")).toHaveText("At least $45,600");
  await expect(rows.nth(6)).toContainText("Contribution after ads");
  await expect(rows.nth(6).locator("strong")).toHaveText("Unknown");
  const timeline = section.getByRole("figure", { name: /Recommendations/ });
  await expect(timeline.locator("li")).toHaveCount(4);
  for (const chip of ["Restock now", "Review budget", "Room to scale", "Add a cost"]) await expect(timeline.getByText(chip, { exact: true })).toBeVisible();
  await expect(section.getByRole("link")).toHaveCount(0);
});

test("the explainer plays while on screen, loops, and stands still under reduced motion", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  const shown = () => page.locator("#product .lp-cycle li[data-shown]").count();
  await page.locator("#product .lp-explainer-grid").scrollIntoViewIfNeeded();
  // It starts from nothing, fills in line by line, then holds the finished statement.
  await expect.poll(shown, { timeout: 8000 }).toBeLessThan(7);
  await expect.poll(shown, { timeout: 20_000 }).toBe(7);
  // Leaving the screen stops it on the finished state.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect.poll(shown, { timeout: 5000 }).toBe(7);
  const settled = await shown();
  await page.waitForTimeout(2500);
  expect(await shown()).toBe(settled);
});

test("animations stop under reduced motion: no glow drift, no caret, no spinner, no reveal hiding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".lp-hero-glow")).toHaveCSS("animation-name", "none");
  await page.locator("#mcp .lp-terminal").scrollIntoViewIfNeeded();
  await expect(page.locator("#mcp .lp-caret")).toHaveCount(0);
  await expect(page.locator("#mcp .lp-spinner")).toHaveCount(0);
  for (const el of await page.locator("[data-reveal]").all()) await expect(el).toHaveCSS("opacity", "1");
});

test("MCP section: read-only, the real endpoint, a real tool name, sample answers, and the four read tools", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const mcp = page.locator("#mcp");
  await expect(mcp.getByRole("heading", { level: 2, name: "Ask your store anything, through MCP", exact: true })).toBeVisible();
  await expect(mcp).toContainText("Connect Claude, ChatGPT or any MCP client to Metrico. Read-only: it can look, never change.");
  // The setup steps are on the page, for every client, with the real address in them.
  const setup = mcp.getByRole("heading", { name: "Connect your agent", exact: true });
  await expect(setup).toBeVisible();
  const panel = mcp.getByRole("tabpanel");
  await expect(panel).toContainText("Open Settings, then Connectors.");
  await mcp.getByRole("tab", { name: "Claude Code" }).click();
  await expect(panel).toContainText(/claude mcp add --transport http metrico https?:\/\/\S+\/mcp/);
  await mcp.getByRole("tab", { name: "Cursor" }).click();
  await expect(panel).toContainText("mcpServers");
  const endpoint = mcp.locator(".lp-copypill code");
  await expect(endpoint).toHaveText(/^https?:\/\/[^\s<>]+\/mcp$/);
  expect(await endpoint.innerText()).not.toContain("<");
  await mcp.getByRole("button", { name: "Copy mcp endpoint" }).click();
  await expect(mcp.getByRole("button", { name: "Copy mcp endpoint" })).toHaveText("Copied");
  const terminal = mcp.getByRole("figure", { name: /Your assistant/ });
  await expect(terminal).toContainText("What did I really make last week, after ads?");
  await expect(terminal).toContainText("metrico_get_money_summary");
  await expect(terminal).toContainText("Payment fees are Unknown");
  await expect(terminal.getByText("Sample data", { exact: true })).toBeVisible();
  const tools = mcp.getByRole("figure", { name: /Read-only tools/ });
  for (const name of ["metrico_get_money_summary", "metrico_get_ads", "metrico_get_inventory", "metrico_get_storefront"]) await expect(tools).toContainText(name);
  for (const chip of ["Money", "Ads", "Stock", "Storefront"]) await expect(tools.getByText(chip, { exact: true })).toBeVisible();
  // No trademark logos.
  await expect(mcp.locator("img")).toHaveCount(0);
});

test("the terminal types a question and answers while on screen", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await page.locator("#mcp .lp-terminal").scrollIntoViewIfNeeded();
  const body = page.locator("#mcp .lp-terminal-body");
  await expect.poll(async () => (await body.innerText()).includes("metrico_get_money_summary"), { timeout: 10_000 }).toBe(true);
  await expect.poll(async () => (await body.innerText()).includes("Payment fees are Unknown"), { timeout: 20_000 }).toBe(true);
  // The animated copy is hidden from assistive technology, and a full transcript is there instead.
  await expect(body).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#mcp .lp-terminal .lp-sr")).toContainText("metrico_get_money_summary");
});

test("the demo is a tabbed window of the current screens, with sample data and Unknown never 0", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("#demo");
  await expect(demo.getByRole("heading", { level: 2, name: "See it with a sample store", exact: true })).toBeVisible();
  await expect(demo.getByRole("link")).toHaveCount(0);
  const window = demo.getByRole("figure", { name: /Metrico, shown with sample data/ });
  await expect(window.getByText("Sample data", { exact: true })).toBeVisible();
  const tabs = window.getByRole("tablist").getByRole("tab");
  await expect(tabs).toHaveText(["Money", "Ads", "Stock", "Visitors", "Assistant"]);
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  // Money: the statement, Where the money is by stage including courier and gateway cash, and the connection cards.
  await expect(window.getByRole("heading", { name: "Money statement" })).toBeVisible();
  await expect(window.getByRole("heading", { name: "Where the money is" })).toBeVisible();
  for (const stage of ["Shopify sales", "After product cost and every other cost", "Bosta collected, after its fees", "Card payments, after gateway fees", "Money you received"]) await expect(window.locator("th[scope=row]", { hasText: stage }).first()).toBeVisible();
  await expect(window).toContainText("Unverified");
  await expect(window).toContainText("At least");
  await expect(window).toContainText("Not connected");
  for (const name of ["Bosta", "Paymob", "Kashier"]) await expect(window.locator(".lp-conn strong", { hasText: name })).toBeVisible();
  await expect(window.getByText("Beta", { exact: true })).toHaveCount(0);
  // Keyboard: arrow keys move between tabs.
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(window.getByRole("table")).toContainText("Meta Ads");
  await expect(window.getByRole("table")).toContainText("Google Ads (Beta)");
  await tabs.nth(2).click();
  await expect(window).toContainText("days of cover");
  await expect(window).toContainText("Restock now");
  await tabs.nth(3).click();
  await expect(window.getByRole("heading", { name: "Visitor journeys" })).toBeVisible();
  await expect(window.getByRole("heading", { name: "Sessions by device" })).toBeVisible();
  await expect(window).toContainText("Mobile");
  await tabs.nth(4).click();
  await expect(window.getByRole("heading", { name: "Recommendations" })).toBeVisible();
  await expect(window.getByRole("heading", { name: "MCP connection" })).toBeVisible();
  await expect(window).toContainText("Read-only access to your store");
});

test("only green, amber and red are used as colours; blue and purple are gone", async ({ page }) => {
  await page.goto("/");
  const tokens = await page.locator("main").evaluate((el) => Object.fromEntries(["--lp-green", "--lp-blue", "--lp-purple", "--lp-amber", "--lp-red"].map((k) => [k, getComputedStyle(el).getPropertyValue(k).trim()])));
  expect(tokens).toEqual({ "--lp-green": "#22c55e", "--lp-blue": "", "--lp-purple": "", "--lp-amber": "#f5b544", "--lp-red": "#f87171" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  // The Sample data pill is a neutral slate pill: slate border, slate text, no tint.
  const pill = page.locator("#top .lp-pill-sample");
  await expect(pill).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(pill).toHaveCSS("color", "rgba(241, 247, 254, 0.71)");
  await expect(pill).toHaveCSS("border-top-color", "rgba(214, 235, 253, 0.19)");
  await expect(page.locator("#product .lp-chip[data-tone='green']").first()).toHaveCSS("color", "rgb(34, 197, 94)");
  await expect(page.locator("#product .lp-chip[data-tone='amber']").first()).toHaveCSS("color", "rgb(245, 181, 68)");
  // No element on the landing page paints a blue or purple hue.
  const tinted = await page.evaluate(() => {
    const hue = (c: string) => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)/); if (!m) return null; const [r, g, b] = [+m[1], +m[2], +m[3]].map((v) => v / 255); const max = Math.max(r, g, b), min = Math.min(r, g, b); if (max - min < 0.25 || max < 0.35) return null; const d = max - min; const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; return ((h * 60) + 360) % 360; };
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor"] as const) { const h = hue(cs[prop]); if (h !== null && h > 190 && h < 330) bad.push(`${el.className} ${prop} ${cs[prop]}`); }
    }
    return bad;
  });
  expect(tinted).toEqual([]);
});

test("every section starts on the same left edge: 80rem container, 24px sides", async ({ page, isMobile }) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 800 } : { width: 1440, height: 900 });
  await page.goto("/");
  const edge = isMobile ? 24 : 104;
  const firstContent = async (selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    return Math.round(box!.x);
  };
  for (const [name, selector] of [
    ["hero", "#top .lp-hero-copy h1"],
    ["explainer", "#product .lp-explainer-grid"],
    ["mcp", "#mcp .lp-mcp-grid"],
    ["demo", "#demo .lp-appwindow"],
    ["trio", "#outcomes .lp-trio-grid"],
    ["pricing plans", "#pricing .lp-plan-grid"],
    ["closing band", "#cta .lp-cta"],
    ["footer links", "#cta .lp-footer-grid"],
  ] as const) {
    const x = await firstContent(selector);
    expect(x, name).toBe(edge);
  }
  await page.goto("/");
  // Containers themselves: the FAQ, the strip, pricing and the footer use the same 80rem box.
  for (const selector of ["#faq .lp-container", "#integrations .lp-container", "#pricing .lp-container", "#cta .lp-container"]) {
    const box = await page.locator(selector).first().boundingBox();
    expect(Math.round(box!.x), selector).toBe(isMobile ? 0 : 80);
    expect(Math.round(box!.width), selector).toBe(isMobile ? 375 : 1280);
  }
});
