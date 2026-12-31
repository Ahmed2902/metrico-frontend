import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parseShopifyListing } from "../../src/shared/config/shopify-listing.mjs";

test("every install button goes to the Shopify App Store listing and opens in the same tab", async ({ page, request }) => {
  // The listing is hard-coded as the default; a deployment may override it with NEXT_PUBLIC_SHOPIFY_APP_STORE_URL.
  const listing = parseShopifyListing(process.env.NEXT_PUBLIC_SHOPIFY_APP_STORE_URL) ?? "https://apps.shopify.com/metrico";
  for (const path of ["/", "/privacy", "/contact"]) {
    await page.goto(path);
    const links = page.getByRole("link", { name: /Install on Shopify/i });
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", listing);
      await expect(link).toHaveAttribute("target", "_top");
    }
  }
  await page.route("https://apps.shopify.com/**", route => route.fulfill({ contentType: "text/html", body: "<h1>Shopify listing test destination</h1>" }));
  await page.goto("/");
  await page.getByRole("link", { name: "Install on Shopify", exact: true }).first().click();
  await expect(page).toHaveURL(listing);
  await expect(page.getByRole("heading", { name: "Shopify listing test destination" })).toBeVisible();
  // /install forwards to the same listing.
  const forward = await request.get("/install", { maxRedirects: 0 });
  expect(forward.status()).toBe(307);
  expect(forward.headers()["location"]).toBe(listing);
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

test("the sitemap, llms.txt and footer list only the home page, the free tools and guides, the Arabic page and the legal pages", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const gone of ["/pricing", "/features", "/guides", "/glossary", "/tools", "/integrations", "/use-cases", "/compare", "/docs", "/changelog"]) expect(sitemap, gone).not.toContain(`${gone}<`);
  expect(sitemap).toContain("/privacy<");
  expect(sitemap).not.toContain("/install<");
  expect((await request.get("/feed.xml", { maxRedirects: 0 })).status()).toBe(308);
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).not.toMatch(/\/(guides|glossary|tools|features|use-cases|compare)\b/);
  await page.goto("/");
  const links = await page.locator("footer.lp-footer a").evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  // The footer install button goes to the App Store listing; every other link is a section of this page, a free tool or guide, the Arabic page or a legal page.
  for (const href of links.filter((link) => link !== "https://apps.shopify.com/metrico" && !String(link).startsWith("https://apps.shopify.com/"))) expect(href, String(href)).toMatch(/^(\/#(product|mcp|demo|pricing|faq)|\/(security|data-processing|subprocessors|data-deletion|responsible-disclosure|accessibility|contact|privacy|terms|cookies|refund-policy|ar|profit-calculator|break-even-roas-calculator|refused-parcel-cost-calculator|reorder-point-calculator|roas-vs-shopify-sales|cash-on-delivery-profit)|\/)$/);
  // Every free tool and guide is reachable from the home page, so search engines find them.
  for (const path of ["/ar", "/profit-calculator", "/break-even-roas-calculator", "/refused-parcel-cost-calculator", "/reorder-point-calculator", "/roas-vs-shopify-sales", "/cash-on-delivery-profit"]) {
    expect(links, path).toContain(path);
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(200);
  }
});

