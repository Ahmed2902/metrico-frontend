import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Tracking, Reports, Brain, Connections and Settings in the new look: checked on demo data, light and dark. */
const PAGES = ["/app/tracking", "/app/tracking?tab=attribution", "/app/reports", "/app/brain", "/app/integrations", "/app/integrations?tab=ai", "/app/settings", "/app/settings?tab=billing"];

for (const theme of ["light", "dark"]) test(`no page scrolls sideways, on a phone or a desktop (${theme})`, async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript((t) => localStorage.setItem("stride-workspace-theme-v2", t), theme);
  await setupApproved(page, {});
  for (const width of [375, 1440]) for (const url of PAGES) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${url} at ${width}` }).toBeLessThanOrEqual(0);
  }
});

test("on a phone the open tab is brought into view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await setupApproved(page, {});
  await page.goto("/app/settings?tab=billing");
  const tab = page.locator(".mx-tabnav [aria-current='page']");
  await expect(tab).toHaveText("Billing");
  await expect.poll(async () => { const b = await tab.boundingBox(); return !!b && b.x >= 0 && b.x + b.width <= 375; }).toBe(true);
});

test("titles share one font across the workspace", async ({ page }) => {
  await setupApproved(page, {});
  for (const url of ["/app/integrations", "/app/settings", "/app/reports"]) {
    await page.goto(url);
    await expect(page.locator("h1").first()).toHaveCSS("font-family", /^publicSans/);
  }
});
