import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { setupApproved } from "./helpers/approved-fixture";

async function open(page: Page, scenario: "bosta" | "no-courier", query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/orders?tab=delivery&days=30${query}`);
  await expect(page.getByTestId("orders-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const board = page.getByTestId("delivery-board");
  await expect(board).toBeVisible();
  return board;
}

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Delivery board, ${scenario}`, () => {
    test("top row has delivered orders, where shipped orders end up and shipping paid against fees", async ({ page }) => {
      const board = await open(page, scenario);
      const top = board.getByTestId("delivery-top");
      await expect(top.locator(".mx-metric-label").first()).toHaveText(scenario === "bosta" ? "Delivered orders" : "Fulfilled orders");
      await expect(top.getByRole("img", { name: scenario === "bosta" ? "Where shipped orders end up" : "Orders by Shopify fulfilment status" })).toBeVisible();
      const shipping = board.getByTestId("delivery-shipping");
      await expect(shipping).toContainText("Customers paid");
      if (scenario === "bosta") {
        await expect(board.getByTestId("delivery-days")).toContainText(/Average \d+(\.\d)? days? from pickup to door/);
        await expect(shipping).toContainText("Courier charged");
        await expect(board.getByTestId("delivery-covered")).toContainText(/Customers covered \d+(\.\d)?% of the courier fees/);
      } else {
        await expect(shipping).not.toContainText("Courier charged");
        await expect(shipping.getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
      }
      // No value-state badges, and nothing missing reads as 0.
      await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("the right-now row is one compact row, waiting on you first", async ({ page }) => {
      const board = await open(page, scenario);
      const right = board.getByTestId("delivery-right-now");
      if (scenario === "bosta") {
        const tiles = right.locator("li");
        expect(await tiles.count()).toBeGreaterThanOrEqual(3);
        const waits = await tiles.evaluateAll((els) => els.map((el) => el.hasAttribute("data-waits")));
        // Every tile that waits on the merchant comes before every tile that does not.
        expect(waits.join(",")).toMatch(/^(true,)+(false,?)+$/);
        const boxes = await tiles.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
        const viewport = page.viewportSize()!;
        if (viewport.width >= 1000) expect(new Set(boxes).size).toBe(1);
      } else {
        await expect(right.getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
      }
    });

    test("Cash and Problems are two tabbed cards whose tab is kept in the URL", async ({ page }) => {
      const board = await open(page, scenario);
      const cash = board.getByRole("heading", { name: "Cash" }).locator("xpath=ancestor::section[1]");
      const problems = board.getByRole("heading", { name: "Problems" }).locator("xpath=ancestor::section[1]");
      await expect(cash.getByRole("tab")).toHaveText(["On the road", "Collected, not paid out", "Paid out", "How customers pay"]);
      await expect(problems.getByRole("tab")).toHaveText(["Returns", "Areas", "Lost and stuck", "Check before shipping"]);
      await cash.getByRole("tab", { name: "Paid out", exact: true }).click();
      await expect(page).toHaveURL(/cash=paid-out/);
      await problems.getByRole("tab", { name: "Areas" }).click();
      await expect(page).toHaveURL(/problems=areas/);
      await page.reload();
      await expect(page.getByTestId("delivery-board").getByRole("heading", { name: "Cash" }).locator("xpath=ancestor::section[1]").getByRole("tab", { name: "Paid out", exact: true })).toHaveAttribute("aria-selected", "true");
      if (scenario === "bosta") {
        await expect(cash.getByRole("tabpanel")).toContainText("Paid out to you");
        await expect(board.getByTestId("delivery-areas").locator("li").first()).toBeVisible();
        await problems.getByRole("tab", { name: "Returns" }).click();
        await expect(board.getByTestId("delivery-returns")).toContainText("Courier cost per return");
        await expect(board.getByTestId("delivery-returns").getByRole("list", { name: "Return rate by product" }).locator("li").first()).toBeVisible();
        // The two tabs whose backend is not there yet say so, and show no made-up number.
        await problems.getByRole("tab", { name: "Lost and stuck" }).click();
        await expect(problems.getByTestId("not-yet")).toContainText("Not available yet");
        await problems.getByRole("tab", { name: "Check before shipping" }).click();
        await expect(problems.getByTestId("not-yet")).toContainText("Not available yet");
      } else {
        await expect(cash.getByTestId("needs-courier")).toContainText("Connect a courier to see this");
        await problems.getByRole("tab", { name: "Returns" }).click();
        await expect(problems.getByTestId("needs-courier")).toBeVisible();
        await cash.getByRole("tab", { name: "How customers pay" }).click();
        await expect(board.getByTestId("delivery-pay")).toContainText("Cash on delivery");
      }
    });

    test("no buyer or driver personal data on screen", async ({ page }) => {
      const board = await open(page, scenario);
      const text = await board.innerText();
      expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      expect(text).not.toMatch(/\+?\d[\d\s-]{9,}/);
    });
  });
}

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  const project = testInfo.project.name;
  for (const scenario of ["no-courier", "bosta"] as const) {
    const board = await open(page, scenario);
    await expect(board.getByTestId("delivery-top")).toBeVisible();
    await page.screenshot({ path: `artifacts/visual/delivery-${project}-${scenario}.png`, fullPage: true });
  }
});