test("pricing: a centred heading and two equal white cards, with the plans from the app", async ({ page, isMobile }, testInfo) => {
  await page.setViewportSize(isMobile ? { width: 375, height: 800 } : { width: 1440, height: 900 });
  await page.goto("/#pricing");
  const section = page.locator("#pricing");
  const heading = section.getByRole("heading", { level: 2, name: "Two plans. That’s it.", exact: true });
  await expect(heading).toBeVisible();
  expect(await heading.evaluate((el) => getComputedStyle(el).textAlign)).toBe("center");
  await expect(section).toContainText("Pick a plan. Shopify handles app billing.");
  await expect(section).toContainText("Eligible stores get a 14-day trial of their selected plan, confirmed by Shopify.");
  const cards = section.locator(".lp-plan");
  await expect(cards).toHaveCount(2);
  await expect(section.getByText(/enterprise/i)).toHaveCount(0);
  // White cards on soft grey.
  await expect(section).toHaveCSS("background-color", "rgb(245, 245, 247)");
  for (const card of await cards.all()) await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
  // Name, big price with USD / 30 days (never per month), key line, checklist with green check icons, install button.
  await expect(cards.nth(0).getByRole("heading", { name: "Essentials", exact: true })).toBeVisible();
  await expect(cards.nth(0).getByText("$34.99", { exact: true })).toBeVisible();
  await expect(cards.nth(1).getByText("$49.99", { exact: true })).toBeVisible();
  await expect(section.getByText("USD / 30 days", { exact: true })).toHaveCount(2);
  await expect(section).not.toContainText(/\/ ?mo(nth)?\b/i);
  await expect(cards.nth(0).locator(".lp-plan-key")).toHaveText("3 team seats · 10 top recommendations");
  await expect(cards.nth(1).locator(".lp-plan-key")).toHaveText("10 team seats · 50 top recommendations");
  const icon = cards.nth(0).locator(".lp-plan-list svg").first();
  await expect(icon).toHaveCSS("color", "rgb(23, 122, 60)");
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

test("the page opens with what the merchant keeps, an install button and a way to the demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Know what you keep.", exact: true })).toBeVisible();
  const hero = page.locator("#top");
  await expect(hero.getByText(/one honest profit number/)).toBeVisible();
  await expect(hero.getByRole("link", { name: "Install on Shopify", exact: true })).toHaveClass(/lp-btn-primary/);
  await expect(hero.getByRole("link", { name: "See the demo", exact: false })).toHaveAttribute("href", "/#demo");
  await expect(page.locator("#outcomes").getByText(/never changes your campaigns/i)).toBeVisible();
  await expect(page.getByText(/historical decision intelligence|confidence score/i)).toHaveCount(0);
});

test("the home page is light with two black sections, and names all seven tools without a Beta tag", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main").first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  for (const id of ["product", "mcp"]) await expect(page.locator(`#${id}`)).toHaveCSS("background-color", "rgb(0, 0, 0)");
  const tile = page.locator("#integrations");
  for (const name of ["Shopify", "Meta Ads", "TikTok Ads", "Google Ads", "Bosta", "Paymob", "Kashier"]) await expect(tile.getByText(name, { exact: true })).toBeVisible();
  // Every name has its own mark beside it.
  await expect(tile.locator("img")).toHaveCount(7);
  for (const name of ["Bosta", "Paymob", "Kashier"]) await expect(tile.locator("li", { hasText: name }).locator("img")).toHaveAttribute("src", new RegExp(`${name.toLowerCase()}\\.svg`));
  await expect(tile).not.toContainText("Beta");
  await expect(tile.getByRole("link")).toHaveCount(0);
  await expect(tile).toContainText("Purchases sent to TikTok and Meta");
});

test("the money story says real amounts first and the share last, and the amounts add up", async ({ page }) => {
  await page.goto("/");
  const story = page.locator("#product");
  await expect(story.getByRole("heading", { level: 2, name: "Follow the money.", exact: true })).toBeVisible();
  const number = async (term: string) => Number((await story.locator(".hp-story > div", { hasText: term }).locator("dd").innerText()).replace(/[^0-9]/g, ""));
  const sold = await number("You sold"), kept = await number("You kept");
  const costs = await story.locator(".hp-story-cost dd").allInnerTexts();
  expect(costs).toHaveLength(4);
  for (const cost of costs) expect(cost).toMatch(/^−[\d,]+$/);
  expect(sold - costs.reduce((sum, c) => sum + Number(c.replace(/[^0-9]/g, "")), 0)).toBe(kept);
  // Both big amounts name their currency, and the percentage is said in words, after them.
  await expect(story.locator(".hp-story-big dd")).toHaveText([/^EGP\s206,915$/, /^EGP\s24,837$/]);
  await expect(story.locator(".hp-share p")).toHaveText("That’s 12% of what you sold.");
  expect(Math.round((kept / sold) * 1000) / 10).toBe(12);
  expect((await story.locator(".hp-share").boundingBox())!.y).toBeGreaterThan((await story.locator(".hp-story-kept dd").boundingBox())!.y);
  await expect(story.getByRole("figure")).toContainText("Sample data");
  await expect(story).toContainText("If a cost is missing, it says Unknown. Never zero.");
});

