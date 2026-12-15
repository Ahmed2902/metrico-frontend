import { expect, test } from "@playwright/test";

test("unknown public links return an unindexed branded 404 with a useful recovery route", async ({ page }) => {
  const response = await page.goto("/metrico-page-that-does-not-exist");
  expect(response?.status()).toBe(404);
  // Next injects noindex for not-found responses alongside inherited root metadata.
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  const recovery = page.getByRole("region", { name: "Page recovery" });
  await expect(recovery.getByRole("heading", { level: 1 })).toHaveText("Let’s get you back on track.");
  await expect(recovery.getByRole("link", { name: "Return home" })).toHaveAttribute("href", "/");
  await expect(recovery.getByRole("link", { name: "Contact Metrico" })).toHaveAttribute("href", "/contact");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await recovery.getByRole("link", { name: "See the product" }).click();
  await expect(page).toHaveURL(/\/#product$/);
  await expect(page.locator("#product")).toBeVisible();
});

test("unknown paths retain 404 status and keyboard-operable home recovery", async ({ page }) => {
  const response = await page.goto("/no-such-metrico-page/deeper");
  expect(response?.status()).toBe(404);
  const home = page.getByRole("region", { name: "Page recovery" }).getByRole("link", { name: "Return home" });
  await home.focus();
  await expect(home).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("http://127.0.0.1:3000/");
  await expect(page).toHaveTitle(/Metrico/);
});
