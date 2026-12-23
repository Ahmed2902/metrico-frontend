import { expect, test } from "@playwright/test";

test("the Arabic page is right to left, fits the screen, and its example adds up and is labelled", async ({ page }) => {
  await page.goto("/ar");
  const main = page.locator("main");
  await expect(main).toHaveAttribute("lang", "ar");
  expect(await main.evaluate((e) => getComputedStyle(e).direction)).toBe("rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const example = page.getByTestId("arabic-example");
  await expect(example).toContainText("مثال توضيحي");
  const amounts = (await example.locator("td").allTextContents()).map((t) => Number(t.replace(/[^\d−]/g, "").replace("−", "-")));
  expect(amounts.slice(0, -1).reduce((a, b) => a + b, 0)).toBe(amounts.at(-1));
});

test("the Arabic page says what is limited, and every install button goes to the App Store", async ({ page }) => {
  await page.goto("/ar");
  const body = page.locator("main");
  await expect(body).toContainText("Google Ads");
  await expect(body).not.toContainText(/beta/i);
  await expect(body.locator(".mp-logos img")).toHaveCount(7);
  await expect(body).toContainText("Meta متاحة حاليًا بدعوة");
  await expect(body).toContainText("$34.99");
  await expect(body).toContainText("$49.99");
  await page.getByText("هل واجهة التطبيق بالعربية؟").click();
  await expect(page.getByText("واجهة التطبيق بالإنجليزية حاليًا.", { exact: false })).toBeVisible();
  const installs = await page.getByRole("link", { name: /ثبّت/ }).evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(installs.length).toBeGreaterThanOrEqual(3);
  for (const href of installs) expect(href).toMatch(/^https:\/\/apps\.shopify\.com\//);
  await page.getByRole("link", { name: "جرّب حاسبة الربح مجانًا" }).click();
  await expect(page).toHaveURL(/\/ar\/profit-calculator$/);
});
