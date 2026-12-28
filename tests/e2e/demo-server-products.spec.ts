import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Products on demo data is the same page as on real data, answered by the server's demo store: its own catalogue, sales, costs and stock. */
const scope = "/v1/stores/store_test_1";
for (const scenario of ["no-courier", "bosta"] as const) {
  test(`demo ${scenario}: the product table, stock and buying plan come from the demo store, and a product opens on its own page`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/business?tab=products");
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
    const table = page.getByTestId("product-performance-live").getByRole("table").first();
    const row = table.getByRole("row", { name: /Silk tie/ });
    await expect(row).toContainText(/EGP [\d,]+/);
    await expect(page.getByTestId("inventory-live")).toContainText("Demo · Gift box");
    await expect(page.getByText("Could not load")).toHaveCount(0);
    await row.getByRole("button", { name: "Silk tie" }).click();
    await expect(page).toHaveURL(/\/app\/business\/products\//);
    await expect(page.getByRole("heading", { level: 1, name: "Silk tie" })).toBeVisible();
    await expect(page.getByTestId("glance-sales")).toContainText(/EGP [\d,]+/);
    // What to order is in Finance, from the same demo store.
    await page.goto("/app/finance?tab=expenses&view=order");
    await expect(page.getByTestId("buying-demo")).toContainText("This is demo data, so nothing can be changed.");
  });
}

test("a demo store that cannot answer is an error that can be tried again, never the real store", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/analytics/products/leaderboard`]: { status: 503, json: { message: "Demo data is busy. Try again in a moment.", code: "DEMO_BUSY" } } } as never);
  await page.goto("/app/business?tab=products");
  // A busy demo store is asked again a few times before the page gives up.
  const section = page.locator("#products-performance");
  await expect(section.getByRole("button", { name: "Try again" }).first()).toBeVisible({ timeout: 15_000 });
  await expect(section).not.toContainText("Classic Black Hoodie");
});
