import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Home renders the ${scenario} demo store with Preview data and linked cards`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/overview?days=30");
    const home = page.getByTestId("home-screen");
    await expect(home.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    await expect(home.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    // The new Home: a hero strip, then eight compact key-number cards.
    const kpis = home.getByTestId("home-kpis");
    for (const label of ["Net sales", "Ad spend", "MER", "Orders", "Average order value", "Delivered share", "Courier return fees", "COD collected"]) await expect(kpis.locator(".mx-metric-label").filter({ hasText: new RegExp(`^${label}$`) })).toBeVisible();
    await expect(home.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
    await expect(home.getByRole("heading", { name: "Top creatives this week" })).toBeVisible();
    await expect(home.getByTestId("sync-health")).toBeVisible();
    await expect(home.getByText("Fatigued: refresh soon").first()).toBeVisible();
    // Nothing missing renders as 0: the courier-only KPIs are either confirmed or ask for a courier.
    if (scenario === "bosta") {
      await expect(home.getByText("Courier-confirmed", { exact: true }).first()).toBeVisible();
      await expect(kpis.getByText("Connect a courier to see this")).toHaveCount(0);
    } else {
      await expect(home.getByText("Assumed", { exact: true }).first()).toBeVisible();
      await expect(kpis.getByText("Connect a courier to see this").first()).toBeVisible();
    }
    // Each KPI and card links to its area, keeping the filters.
    await expect(home.getByRole("link", { name: /^Net sales/ })).toHaveAttribute("href", /\/app\/money\?.*days=/);
    await expect(home.getByRole("link", { name: /^Orders/ })).toHaveAttribute("href", /\/app\/orders/);
    await expect(home.getByRole("link", { name: /^Ad spend/ })).toHaveAttribute("href", /\/app\/ads(\?|$)/);
    await expect(home.getByRole("link", { name: "Open Advisor" })).toHaveAttribute("href", /\/app\/advisor/);
    await expect(home.getByRole("link", { name: "Open Ads" })).toHaveAttribute("href", /\/app\/ads\?.*tab=creatives/);
    await home.getByRole("link", { name: /^Orders/ }).click();
    await expect(page).toHaveURL(/\/app\/orders\?.*days=30/);
  });
}

test("comparison deltas follow the shared Compare filter", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?compare=none");
  // With Compare off the same numbers show with no change chips and no previous values.
  await expect(page.getByTestId("home-screen").getByTestId("home-kpis").locator(".mx-change")).toHaveCount(0);
  await expect(page.getByTestId("home-screen").getByTestId("home-kpis")).not.toContainText("No previous data");
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen").getByTestId("home-kpis").locator(".mx-change").first()).toBeVisible();
});
