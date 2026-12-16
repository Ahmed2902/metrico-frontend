import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-320: the store funnel reads top to bottom, from visit to delivered. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode, query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/tracking?tab=funnel&days=30${query}`);
  await expect(page.getByTestId("tracking-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const board = page.getByTestId("funnel-board");
  await expect(board).toBeVisible();
  return board;
}

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Store funnel, ${scenario}`, () => {
    test("visit to order is the hero, with four step bars and the unfinished checkouts under them", async ({ page }) => {
      const board = await open(page, scenario);
      await expect(board.getByTestId("funnel-hero")).toContainText(/\d+(\.\d)?%/);
      const steps = board.getByTestId("funnel-steps").locator("li");
      await expect(steps).toHaveText([/Visits/, /Added to cart/, /Reached checkout/, /Ordered/]);
      await expect(steps.nth(1)).toContainText(/\d+(\.\d)?% of visits/);
      await expect(steps.nth(2)).toContainText(/\d+(\.\d)?% of carts/);
      await expect(steps.nth(3)).toContainText(/\d+(\.\d)?% of checkouts/);
      await expect(board.getByTestId("funnel-unfinished")).toContainText(/Unfinished checkouts: \d+, worth about EGP/);
      await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("after the order shows a donut with a courier and Connect a courier without one", async ({ page }) => {
      const board = await open(page, scenario);
      if (scenario === "bosta") {
        await expect(board.getByTestId("funnel-after-order").getByRole("img", { name: /delivered, returned, on the way/ })).toBeVisible();
        await expect(board.getByTestId("funnel-after-order")).toContainText("Return rate");
      } else {
        await expect(board.getByTestId("funnel-needs-courier").getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
      }
    });

    test("where you lose orders and cancelled before shipping are one tabbed card", async ({ page }) => {
      const board = await open(page, scenario);
      const card = board.getByRole("heading", { name: "Where you lose orders" }).locator("xpath=ancestor::section[1]");
      await expect(card.getByRole("tab")).toHaveText(["Where you lose orders", "Cancelled before shipping"]);
      expect(await board.getByTestId("funnel-lost").locator("li").count()).toBeLessThanOrEqual(6);
      await card.getByRole("tab", { name: "Cancelled before shipping" }).click();
      await expect(page).toHaveURL(/loss=cancelled/);
      await expect(board.getByTestId("funnel-cancelled")).toContainText("Not available yet");
    });

    test("channel groups expand to their sources without a reload, and small sources are marked", async ({ page }) => {
      const board = await open(page, scenario);
      const table = board.getByTestId("funnel-channels");
      await expect(table.locator("tbody tr")).toHaveCount(2);
      const reloads: string[] = [];
      page.on("framenavigated", (f) => { if (f === page.mainFrame()) reloads.push(f.url()); });
      const before = reloads.length;
      await table.getByRole("button", { name: /Paid ads/ }).click();
      await expect(table.getByRole("button", { name: /Paid ads/ })).toHaveAttribute("aria-expanded", "true");
      await expect(table.locator("tr[data-source]")).toHaveCount(3);
      expect(reloads.length).toBe(before);
      await table.getByRole("button", { name: /Organic and direct/ }).click();
      await expect(table.locator("tr[data-source]")).toHaveCount(5);
      await expect(table.getByTestId("too-few").first()).toContainText("too few visits to judge");
    });

    test("visits and campaigns start collapsed and say what is not available yet", async ({ page }) => {
      const board = await open(page, scenario);
      const toggle = board.getByRole("button", { name: /Visits and campaigns/ });
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(board.getByTestId("funnel-visits")).toBeHidden();
      await toggle.click();
      await expect(board.getByTestId("funnel-visits")).toContainText("Minutes per visit");
      await expect(board.getByTestId("funnel-visits")).toContainText("not available yet");
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    const board = await open(page, scenario);
    const table = board.getByTestId("funnel-channels");
    const paid = table.getByRole("button", { name: /Paid ads/ });
    if ((await paid.getAttribute("aria-expanded")) === "false") await paid.click();
    const visits = board.getByRole("button", { name: /Visits and campaigns/ });
    if ((await visits.getAttribute("aria-expanded")) === "false") await visits.click();
    await page.screenshot({ path: `artifacts/visual/funnel-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
