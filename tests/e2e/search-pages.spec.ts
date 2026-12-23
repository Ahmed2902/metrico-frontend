import { expect, test } from "@playwright/test";

const CALCULATORS = [
  { slug: "break-even-roas-calculator", main: "3.00×", en: "Average order value", ar: "متوسط قيمة الطلب" },
  { slug: "refused-parcel-cost-calculator", main: "EGP 11,960", en: "Orders sent each month", ar: "عدد الطلبات المرسلة شهريًا" },
  { slug: "reorder-point-calculator", main: "49", en: "Units sold in the last 28 days", ar: "القطع المباعة في آخر 28 يومًا" },
] as const;
const SLUGS = [...CALCULATORS.map((c) => c.slug), "roas-vs-shopify-sales", "cash-on-delivery-profit"];

for (const lang of ["en", "ar"] as const) {
  const at = (slug: string) => `${lang === "ar" ? "/ar" : ""}/${slug}`;
  for (const c of CALCULATORS) test(`${lang} ${c.slug}: labelled example, an answer, and a needed box that is empty stops it`, async ({ page }) => {
    await page.goto(at(c.slug));
    await expect(page.getByTestId("example-note")).toBeVisible();
    const main = page.getByTestId("calculator-result").locator("[data-main] dd");
    await expect(main).toContainText(c.main);
    const label = c[lang];
    await page.getByLabel(label, { exact: true }).fill("");
    await expect(page.getByTestId("calculator-missing")).toContainText(label);
    await expect(main).toHaveCount(0);
    await page.getByLabel(label, { exact: true }).fill("100");
    await expect(main).toBeVisible();
    await expect(page.getByTestId("example-note")).toHaveCount(0);
  });

  test(`${lang}: every page has one title, fits the screen, names its other language and installs from the App Store`, async ({ page }) => {
    for (const slug of SLUGS) {
      await page.goto(at(slug));
      await expect(page.locator("main")).toHaveAttribute("lang", lang);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), slug).toBeLessThanOrEqual(0);
      await expect(page.locator(`link[rel="alternate"][hreflang="${lang === "ar" ? "en" : "ar"}"]`)).toHaveAttribute("href", new RegExp(`${lang === "ar" ? "[^r]" : "/ar"}/${slug}$`));
      await expect(page.locator(".mp-cta a")).toHaveAttribute("href", /^https:\/\/apps\.shopify\.com\//);
      // Links to the other tools stay in the same language and leave out this page.
      const related = await page.locator(".mp-related a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
      expect(related).toHaveLength(5);
      expect(related).not.toContain(at(slug));
      for (const href of related) expect(href!.startsWith("/ar/")).toBe(lang === "ar");
    }
  });
}

test("the sitemap lists every page in both languages", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const slug of SLUGS) for (const path of [`/${slug}<`, `/ar/${slug}<`]) expect(xml).toContain(path);
});
