import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* The Advisor in the new look: what is urgent and what it is worth on top, then one tile per finding with its numbers beside it. */
const amount = (s: string) => Number(s.replace(/[^\d]/g, ""));
test.beforeEach(async ({ page }) => { await setupApproved(page, {}); await page.goto("/app/advisor?days=30"); await page.getByLabel("Data shown").selectOption("bosta"); await expect(page.getByTestId("advisor-summary")).toBeVisible(); });

test("the areas add up to the total, high comes first, and an unknown amount is said and not added", async ({ page }) => {
  const summary = page.getByTestId("advisor-summary");
  const total = amount(await page.getByTestId("advisor-impact").innerText());
  const findings = await page.locator(".mx-fcard-impact dd").allInnerTexts();
  expect(findings.some((t) => /Unknown/.test(t))).toBe(true);
  const known = findings.filter((t) => !/Unknown/.test(t)).reduce((s, t) => s + amount(t), 0);
  expect(Math.abs(known - total)).toBeLessThanOrEqual(findings.length);
  await expect(summary).toContainText("1 finding has no known amount yet.");
  await expect(summary.locator(".mx-gauge-legend li")).toHaveText([/High/, /Medium/, /Low/]);
});

test("the page text never runs under the date control, and nothing scrolls sideways", async ({ page }) => {
  const bar = (await page.getByTestId("date-range-control").boundingBox())!;
  const text = await page.getByText("What needs attention, why it matters").evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; });
  expect(text.r <= bar.x || text.b <= bar.y || text.y >= bar.y + bar.height).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
