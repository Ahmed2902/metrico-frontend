import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Customers renders KPIs, cohorts and breakdowns for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/customers?days=30");
    const screen = page.getByTestId("customers-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    for (const label of ["New customers", "Returning customers", "Revenue from new customers", "Revenue from returning customers", "Repeat rate", "Average time to second order", "AOV, new customers", "AOV, returning customers"]) {
      await expect(screen.locator(".mx-kpi-label", { hasText: new RegExp(`^${label}$`) })).toBeVisible();
    }
    // The cohort label says which revenue it uses.
    await expect(screen.getByTestId("cohort-label")).toContainText(scenario === "bosta" ? "Courier-confirmed revenue (Bosta)" : "Assumed revenue (no courier connected)");
    // The value state is not drawn as a badge on the card.
    await expect(screen.locator(".mx-kpi", { hasText: "Revenue from new customers" }).getByText(/^(Courier-confirmed|Assumed)$/)).toHaveCount(0);

    const cohorts = screen.getByTestId("cohort-table");
    await expect(cohorts.getByRole("columnheader", { name: "M12" })).toBeVisible();
    await expect(cohorts.locator("tbody tr").first().locator("td").nth(1)).toHaveText("100.0%");
    // A month that has not happened yet is a dash, never 0.
    await expect(cohorts.getByLabel("Not reached yet").first()).toHaveText("–");
    await expect(cohorts.locator("td", { hasText: /^0\.0%$/ })).toHaveCount(0);
    await screen.getByLabel("Cohort measure").selectOption("ltv");
    await expect(cohorts.locator("tbody tr").first().locator("td").nth(1)).toContainText("EGP");

    await expect(screen.getByRole("table", { name: "New customers by first-order channel" })).toContainText("Meta");
    await expect(screen.getByRole("table", { name: "New customers by first-order channel" })).toContainText("Google Ads");
    await screen.getByRole("tab", { name: "By first product" }).click();
    await expect(screen.getByRole("table", { name: "New customers by first product" })).toContainText("Linen shirt");

    // No personal data anywhere on the page.
    const text = await screen.innerText();
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    expect(text).not.toMatch(/\+\d{8,}|\b0\d{10}\b/);
  });
}

test("no-data periods show Unknown instead of 0 for averages", async ({ page }) => {
  await setupApproved(page, {});
  // A period with no orders: averages are Unknown, never 0.
  await page.goto("/app/customers?from=2035-01-01&to=2035-01-01");
  await expect(page.getByTestId("customers-screen").locator(".mx-kpi", { hasText: "Average time to second order" })).toContainText("Unknown");
});

test("old customers links keep landing on this screen", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/customers?days=14");
  await expect(page).toHaveURL(/\/app\/customers\?days=14/);
  await expect(page.getByTestId("customers-screen")).toBeVisible();
});
