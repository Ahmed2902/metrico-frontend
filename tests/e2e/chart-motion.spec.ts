import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Charts draw themselves in and dim the other bars when you point at one. Nothing moves when motion is reduced. */
const animation = (loc: import("@playwright/test").Locator) => loc.evaluate((el) => getComputedStyle(el).animationName);

test("chart bars grow from the baseline and dim when you point at one; the data stays the same", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  const bars = page.locator("rect.mx-bar[data-layer='current']");
  await expect(bars.first()).toBeVisible();
  expect(await animation(bars.first())).toBe("mx-bar-grow");
  const count = await bars.count();
  expect(count).toBeGreaterThan(10);
  const chart = page.locator(".mx-compare-svg").first();
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(chart.locator("rect.mx-bar[data-dim]").first()).toBeAttached();
  expect(await chart.locator("rect.mx-bar[data-layer='current']:not([data-dim])").count()).toBe(1);
  await page.mouse.move(0, 0);
  await expect(chart.locator("rect.mx-bar[data-dim]")).toHaveCount(0);
  expect(await bars.count()).toBe(count);
});

test("a trend line wipes in, and with reduced motion nothing wipes or grows", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/finance?tab=economics");
  const reveal = page.locator(".mx-reveal").first();
  await expect(reveal).toBeAttached();
  expect(await animation(reveal)).toBe("mx-reveal");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator(".mx-reveal").first()).toBeAttached();
  expect(await animation(page.locator(".mx-reveal").first())).toBe("none");
});
