import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Money in and out renders the ${scenario} store: waterfall, sources, period table`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/money?days=30");
    const screen = page.getByTestId("money-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Money" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

    const wf = screen.getByTestId("waterfall");
    for (const label of ["Gross sales", "Discounts", "Refunds and returns", "COGS", "Ad spend", "Payment fees", "Fixed monthly costs", "One-off expenses", "Net profit"]) await expect(wf.getByRole("rowheader", { name: label })).toBeVisible();
    await expect(wf.locator('tr[data-step="gross"]').getByText("Shopify", { exact: true })).toBeVisible();
    await expect(wf.locator('tr[data-step="fixed"]').getByText("Manual", { exact: true })).toBeVisible();
    await expect(wf.locator('tr[data-step="fees"]').getByText(scenario === "bosta" ? /Reported by Paymob/ : /Estimated|Shopify/).first()).toBeVisible();
    if (scenario === "bosta") await expect(wf.locator('tr[data-step="fees"]')).toContainText("Unverified");
    // Where the money is: the Bosta store has matched Paymob payments, only part of the card orders so far, so the stage is Unknown with "At least"; the other store says Not connected.
    const flow = screen.getByTestId("money-flow");
    const gateway = flow.locator('tr[data-stage="GATEWAY_CASH"]');
    if (scenario === "bosta") {
      await expect(gateway).toHaveAttribute("data-state", "PARTIAL");
      await expect(gateway.getByTestId("flow-at-least-GATEWAY_CASH")).toContainText("At least");
      await expect(gateway).toContainText("exact order number");
    } else {
      await expect(gateway.getByTestId("connect-GATEWAY_CASH")).toHaveText("Not connected");
    }
    await expect(screen.getByText("Cost coverage", { exact: true })).toBeVisible();
    await expect(screen.locator(".mx-kpi", { hasText: "Cost coverage" })).toContainText("%");

    // Custom costs under COGS expand to their lines.
    await wf.getByRole("button", { name: /COGS/ }).click();
    await expect(wf.getByRole("rowheader", { name: "Box (custom)" })).toBeVisible();
    await expect(wf.getByRole("rowheader", { name: "Embroidery (custom)" })).toBeVisible();

    if (scenario === "bosta") {
      await expect(wf.locator('tr[data-step="shipping"]')).toContainText("Bosta");
      await expect(wf.locator('tr[data-step="refused"]')).toContainText("Courier-confirmed");
      await expect(screen.getByText(/Shipping profit or loss \(Bosta courier fees\)/)).toBeVisible();
    } else {
      await expect(wf.locator('tr[data-step="refused"]')).toContainText("Connect a courier to see this");
      await expect(wf.locator('tr[data-step="net"]')).toContainText("Assumed");
      await expect(screen.getByText("so there is no difference to show", { exact: false })).toBeVisible();
    }

    // The period table has the same lines and a total that matches the waterfall.
    const table = screen.getByTestId("money-table");
    await expect(table.getByRole("columnheader", { name: "Net profit" })).toBeVisible();
    await screen.getByLabel("Group by").selectOption("month");
    await expect(table.locator("tbody tr").first()).toContainText("2026");
    const profitCol = table.locator("tfoot td").last();
    const waterfallProfit = (await wf.locator('tr[data-step="profit"] td').nth(1).innerText()).replace(/\s*(Estimated|Shopify|Manual)\s*$/, "").replace("−", "-").replace(/[^\d-]/g, "");
    expect((await profitCol.innerText()).replace(/[^\d-]/g, "")).toBe(waterfallProfit);
  });

  test(`Business performance tab shows revenue by state for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/money?tab=performance");
    await page.getByLabel("Data shown").selectOption(scenario);
    const table = page.getByRole("table", { name: "Revenue by state" });
    if (scenario === "bosta") {
      await expect(table.getByRole("rowheader", { name: "Courier-confirmed" })).toBeVisible();
      await expect(table.getByText("Courier-confirmed").first()).toBeVisible();
    } else {
      await expect(table.getByRole("rowheader", { name: "Assumed" })).toBeVisible();
      await expect(table.getByText("Counted from the Shopify order date")).toBeVisible();
    }
    await expect(page.getByText("Expected revenue by order date").first()).toBeVisible();
  });
}

test("/app/business-performance redirects here", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business-performance?days=14");
  await expect(page).toHaveURL(/\/app\/money\?.*tab=performance/);
  await expect(page).toHaveURL(/days=14/);
  await expect(page.getByRole("table", { name: "Revenue by state" })).toBeVisible();
});
