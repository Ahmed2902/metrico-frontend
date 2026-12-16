import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-322: Money shows total costs and cost per order side by side, and Settings > Costs a coverage bar with Show missing. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode) {
  await setupApproved(page, {});
  await page.goto("/app/money?days=30");
  await expect(page.getByTestId("money-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const row = page.getByTestId("costs-row");
  await expect(row).toBeVisible();
  return row;
}
const money = (text: string) => Number(text.replace(/[^\d.-]/g, ""));

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Money costs, ${scenario}`, () => {
    test("total costs and cost per order sit side by side; the parts add up to the total", async ({ page }, testInfo) => {
      const row = await open(page, scenario);
      const cards = row.locator(".mx-card");
      await expect(cards).toHaveCount(2);
      if (!testInfo.project.name.includes("mobile")) {
        const [a, b] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()]);
        expect(Math.abs(a!.y - b!.y)).toBeLessThan(4);
      }
      await expect(row.getByTestId("costs-share")).toContainText(/\d+(\.\d)?% of sales/);
      const total = money(await row.getByTestId("costs-total").locator(".mx-costs-value").innerText());
      const parts = await row.getByTestId("costs-parts").locator("li").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-value"))));
      let sum = parts.reduce((s, v) => s + v, 0);
      if (scenario === "bosta") {
        await expect(row.getByTestId("costs-return-fees")).toContainText("shown apart");
        sum += Number(await row.getByTestId("costs-return-fees").getAttribute("data-value"));
      } else await expect(row.getByTestId("costs-return-fees")).toHaveCount(0);
      expect(Math.abs(sum - total)).toBeLessThan(1);
      // Costs going up are bad: a rising total reads red.
      const chip = row.getByTestId("costs-total").locator(".mx-change").first();
      const tone = await chip.getAttribute("data-tone");
      const up = (await chip.innerText()).includes("▲");
      if (tone !== "flat") expect(tone).toBe(up ? "bad" : "good");
      // Cost per order by part, with its change.
      await expect(row.getByRole("list", { name: "Cost per order by part" }).locator("li")).toHaveCount(4);
      await expect(row.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("the what-if panel starts collapsed and says it is not available yet", async ({ page }) => {
      await open(page, scenario);
      const toggle = page.getByRole("button", { name: /What if/ });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByTestId("what-if")).toBeHidden();
      await toggle.click();
      await expect(page.getByTestId("what-if")).toContainText("Not available yet");
    });

    test("the waterfall and table below are unchanged", async ({ page }) => {
      await open(page, scenario);
      await expect(page.getByTestId("waterfall")).toBeVisible();
      await expect(page.getByTestId("waterfall").getByRole("rowheader", { name: "Net profit" })).toBeVisible();
    });
  });
}

test("Settings > Costs: a coverage bar on top with Show missing, and Not set for a missing cost", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/settings?tab=costs");
  const costs = page.getByTestId("costs-tab");
  await expect(costs).toBeVisible();
  const bar = costs.getByTestId("cost-coverage");
  await expect(bar).toContainText(/\d+ of \d+ products have a cost/);
  const all = await costs.locator("tr[data-product]").count();
  await bar.getByRole("button", { name: "Show missing" }).click();
  const missing = await costs.locator("tr[data-product]").count();
  expect(missing).toBeGreaterThan(0);
  expect(missing).toBeLessThan(all);
  await expect(costs.getByTestId("cost-not-set")).toHaveCount(missing);
  await expect(costs.locator("tr[data-product]").first()).toContainText("Not set");
  await bar.getByRole("button", { name: "Show all" }).click();
  expect(await costs.locator("tr[data-product]").count()).toBe(all);
});

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    await open(page, scenario);
    await page.screenshot({ path: `artifacts/visual/money-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
