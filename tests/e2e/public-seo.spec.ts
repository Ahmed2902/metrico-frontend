import { expect, test } from "@playwright/test";

const publicRoutes = [
  "/features",
  "/integrations",
  "/use-cases",
  "/compare",
  "/guides",
  "/glossary",
  "/pricing",
  "/faq",
  "/product/product-ad-intelligence",
  "/integrations/meta-ads",
  "/use-cases/inventory-aware-ad-spend",
  "/guides/shopify-ad-analytics",
  "/glossary/roas",
];

test.describe("public SEO surfaces", () => {
  for (const route of publicRoutes) {
    test(`${route} is indexable and has one h1`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.ok()).toBeTruthy();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute("content", /noindex/i);
      const canonical = page.locator('link[rel="canonical"]');
      await expect(canonical).toHaveCount(1);
      await expect(canonical).toHaveAttribute("href", new RegExp(`${route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`));
    });
  }

  test("sitemap exposes commercial and knowledge routes", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.ok()).toBeTruthy();
    const xml = await response.text();
    expect(xml).toContain("/product/product-ad-intelligence");
    expect(xml).toContain("/integrations/google-ads");
    expect(xml).toContain("/guides/shopify-ad-analytics");
    expect(xml).toContain("/glossary/roas");
    expect(xml).toContain("/pricing");
    expect(xml).toContain("/faq");
  });

  test("robots and llms discovery endpoints are public", async ({ request }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBeTruthy();
    expect(await robots.text()).toContain("OAI-SearchBot");

    const llms = await request.get("/llms.txt");
    expect(llms.ok()).toBeTruthy();
    const text = await llms.text();
    expect(text).toContain("# Stride");
    expect(text).toContain("/guides");
    expect(text).toContain("/security");
  });
});
