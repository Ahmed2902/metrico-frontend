import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* The Advisor in the new look: what is urgent and what it is worth on top, then one tile per finding with its numbers beside it. */
test.beforeEach(async ({ page }) => { await setupApproved(page, {}); await page.goto("/app/advisor?days=30"); await page.getByLabel("Data shown").selectOption("bosta"); await expect(page.getByTestId("advisor-summary")).toBeVisible(); });

test("the counts come first, high before low", async ({ page }) => {
  await expect(page.getByTestId("advisor-summary").locator(".mx-gauge-legend li")).toHaveText([/High/, /Medium/, /Low/]);
});

test("the page text never runs under the filters, and nothing scrolls sideways", async ({ page }) => {
  const bar = (await page.getByLabel("Area", { exact: true }).boundingBox())!;
  const text = (await page.getByText("What needs attention, why it matters").boundingBox())!;
  expect(text.x + text.width <= bar.x || text.y + text.height <= bar.y || text.y >= bar.y + bar.height).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
