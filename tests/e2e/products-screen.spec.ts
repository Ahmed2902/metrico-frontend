import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Products renders performance, inventory and recommendations for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/business?tab=products&days=30");
    const screen = page.getByTestId("products-screen");
    await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
    await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

    await screen.getByRole("button", { name: "More columns" }).click();
    const performance = screen.getByRole("table", { name: "Product performance" });
    for (const header of ["Net revenue", "Units", "COGS", "Profit", "Mapped ad spend", "Return rate"]) await expect(performance.getByRole("columnheader", { name: header })).toBeVisible();
    // Missing cost: Unknown plus an Add cost link to Settings, never 0.
    const silk = performance.getByRole("row", { name: /Silk scarf/ });
    await expect(silk.getByText("Unknown").first()).toBeVisible();
    await expect(silk.getByRole("link", { name: "Add cost" }).first()).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
    await expect(silk).not.toContainText("EGP 0");
    // Return rate follows the courier rule.
    await expect(performance.getByText(/^(Courier-confirmed|Assumed)$/)).toHaveCount(0);

    await page.getByRole("navigation", { name: "Product views" }).getByRole("link", { name: "Inventory" }).click();
    await expect(page).toHaveURL(/view=inventory/);
    const inventory = screen.getByRole("table", { name: "Inventory" });
    for (const header of ["Stock on hand", "Days of cover", "Stock-out date", "Reorder point", "Stock value"]) await expect(inventory.getByRole("columnheader", { name: header })).toBeVisible();
    await expect(inventory.getByRole("row", { name: /Silk scarf/ }).getByText("Unknown").first()).toBeVisible();

    await page.getByRole("navigation", { name: "Product views" }).getByRole("link", { name: "Recommendations" }).click();
    await expect(screen.getByText("Sun hat and Wool scarf are close to selling out")).toBeVisible();
    await expect(screen.getByRole("link", { name: "View evidence in the Advisor" }).first()).toHaveAttribute("href", /\/app\/advisor(\?[^#]*)?#/);
  });
}

test("product detail shows variants, sourced cost breakdown and an editable lead time", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business?tab=products&view=inventory");
  const screen = page.getByTestId("products-screen");
  const before = await screen.getByRole("row", { name: /Linen shirt/ }).innerText();
  await screen.getByRole("button", { name: "Linen shirt" }).click();
  const drawer = page.getByTestId("product-drawer");
  await expect(drawer.getByRole("table", { name: "Variants" })).toContainText("XL");
  await expect(drawer).toContainText("Product cost");
  await expect(drawer.getByText("Estimated", { exact: true }).first()).toBeVisible();
  await expect(drawer.getByText("Manual", { exact: true }).first()).toBeVisible();
  await drawer.getByLabel("Lead time in days").fill("40");
  await drawer.getByRole("button", { name: "Save" }).click();
  await expect(drawer.getByRole("status")).toHaveText("Saved for this demo.");
  await drawer.getByLabel("Lead time in days").fill("-3");
  await expect(drawer.getByRole("button", { name: "Save" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(screen.getByRole("row", { name: /Linen shirt/ })).toContainText("40 + 7 days");
  expect(await screen.getByRole("row", { name: /Linen shirt/ }).innerText()).not.toBe(before);
  // The Silk scarf detail asks for a cost instead of showing zero.
  await screen.getByRole("button", { name: "Silk scarf" }).click();
  await expect(page.getByTestId("product-drawer").getByRole("link", { name: "Add cost" }).first()).toBeVisible();
});

test("current products, product detail and inventory routes redirect here and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/inventory?days=7");
  await expect(page).toHaveURL(/\/app\/business\?.*tab=products.*view=inventory/);
  await expect(page).toHaveURL(/days=7/);
  await page.goto("/app/products/p-linen-shirt?days=7");
  await expect(page).toHaveURL(/productId=p-linen-shirt/);
  await expect(page.getByTestId("product-drawer")).toContainText("Linen shirt");
  await page.goto("/app/products/p-linen-shirt/economics");
  await expect(page).toHaveURL(/productId=p-linen-shirt/);
  await page.goto("/app/products?productId=unknown-live-id");
  await expect(page.getByRole("link", { name: "Back to products" })).toHaveAttribute("href", /\/app\/business\?.*tab=products/);
});
