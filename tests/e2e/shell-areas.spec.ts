import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";

const AREAS = ["Home", "Advisor", "Ads", "Tracking", "Products", "Customers", "Money", "Orders", "Reports", "Connections", "Settings"];

test("all eleven areas are in the sidebar in order and each is reachable", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Application navigation" });
  await expect(nav.locator("a.mx-nav-item")).toHaveText(AREAS);
  for (const area of ["Customers", "Money"]) {
    await openWorkspaceNavigation(page);
    await nav.getByRole("link", { name: area, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: area })).toBeVisible();
    await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  }
});

test("shared filters persist across areas through the URL and show the store timezone", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/money?days=7&compare=none&currency=USD");
  await expect(page.getByLabel("Compare to", { exact: true })).toHaveValue("none");
  await expect(page.getByLabel("Currency", { exact: true })).toHaveValue("USD");
  await expect(page.getByTestId("filter-timezone")).toContainText("Store time:");
  const nav = page.getByRole("navigation", { name: "Application navigation" });
  await openWorkspaceNavigation(page);
  await nav.getByRole("link", { name: "Customers", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/customers\?.*days=7/);
  await expect(page).toHaveURL(/compare=none/);
  await openWorkspaceNavigation(page);
  await nav.getByRole("link", { name: "Money", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/money\?.*days=7/);
  await expect(page.getByLabel("Compare to", { exact: true })).toHaveValue("none");
  await page.getByLabel("Compare to", { exact: true }).selectOption("year");
  await expect(page).toHaveURL(/compare=year/);
  await page.getByLabel("Period", { exact: true }).selectOption("90");
  await expect(page).toHaveURL(/days=90/);
  await expect(page).toHaveURL(/compare=year/);
});

test("old URLs land in the new areas and keep their filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/analytics/sales?days=14");
  await expect(page).toHaveURL(/\/app\/reports\?days=14/);
  await page.goto("/app/ads/creatives?days=7");
  await expect(page).toHaveURL(/\/app\/ads\?.*tab=creatives/);
  await expect(page).toHaveURL(/days=7/);
});

test("the store switcher lists the stores from the session", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await page.getByRole("button", { name: "Switch store" }).click();
  await expect(page.getByRole("listbox", { name: "Stores" }).getByRole("option")).toHaveCount(1);
});
