import { expect, test } from "@playwright/test";

const CALCULATORS = [
  { slug: "break-even-roas-calculator", main: "3.00×", label: "Average order value" },
  { slug: "refused-parcel-cost-calculator", main: "EGP 11,960", label: "Orders sent each month" },
  { slug: "reorder-point-calculator", main: "49", label: "Units sold in the last 28 days" },
] as const;
const SLUGS = [...CALCULATORS.map((c) => c.slug), "roas-vs-shopify-sales", "cash-on-delivery-profit"];

for (const c of CALCULATORS) test(`${c.slug}: labelled example, an answer, and a needed box that is empty stops it`, async ({ page }) => {
  await page.goto(`/${c.slug}`);
  await expect(page.getByTestId("example-note")).toBeVisible();
  const main = page.getByTestId("calculator-result").locator("[data-main] dd");
  await expect(main).toContainText(c.main);
  await page.getByLabel(c.label, { exact: true }).fill("");
  await expect(page.getByTestId("calculator-missing")).toContainText(c.label);
  await expect(main).toHaveCount(0);
  await page.getByLabel(c.label, { exact: true }).fill("100");
  await expect(main).toBeVisible();
  await expect(page.getByTestId("example-note")).toHaveCount(0);
});

test("every page has one title, fits the screen, links to the other tools and installs from the App Store", async ({ page }) => {
  for (const slug of SLUGS) {
    await page.goto(`/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), slug).toBeLessThanOrEqual(0);
    await expect(page.locator(".mp-cta a")).toHaveAttribute("href", /^https:\/\/apps\.shopify\.com\//);
    const related = await page.locator(".mp-related a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
    expect(related).toHaveLength(5);
    expect(related).not.toContain(`/${slug}`);
  }
});

test("the sitemap lists every tool and guide", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const slug of SLUGS) expect(xml).toContain(`/${slug}<`);
});

test("the Arabic addresses go to the same page in English, for good, and nothing points at them", async ({ page, request }) => {
  for (const [from, to] of [["/ar", "/"], ["/ar/something-else", "/"], ...["profit-calculator", ...SLUGS].map((s) => [`/ar/${s}`, `/${s}`])]) {
    const res = await request.get(from!, { maxRedirects: 0 });
    expect(res.status(), from).toBe(308);
    expect(res.headers()["location"], from).toBe(to);
  }
  for (const file of ["/sitemap.xml", "/llms.txt"]) expect(await (await request.get(file)).text()).not.toMatch(/\/ar[/<)]/);
  for (const path of ["/", "/profit-calculator", "/privacy"]) {
    await page.goto(path);
    await expect(page.locator('a[href^="/ar"], a[hreflang="ar"], link[hreflang]')).toHaveCount(0);
  }
});

test("every public page has the light look: a white page with dark text, and readable small text", async ({ page }) => {
  for (const path of ["/", "/profit-calculator", ...SLUGS.map((s) => `/${s}`), "/privacy", "/terms", "/cookies", "/refund-policy", "/data-processing", "/subprocessors", "/data-deletion", "/security", "/responsible-disclosure", "/accessibility", "/contact", "/no-such-page"]) {
    await page.goto(path);
    const main = page.locator("main");
    await expect(main, path).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(main, path).toHaveCSS("color", "rgb(29, 29, 31)");
    await expect(page.getByRole("heading", { level: 1 }), path).toHaveCSS("color", "rgb(29, 29, 31)");
  }
});
