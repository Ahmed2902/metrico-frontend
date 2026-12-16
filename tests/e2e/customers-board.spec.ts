import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-318: Customers shows value against cost, sales per customer, new against returning, buy-again cohorts as bars (collapsed) and the channel and product tables in one card. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode, query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/customers?days=30${query}`);
  await expect(page.getByTestId("customers-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const board = page.getByTestId("customers-board");
  await expect(board).toBeVisible();
  return board;
}

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Customers board, ${scenario}`, () => {
    test("value against cost: the ratio, the two numbers under it and a rough-coverage note", async ({ page }) => {
      const board = await open(page, scenario);
      await expect(board.getByTestId("customers-ratio")).toHaveText(/^\d+(\.\d)?×$/);
      await expect(board.getByTestId("customers-profit")).toContainText("EGP");
      await expect(board.getByTestId("customers-cac")).toContainText("EGP");
      await expect(board.getByTestId("customers-rough")).toContainText(/Rough: only \d+ of \d+ products have a cost/);
      const sales = board.getByTestId("customers-sales");
      await expect(sales).toContainText("Sales per customer");
      await expect(sales).toContainText("Orders per customer");
      await expect(sales.getByRole("img", { name: "Customers who ordered once and 2 or more times" })).toBeVisible();
      await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("new against returning is one chart with a toggle that stays in the URL", async ({ page }) => {
      const board = await open(page, scenario);
      await expect(board.getByTestId("customers-nvr-total")).toContainText("first orders");
      await expect(board.getByTestId("customers-first-time")).toContainText("First-time customers");
      await expect(board.locator("path[data-layer='current']")).toHaveCount(1);
      await expect(board.locator(".mx-compare-svg text").first()).toBeVisible();
      await board.getByRole("button", { name: "Returning customers" }).click();
      await expect(page).toHaveURL(/nvr=returning/);
      await expect(board.getByTestId("customers-nvr-total")).toContainText("returning orders");
      await page.reload();
      await expect(page.getByTestId("customers-board").getByRole("button", { name: "Returning customers" })).toHaveAttribute("aria-pressed", "true");
    });

    test("cohort bars start collapsed, show the cohort size and have no personal data", async ({ page }) => {
      const board = await open(page, scenario);
      const toggle = board.getByRole("button", { name: /Buy-again by first-order month/ });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(board.getByTestId("customers-cohort-bars")).toBeHidden();
      await toggle.click();
      const bars = board.getByTestId("customers-cohort-bars").locator("li");
      expect(await bars.count()).toBeGreaterThan(3);
      await expect(bars.first()).toContainText(/\d+ customers/);
      const text = await page.getByTestId("customers-screen").innerText();
      expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      expect(text).not.toMatch(/\+\d{8,}|\b0\d{10}\b/);
    });

    test("the by-channel and by-product tables are one tabbed card", async ({ page }) => {
      const board = await open(page, scenario);
      const card = board.getByRole("heading", { name: "Where customers come from" }).locator("xpath=ancestor::section[1]");
      await expect(card.getByRole("tab")).toHaveText(["By first-order channel", "By first product"]);
      await expect(card.getByRole("table", { name: "New customers by first-order channel" })).toBeVisible();
      await card.getByRole("tab", { name: "By first product" }).click();
      await expect(page).toHaveURL(/by=product/);
      await expect(card.getByRole("table", { name: "New customers by first product" })).toBeVisible();
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    const board = await open(page, scenario);
    const cohorts = board.getByRole("button", { name: /Buy-again by first-order month/ });
    await expect(async () => {
      if ((await cohorts.getAttribute("aria-expanded")) === "false") await cohorts.click();
      await expect(board.getByTestId("customers-cohort-bars")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 10_000 });
    await page.screenshot({ path: `artifacts/visual/customers-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
