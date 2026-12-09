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
    for (const label of ["Sales", "Orders", "Ad spend", "Profit (contribution after ads)", "Delivery rate"]) await expect(home.locator(".mx-kpi-label").filter({ hasText: new RegExp(`^${label.replace(/[()]/g, "\\$&")}$`) })).toBeVisible();
    await expect(home.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
    await expect(home.getByRole("heading", { name: "Top creatives this week" })).toBeVisible();
    await expect(home.getByTestId("sync-health")).toBeVisible();
    await expect(home.getByText("Fatigued: refresh soon").first()).toBeVisible();
    // Nothing missing renders as 0: the courier-only KPIs are either confirmed or ask for a courier.
    if (scenario === "bosta") {
      await expect(home.getByText("Courier-confirmed", { exact: true }).first()).toBeVisible();
      await expect(home.getByText("Delivered orders", { exact: true })).toBeVisible();
      await expect(home.getByText("Refused orders", { exact: true })).toBeVisible();
      await expect(home.getByText("Connect a courier to see this")).toHaveCount(0);
    } else {
      await expect(home.getByText("Assumed", { exact: true }).first()).toBeVisible();
      await expect(home.getByText("Connect a courier to see this").first()).toBeVisible();
    }
    // Each KPI and card links to its area, keeping the filters.
    await expect(home.getByRole("link", { name: /^Sales/ })).toHaveAttribute("href", /\/app\/money\?.*days=/);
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
  await expect(page.getByTestId("home-screen").getByText("vs comparison period")).toHaveCount(0);
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen").getByText("vs comparison period").first()).toBeVisible();
});
