import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-317: Products shows summary cards on top, then an explorer with chips, rank by, search and a product drawer. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode, query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/products?days=30${query}`);
  await expect(page.getByTestId("products-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const summary = page.getByTestId("products-summary");
  await expect(summary).toBeVisible();
  return summary;
}

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Products board, ${scenario}`, () => {
    test("four summary cards with five rows at most, and discounts as one tabbed card", async ({ page }) => {
      const summary = await open(page, scenario);
      await expect(summary.getByTestId("products-net-sales")).toContainText("Net sales from products");
      await expect(summary.getByTestId("products-net-sales").getByRole("progressbar")).toHaveAttribute("aria-label", /\d+ of \d+ products have a cost/);
      expect(await summary.getByTestId("products-top").locator("li").count()).toBeLessThanOrEqual(5);
      await expect(summary.getByTestId("products-ad-sales")).toContainText("Matched to a campaign");
      await expect(summary.getByTestId("products-ad-sales").locator("li[data-part='no-tag']")).toContainText("Not tracked yet");
      expect(await summary.getByTestId("products-ad-stock").locator("li").count()).toBeLessThanOrEqual(5);
      const card = summary.getByRole("heading", { name: "Discounts" }).locator("xpath=ancestor::section[1]");
      await expect(card.getByRole("tab")).toHaveText(["Cost", "With vs without", "Discount buyers"]);
      await card.getByRole("tab", { name: "With vs without" }).click();
      await expect(page).toHaveURL(/discounts=margin/);
      await expect(summary.getByTestId("discounts-margin")).toContainText("Margin on discounted orders");
      await card.getByRole("tab", { name: "Discount buyers" }).click();
      await expect(summary.getByTestId("discounts-buyers")).toContainText("Not available yet");
      await expect(page.getByTestId("products-screen").getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("chip counts match the table rows for each chip", async ({ page }) => {
      await open(page, scenario);
      const explorer = page.getByTestId("product-explorer");
      const chips = explorer.getByRole("group", { name: "Product filters" }).getByRole("button");
      const n = await chips.count();
      expect(n).toBe(5);
      for (let i = 0; i < n; i++) {
        const chip = chips.nth(i);
        const count = Number(((await chip.innerText()).match(/\((\d+)\)/) ?? [])[1]);
        await chip.click();
        await expect(chip).toHaveAttribute("aria-pressed", "true");
        await expect(explorer.getByRole("table", { name: "Product performance" }).locator("tbody tr")).toHaveCount(count);
      }
    });

    test("rank by, search, a missing cost is an Add cost link and the drawer opens from a row and from the URL", async ({ page }) => {
      await open(page, scenario);
      const explorer = page.getByTestId("product-explorer");
      const table = explorer.getByRole("table", { name: "Product performance" });
      await explorer.getByLabel("Rank by").selectOption("units");
      const units = await table.locator("tbody tr td:nth-child(2)").allInnerTexts();
      const nums = units.map((u) => Number(u.replace(/,/g, "")));
      expect(nums).toEqual([...nums].sort((a, b) => b - a));
      await explorer.getByLabel("Search products").fill("silk");
      await expect(table.locator("tbody tr")).toHaveCount(1);
      const silk = table.getByRole("row", { name: /Silk scarf/ });
      await expect(silk.getByRole("link", { name: "Add cost" })).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
      await expect(silk).not.toContainText("EGP 0");
      await silk.getByRole("button", { name: "Silk scarf" }).click();
      await expect(page).toHaveURL(/productId=p-silk-scarf/);
      await expect(page.getByTestId("product-drawer")).toBeVisible();
      await page.keyboard.press("Escape");
      await page.goto("/app/products?days=30&productId=p-linen-shirt");
      await expect(page.getByTestId("product-drawer")).toBeVisible();
    });

    test("the explorer shows the full set of columns, and More columns adds ad spend and days of cover", async ({ page }) => {
      await open(page, scenario);
      const table = page.getByTestId("product-explorer").getByRole("table", { name: "Product performance" });
      await expect(table.getByRole("columnheader")).toHaveText(["Product", "Units", "Net revenue", "COGS", "Returns", "Profit", "Margin", "B/E ROAS", "vs previous", "Return rate", "Stock now", "Status"]);
      await page.getByRole("button", { name: "More columns" }).click();
      await expect(table.getByRole("columnheader")).toHaveText(["Product", "Units", "Net revenue", "COGS", "Returns", "Profit", "Margin", "B/E ROAS", "vs previous", "Return rate", "Stock now", "Status", "Mapped ad spend", "Days of cover"]);
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    await open(page, scenario);
    await page.screenshot({ path: `artifacts/visual/products-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
