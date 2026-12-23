import { expect, test } from "@playwright/test";

/* The free calculator is public: no sign-in, no API, and nothing typed leaves the browser. */
const PAGES = [
  { path: "/profit-calculator", lang: "en", dir: "ltr", price: "Selling price", cost: "Product cost", courier: "Courier fee", other: "/ar/profit-calculator" },
  { path: "/ar/profit-calculator", lang: "ar", dir: "rtl", price: "سعر البيع", cost: "تكلفة المنتج", courier: "مصاريف شركة الشحن", other: "/profit-calculator" },
] as const;

for (const p of PAGES) test(`${p.lang}: the example is labelled, the result follows what is typed, and nothing is sent`, async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET" || /[?&=]777(\D|$)/.test(r.url())) sent.push(`${r.method()} ${r.url()}`); });
  await page.goto(p.path);
  const main = page.locator("main");
  await expect(main).toHaveAttribute("lang", p.lang);
  expect(await main.evaluate((e) => getComputedStyle(e).direction)).toBe(p.dir);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const result = page.getByTestId("calculator-result");
  await expect(page.getByTestId("example-note")).toBeVisible();
  await expect(result.locator('[data-key="platform"] dd')).toHaveText("2.39×");
  await expect(result.locator('[data-key="break-even"] dd')).toHaveText("1.91×");
  await expect(result.locator('[data-key="per-placed"] dd')).toHaveText("EGP 251");
  await page.getByLabel(p.price, { exact: true }).fill("777");
  await expect(page.getByTestId("example-note")).toHaveCount(0);
  await expect(result.locator('[data-key="per-placed"] dd')).toHaveText("EGP 393");
  // An empty cost is named, never counted as 0 in silence; an empty price gives no result.
  await page.getByLabel(p.courier, { exact: true }).fill("");
  await expect(page.getByTestId("not-counted")).toContainText(p.courier);
  await page.getByLabel(p.price, { exact: true }).fill("");
  await expect(page.getByTestId("calculator-missing")).toContainText(p.price);
  await expect(result.locator("dl")).toHaveCount(0);
  expect(sent.filter((u) => !/sentry|ingest|_next/.test(u))).toEqual([]);
});

for (const p of PAGES) test(`${p.lang}: fits the screen, installs from the App Store and links to the other language`, async ({ page }) => {
  await page.goto(p.path);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const install = page.locator("main .mp-cta a");
  await expect(install).toHaveAttribute("href", /^https:\/\/apps\.shopify\.com\//);
  await expect(page.locator(`link[rel="alternate"][hreflang="${p.lang === "ar" ? "en" : "ar"}"]`)).toHaveAttribute("href", new RegExp(`${p.other}$`));
  await page.locator("a.mp-lang").first().click();
  await expect(page).toHaveURL(new RegExp(`${p.other}$`));
  await expect(page.getByTestId("profit-calculator")).toBeVisible();
});

test("a product with no margin says so instead of giving a ROAS", async ({ page }) => {
  await page.goto("/profit-calculator");
  await page.getByLabel("Selling price", { exact: true }).fill("250");
  await expect(page.locator('[data-key="platform"] dd')).toHaveText("None");
  await expect(page.getByText(/no margin to pay for ads/)).toBeVisible();
  await expect(page.locator('[data-key="per-delivered"] dd')).toHaveAttribute("data-negative", "true");
});
