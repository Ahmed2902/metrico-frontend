import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-319: Ads leads with ROAS, what moved it, driver tiles, the by-platform table and one tabbed drill-down card. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode, query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/ads?days=30${query}`);
  await expect(page.getByTestId("ads-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const board = page.getByTestId("ads-board");
  await expect(board).toBeVisible();
  return board;
}
const tile = (board: ReturnType<Page["getByTestId"]>, label: string) => board.locator(".mx-metric", { has: board.page().locator(".mx-metric-label", { hasText: new RegExp(`^${label}$`) }) });

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Ads board, ${scenario}`, () => {
    test("platform tabs, ROAS with what moved it, four driver tiles and two behind Show more", async ({ page }) => {
      const board = await open(page, scenario);
      await expect(board.getByRole("group", { name: "Platform" }).getByRole("button")).toHaveText(["All platforms", "Meta", "TikTok", "Google Ads"]);
      await expect(board.getByTestId("ads-roas")).toContainText(/\d\.\d\dx/);
      await expect(board.getByTestId("ads-drivers-empty")).toHaveCount(0);
      await expect(board).not.toContainText("What moved ROAS");
      if (scenario === "bosta") await expect(board.getByTestId("ads-roas-delivered")).toContainText(/\d\.\d\dx/);
      else await expect(board.getByTestId("ads-roas-delivered")).toContainText("needs a courier");
      const grid = board.getByRole("group", { name: "Ad driver numbers" });
      await expect(grid.locator(".mx-metric")).toHaveCount(4);
      for (const label of ["Ad cost per sale", "CPM \\(cost per 1,000 views\\)", "Click rate", "Click to purchase"]) await expect(tile(board, label)).toHaveCount(1);
      await board.getByRole("button", { name: "Show more (2)" }).click();
      await expect(grid.locator(".mx-metric")).toHaveCount(6);
      await expect(board.getByRole("table", { name: "Ads by platform" }).locator("tbody tr")).toHaveCount(3);
      await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("switching platform updates every card, keeps the platform in the URL and never shows a missing field as 0", async ({ page }) => {
      const board = await open(page, scenario);
      await board.getByRole("button", { name: "TikTok" }).click();
      await expect(page).toHaveURL(/platform=tiktok/);
      await expect(board).toHaveAttribute("data-platform", "tiktok");
      await expect(board.getByRole("table", { name: "Ads by platform" }).locator("tbody tr")).toHaveCount(1);
      await board.getByRole("button", { name: "Show more (2)" }).click();
      // TikTok reports no order value: Unknown with the reason, never 0.
      const ov = tile(board, "Order value reported by the platform");
      await expect(ov).toContainText("Unknown");
      await expect(ov).toContainText("Not reported by this platform");
      await expect(ov).not.toContainText("EGP 0");
      await expect(board.getByTestId("ads-roas-delivered")).toHaveCount(0);
      // Google Ads reports no frequency.
      await board.getByRole("button", { name: "Google Ads" }).click();
      await expect(board).toHaveAttribute("data-platform", "google");
      await board.getByRole("tab", { name: "Click rate" }).click();
      await expect(page).toHaveURL(/driver=click-rate/);
      await expect(tile(board.getByTestId("ads-drill-click-rate"), "Frequency")).toContainText("Not reported by this platform");
      const text = await board.innerText();
      expect(text).not.toMatch(/Frequency\s*\n?\s*0(\.0+)?\s*\n/);
      await page.reload();
      await expect(page.getByTestId("ads-board")).toHaveAttribute("data-platform", "google");
      await expect(page.getByTestId("ads-board").getByRole("tab", { name: "Click rate" })).toHaveAttribute("aria-selected", "true");
    });

    test("the drill-down is one tabbed card, and click to purchase says which steps the platform does not report", async ({ page }) => {
      const board = await open(page, scenario, "&platform=meta");
      const card = board.getByRole("heading", { name: "Behind each driver" }).locator("xpath=ancestor::section[1]");
      await expect(card.getByRole("tab")).toHaveText(["CPM", "Click rate", "Click to purchase", "Order value"]);
      await card.getByRole("tab", { name: "Click to purchase" }).click();
      const steps = board.getByTestId("ads-drill-steps");
      await expect(steps.locator("li[data-step='landing']")).toContainText("Not reported by this platform");
      await expect(steps.locator("li[data-step='cart']")).toContainText("Not reported by this platform");
      await expect(steps.locator("li[data-step='clicks']")).not.toContainText("Not reported");
      await card.getByRole("tab", { name: "Order value" }).click();
      await expect(board.getByTestId("ads-drill-order-value")).toContainText("Units per order");
    });

    test("the existing Ads overview is still below", async ({ page }) => {
      await open(page, scenario);
      const screen = page.getByTestId("ads-screen");
      await expect(screen.getByText("Spend by channel", { exact: true })).toBeVisible();
      await expect(screen.getByText("Platform-reported vs Shopify results")).toBeVisible();
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    const board = await open(page, scenario);
    await board.getByRole("button", { name: "Show more (2)" }).click();
    await page.screenshot({ path: `artifacts/visual/ads-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