test("landing claims only what is real: no Beta, no Unverified, no invented proof, samples are labelled", async ({ page }) => {
  await page.goto("/");
  const body = await page.locator("main").innerText();
  // Nothing says verified, unverified, guaranteed or reconciled automatically, and nothing says Beta.
  expect(body).not.toMatch(/verified/i);
  expect(body).not.toMatch(/\bbeta\b/i);
  expect(body).not.toMatch(/at least/i);
  expect(body).not.toMatch(/automatic(ally)? reconcil|reconciliation/i);
  expect(body).not.toMatch(/guaranteed? (profit|revenue|roas|results)/i);
  expect(body).not.toMatch(/cohort/i);
  expect(body).not.toMatch(/trusted by|testimonial|★|rated \d|\d+\s*\+?\s*(merchants|brands|stores) (use|trust)/i);
  // Purchase sharing is TikTok and Meta only, never Google.
  expect(body).not.toMatch(/purchases? (are |is )?sent to[^.]*google/i);
  // Every picture of the app and every drawn panel is named as sample data, and each section that has them says so in sight.
  for (const figure of await page.locator("main figure").all()) await expect(figure).toHaveAttribute("aria-label", /shown with sample data$/);
  for (const id of ["top", "product", "outcomes", "mcp", "demo"]) await expect(page.locator(`#${id}`).getByText(/sample data/i).first()).toBeVisible();
  // The FAQ answers the courier and gateway question in the agreed words.
  const faq = page.locator("#faq");
  await expect(faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true })).toBeVisible();
  await faq.getByText("Which couriers and payment gateways work with Metrico?", { exact: true }).click();
  await expect(faq).toContainText("Bosta, Paymob and Kashier are available to every store.");
  await expect(faq).toContainText("Payments are matched to Shopify orders by exact order number only.");
  await expect(faq).not.toContainText(/beta|unverified/i);
});

test("the hero shows the real app Home screen on a laptop, labelled as sample data", async ({ page }) => {
  await page.goto("/");
  const app = page.locator("#top").getByRole("figure", { name: "The Metrico Home screen, shown with sample data" });
  await expect(app.getByText("Sample data", { exact: true })).toBeVisible();
  const image = app.getByRole("img", { name: /Home screen/ });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  // One picture of the app, under the words, and nothing heavy: no video, no canvas.
  await expect(page.locator("#top img")).toHaveCount(1);
  await expect(page.locator("#top").locator("video, canvas")).toHaveCount(0);
  const copy = (await page.locator(".hp-hero-copy").boundingBox())!;
  expect((await app.boundingBox())!.y).toBeGreaterThan(copy.y + copy.height - 1);
});

