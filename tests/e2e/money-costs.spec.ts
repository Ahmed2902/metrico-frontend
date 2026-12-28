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
      const sum = parts.reduce((s, v) => s + v, 0);
      // Courier fees on returned parcels are said beside the total, not inside it.
      if (scenario === "bosta") await expect(row.getByTestId("costs-return-fees")).toContainText("shown apart");
      expect(Math.abs(sum - total)).toBeLessThan(1);
      // Costs going up are bad: a rising total reads red.
      const chip = row.getByTestId("costs-total").locator(".mx-change").first();
      const tone = await chip.getAttribute("data-tone");
      const up = (await chip.innerText()).includes("▲");
      if (tone !== "flat") expect(tone).toBe(up ? "bad" : "good");
      // Cost per order by part, with its change.
      const perOrder = row.getByRole("list", { name: "Cost per order by part" }).locator("li");
      for (const name of ["Product cost", "Ads", ...(scenario === "no-courier" ? ["VAT on ad bills"] : []), "Shipping", "Payment fees", "Fixed costs"]) await expect(perOrder.filter({ has: page.getByText(name, { exact: true }) }), name).toHaveCount(1);
      await expect(row.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("the waterfall and table below are unchanged", async ({ page }) => {
      await open(page, scenario);
      await expect(page.getByTestId("waterfall")).toBeVisible();
      await expect(page.getByTestId("waterfall").getByRole("rowheader", { name: "Net profit" })).toBeVisible();
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    await open(page, scenario);
    await page.screenshot({ path: `artifacts/visual/money-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
