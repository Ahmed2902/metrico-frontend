import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";
test("Commerce has four sidebar pages and no secondary page menu", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/products");
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Commerce views" });
  await expect(nav.getByRole("link")).toHaveText([
    "Products",
    "Inventory",
    "Orders",
    "Reporting",
  ]);
  await expect(
    page.getByRole("link", { name: "Analytics", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("main nav")).toHaveCount(0);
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
    page.getByRole("heading", { name: "Commerce reporting", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Analytics period", { exact: true }),
  ).toHaveCount(1);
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