test("the primary button is a solid blue pill, big enough to tap", async ({ page }) => {
  await page.goto("/");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await expect(install).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(install).toHaveCSS("background-color", "rgb(37, 99, 235)");
  for (const link of await page.locator("#top a").all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("the primary button darkens on hover and keeps a visible focus ring", async ({ page, isMobile }) => {
  test.skip(isMobile, "hover is a desktop behaviour");
  await page.goto("/");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await install.hover();
  await expect(install).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(install).toHaveCSS("background-color", "rgb(29, 79, 208)");
  await page.mouse.move(0, 0);
  await install.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await install.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
});

test("every public page has the shared nav and footer; the home page is light and the others are dark", async ({ page }) => {
  test.setTimeout(120_000);
  for (const path of ["/", "/privacy", "/contact", "/security", "/definitely-not-a-page"]) {
    await page.goto(path);
    await expect(page.locator("main").first(), path).toHaveCSS("background-color", path === "/" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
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
    await expect(marks).toHaveCount(7);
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
  for (const id of ["top", "product", "outcomes", "integrations", "mcp", "demo", "pricing", "faq", "cta"]) await expect(page.locator(`#${id}`)).toHaveCount(1);
  const schemas = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));
  const software = schemas.find((x) => x["@type"] === "SoftwareApplication");
  const features = (software.featureList as string[]).join(" | ");
  expect(features).toMatch(/Meta Ads, TikTok Ads and Google Ads\b/);
  expect(features).not.toMatch(/beta|unverified/i);
  expect(features).toMatch(/Purchases sent to TikTok and Meta/);
  expect(features).toMatch(/Read-only MCP access for AI assistants/);
  expect(features).toMatch(/Bosta courier cash/);
  expect(features).toMatch(/Paymob and Kashier gateway cash matched to Shopify orders by exact order number/);
  expect(features).not.toMatch(/cohort|google[^|]*purchase|\bbeta\b[^|]*(bosta|paymob|kashier)|(bosta|paymob|kashier)[^|]*\(beta/i);
  expect(schemas.find((x) => x["@type"] === "Organization")).toBeDefined();
});

test("keyboard focus is visible on the landing, and reduced motion shows everything", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#faq")).toBeVisible();
  for (const el of await page.locator("[data-reveal]").all()) await expect(el).toHaveCSS("opacity", "1");
  const install = page.locator("#top").getByRole("link", { name: "Install on Shopify", exact: true });
  await install.focus();
  expect(await install.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
  expect(await install.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
});

test("commercial and install paths keep canonical launch plans", async ({ page, request }) => {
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

  // Signing up is done in Shopify: /signup leads to /install, which leads to the App Store listing. No account form here.
  const signup = await request.get("/signup", { maxRedirects: 0 });
  expect(signup.status()).toBe(307);
  expect(signup.headers()["location"]).toBe("/install");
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
  // Big, tight headlines: a phone gets them smaller, and they are centred on both.
  const h1 = page.locator("#top h1"), h2 = page.locator("#outcomes h2").first();
  expect(await px(h1, "font-size")).toBeGreaterThanOrEqual(isMobile ? 50 : 100);
  expect(await px(h2, "font-size")).toBe(isMobile ? 42 : 72);
  for (const h of [h1, h2]) expect(await h.evaluate((el) => getComputedStyle(el).textAlign)).toBe("center");
  // Section rhythm: 112px from 768px, 72px on phones, and no lines between sections: the background changes instead.
  const features = page.locator("#outcomes");
  expect(await px(features, "padding-top")).toBe(isMobile ? 72 : 112);
  expect(await px(features, "border-top-width")).toBe(0);
  // Container: 80rem, 24px sides.
  const box = await page.locator("#outcomes .lp-container").boundingBox();
  expect(box!.width).toBe(isMobile ? 375 : 1280);
  expect(await px(page.locator("#outcomes .lp-container"), "padding-left")).toBe(24);
  // Header: 56px and a line, sticky; clear at the top, blurred fill once the page scrolls.
  const header = page.locator("header.lp-nav");
  expect((await header.boundingBox())!.height).toBe(57);
  expect(await header.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  const fill = () => header.evaluate((el) => parseFloat(getComputedStyle(el, "::before").opacity));
  expect(await fill()).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(fill).toBe(1);
  expect(await header.evaluate((el) => getComputedStyle(el, "::before").backdropFilter)).toContain("blur(12px)");
});

test("the public site loads its own fonts, with no third-party font host", async ({ page }) => {
  const hosts = new Set<string>();
  page.on("request", (r) => { if (/\.(woff2?|ttf|otf)(\?|$)/.test(r.url())) hosts.add(new URL(r.url()).host); });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const families = await page.evaluate(() => Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family));
  expect(families.join(" ")).toMatch(/productSans/i);
  expect([...hosts].every((h) => h === new URL(page.url()).host)).toBe(true);
});

/* ---- Landing flow: hero, money story, highlights, assistant, demo window, phones, pricing, FAQ, closing band ---- */

test("the landing follows one flow, in order", async ({ page }) => {
  await page.goto("/");
  const ids = ["top", "product", "outcomes", "mcp", "demo", "pricing", "faq", "cta"];
  let last = -1;
  for (const id of ids) {
    const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(top, id).toBeGreaterThan(last);
    last = top;
  }
});

test("the highlights: six tiles, each with one idea, and the pictures load", async ({ page, isMobile }) => {
  await page.goto("/");
  const section = page.locator("#outcomes");
  await expect(section.getByRole("heading", { level: 2, name: "Get the highlights.", exact: true })).toBeVisible();
  await expect(section.getByRole("heading", { level: 3 })).toHaveText(["Every ad account. One honest answer.", "Delivered. Or not.", "Works with what you use.", "Profit, day by day.", "Know what to do next.", "Your best sellers, by real sales."]);
  await expect(section.getByRole("link")).toHaveCount(0);
  for (const shot of await section.locator(".hp-shot img").all()) {
    await shot.scrollIntoViewIfNeeded();
    await expect.poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(shot).toHaveAttribute("alt", /\S/);
  }
  // Tiles stand side by side on a desktop and in one column on a phone.
  const lefts = await section.locator(".hp-tile").evaluateAll((all) => new Set(all.map((el) => Math.round(el.getBoundingClientRect().left))).size);
  expect(lefts === 1).toBe(isMobile);
});

test("just ask: four merchant questions, each with its own answer from a real read-only tool", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const mcp = page.locator("#mcp");
  await expect(mcp.getByRole("heading", { level: 2, name: "Just ask.", exact: true })).toBeVisible();
  await expect(mcp).toContainText("Connect Claude, ChatGPT or any MCP client to your store. It can read your numbers and never change them.");
  // Connecting is done in the dashboard, so none of it is here: no link, no address, no copy control. No trademark logos either.
  await expect(mcp.locator("a, img")).toHaveCount(0);
  expect(await mcp.innerText()).not.toMatch(/https?:\/\/|\/mcp\b|Copy/);
  const answer = mcp.getByRole("figure", { name: /Your assistant/ });
  await expect(answer.getByText("Sample data", { exact: true })).toBeVisible();
  // The first answer is there without a click, with the same amounts as the money story.
  for (const text of ["metrico_get_money_summary", "EGP 206,915", "−79,432", "−80,451", "−7,815", "−14,380", "EGP 24,837", "That’s 12%"]) await expect(answer).toContainText(text);
  for (const [question, tool, says] of [
    ["Which campaign should I look at first?", "metrico_get_ads", "got no orders"],
    ["What did returned parcels cost me?", "metrico_get_returns", "for 41 parcels that came back out of 388"],
    ["What will I run out of first?", "metrico_get_inventory", "gone in about a day"],
  ] as const) {
    const tab = mcp.getByRole("tab", { name: question, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(mcp.getByRole("tabpanel", { name: question })).toContainText(tool);
    await expect(mcp.getByRole("tabpanel")).toContainText(says);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  // Arrow keys move between questions and wrap around.
  await page.keyboard.press("ArrowDown");
  await expect(mcp.getByRole("tab").first()).toBeFocused();
  await expect(answer).toContainText("EGP 24,837");
  // Every parcel is drawn, and the ones that came back stand out.
  await mcp.getByRole("tab", { name: /returned parcels/ }).click();
  await expect(mcp.locator(".hp-ask-parcels i")).toHaveCount(388);
  await expect(mcp.locator(".hp-ask-parcels i[data-back]")).toHaveCount(41);
});

test("the phones: three real screens on a desktop, one on a phone, and nothing pushes the page sideways", async ({ page, isMobile }) => {
  await page.goto("/");
  const phones = page.locator(".hp-phones figure");
  await expect(phones).toHaveCount(3);
  await expect(phones.filter({ visible: true })).toHaveCount(isMobile ? 1 : 3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the demo is the real app, captured: a tour of Money, Ads, Stock, Delivery and Visitors with sample data labelled once", async ({ page, isMobile }) => {
  await page.goto("/");
  const demo = page.locator("#demo");
  await expect(demo.getByRole("heading", { level: 2, name: "See it with a sample store", exact: true })).toBeVisible();
  await expect(demo.getByRole("link")).toHaveCount(0);
  const window = demo.getByRole("figure", { name: /Metrico, shown with sample data/ });
  await expect(window.getByText("Sample data", { exact: true })).toHaveCount(1);
  const tabs = window.getByRole("tablist").getByRole("tab");
  await expect(tabs).toHaveText(["Money", "Ads", "Stock", "Delivery", "Visitors"]);
  // Pictures of the real app (sidebar, top bar, page header), not drawn cards, and loaded.
  const shots = window.locator(".lp-shot img");
  await expect(shots).toHaveCount(5);
  await window.scrollIntoViewIfNeeded();
  const first = shots.first();
  await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { timeout: 15_000 }).toBe(true);
  await expect(first).toHaveAttribute("alt", /Money screen/);
  expect(await first.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(isMobile ? /money-mobile\.webp$/ : /money-desktop\.webp$/);
  // Clicking a tab jumps to it and stops the tour; arrow keys, Home and End move between tabs.
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(window.locator(".lp-shot[data-active] img")).toHaveAttribute("alt", /Ads screen/);
  await expect(window.getByRole("button", { name: "Play tour" })).toBeVisible();
  await tabs.nth(1).focus();
  await page.keyboard.press("End");
  await expect(tabs.nth(4)).toHaveAttribute("aria-selected", "true");
  await expect(window.locator(".lp-shot[data-active] img")).toHaveAttribute("alt", /Tracking screen/);
  await page.keyboard.press("Home");
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
  // No Unverified, no At least, no Beta label anywhere in the window.
  const text = await window.innerText();
  expect(text).not.toMatch(/unverified|at least|beta/i);
});

test("the demo tour advances by itself while on screen, and stands still on the first tab under reduced motion", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  const window = page.locator("#demo .lp-appwindow");
  await window.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await expect(window.getByRole("tab", { name: "Money" })).toHaveAttribute("aria-selected", "true");
  await expect(window.getByRole("tab", { name: "Ads" })).toHaveAttribute("aria-selected", "true", { timeout: 12_000 });
  // Hovering pauses it.
  await window.hover();
  await page.waitForTimeout(7000);
  await expect(window.getByRole("tab", { name: "Ads" })).toHaveAttribute("aria-selected", "true");
  const calm = await browser.newContext({ reducedMotion: "reduce" });
  const still = await calm.newPage();
  await still.goto("/");
  await still.locator("#demo .lp-appwindow").scrollIntoViewIfNeeded();
  await still.waitForTimeout(7000);
  await expect(still.getByRole("tab", { name: "Money" })).toHaveAttribute("aria-selected", "true");
  await expect(still.getByRole("button", { name: /tour/ })).toHaveCount(0);
  await calm.close();
});

test("the page is lit in blue and orange, and nothing on it is purple", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const tinted = await page.evaluate(() => {
    const hue = (c: string) => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)/); if (!m) return null; const [r, g, b] = [+m[1]!, +m[2]!, +m[3]!].map((v) => v / 255) as [number, number, number]; const max = Math.max(r, g, b), min = Math.min(r, g, b); if (max - min < 0.25 || max < 0.35) return null; const d = max - min; return (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; };
    const bad: string[] = [];
    for (const el of Array.from(document.querySelectorAll("main *"))) {
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor"] as const) { const h = hue(cs[prop]); if (h !== null && h > 235 && h < 330) bad.push(`${el.className} ${prop} ${cs[prop]}`); }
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
    ["highlights", "#outcomes .hp-tiles"],
    ["assistant", "#mcp .hp-ask-grid"],
    ["demo", "#demo .lp-appwindow"],
    ["closing band", "#cta .lp-cta"],
    ["footer links", "#cta .lp-footer-grid"],
  ] as const) {
    const x = await firstContent(selector);
    expect(x, name).toBe(edge);
  }
  await page.goto("/");
  // Containers themselves: the FAQ, the strip, pricing and the footer use the same 80rem box.
  for (const selector of ["#faq .lp-container", "#product .lp-container", "#pricing .lp-container", "#cta .lp-container"]) {
    const box = await page.locator(selector).first().boundingBox();
    expect(Math.round(box!.x), selector).toBe(isMobile ? 0 : 80);
    expect(Math.round(box!.width), selector).toBe(isMobile ? 375 : 1280);
  }
});
