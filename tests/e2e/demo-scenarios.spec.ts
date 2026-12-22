import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("Money shows Preview data and switches between the no-courier and Bosta stores", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/money?days=30");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  const scenario = page.getByLabel("Data shown");
  await expect(scenario).toHaveValue("no-courier");
  await expect(page.getByTestId("metric-note").first()).toHaveText("Delivery assumed: no courier connected");
  await expect(page.getByText("Shipping (Shopify charge as cost)")).toBeVisible();
  await scenario.selectOption("bosta");
  await expect(page.getByTestId("metric-note").first()).toHaveText("Delivered orders only");
  await expect(page.getByText("Shipping (Bosta fees)")).toBeVisible();
  await expect(page.getByText("Delivery assumed", { exact: false })).toHaveCount(0);
});

test("Advisor and Customers load on demo data in both scenarios", async ({ page }) => {
  await setupApproved(page, {});
  for (const scenario of ["no-courier", "bosta"]) {
    await page.goto("/app/advisor");
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(page.getByText(scenario === "bosta" ? "Refusals are highest in" : "hidden until a courier is connected", { exact: false }).first()).toBeVisible();
    await page.goto("/app/customers");
    await expect(page.getByText("Repeat rate", { exact: true }).first()).toBeVisible();
    await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  }
});
