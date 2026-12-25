import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openWorkspaceNavigation } from "./helpers/mock-api";
test("Business has five sidebar views and no secondary page menu", async ({ page }) => {
  await setupApproved(page);
  await page.goto("/app/business");
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Business views" });
  await expect(nav.getByRole("link")).toHaveText(["Overview", "Products", "Customers", "Funnel analysis", "Delivery"]);
  await expect(page.getByRole("link", { name: "Analytics", exact: true })).toHaveCount(0);
});
test("on real data Business and Finance keep the same sidebar views", async ({ page }) => {
  await setupApproved(page);
  await page.goto("/app/finance");
  await goLive(page);
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Finance views" });
  await expect(nav.getByRole("link")).toHaveText(["Money in and out", "Expenses", "Cash forecast", "Costs", "Business economics"]);
  await expect(nav.getByRole("link", { name: "Costs" })).toHaveAttribute("href", /\/app\/finance\?tab=costs/);
});
test("removed Analytics URLs preserve dates in the single Reporting page", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto(
    "/app/analytics/refunds?from=2026-10-01&to=2026-10-14&days=14",
  );
  await expect(page).toHaveURL(/app\/reports\?.*from=2026-10-01/);
  await expect(
    page.getByRole("heading", { name: "Reports", level: 1, exact: true }),
  ).toBeVisible();
  // The old in-page analytics period control is gone.
  await expect(page.getByLabel("Analytics period", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Refresh analysis" }),
  ).toHaveCount(0);
});
test("Events setup consolidates into Connections without in-page navigation", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/events");
  await expect(page).toHaveURL(/app\/integrations$/);
  await expect(
    page.getByRole("heading", { name: "Connections", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Tracking pages" }),
  ).toHaveCount(0);
});
