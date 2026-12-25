import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { cashOn } from "./helpers/cash-fixture";

/* On a phone no page is wider than the screen: tables scroll inside their own box and nothing hidden for screen readers sticks out. */
const PAGES = ["/app", "/app/business?tab=products", "/app/business?tab=delivery", "/app/finance", "/app/finance?tab=entries", "/app/finance?tab=cash", "/app/finance?tab=costs", "/app/finance?tab=economics", "/app/ads", "/app/advisor", "/app/settings?tab=costs"];

test("no page scrolls sideways at 375px", async ({ page }) => {
  test.setTimeout(180_000);
  await setupApproved(page, cashOn);
  await page.setViewportSize({ width: 375, height: 800 });
  for (const url of PAGES) {
    await page.goto(url);
    await page.waitForTimeout(1500);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, url).toBeLessThanOrEqual(375);
  }
});
