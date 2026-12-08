import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { openWorkspaceNavigation } from "./helpers/mock-api";
test("Products has three sidebar views and no secondary page menu", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/products");
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Products views" });
  await expect(nav.getByRole("link")).toHaveText([
    "Performance",
    "Inventory",
    "Recommendations",
  ]);
  await expect(
    page.getByRole("link", { name: "Analytics", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("main nav")).toHaveCount(0);
});
test("on real data Products also has its Ad spend view in the sidebar, and it opens that tab", async ({ page }) => {
  await setupApproved(page);
  await page.goto("/app/products");
  await goLive(page);
  await openWorkspaceNavigation(page);
  const nav = page.getByRole("navigation", { name: "Products views" });
  await expect(nav.getByRole("link")).toHaveText(["Performance", "Ad spend", "Inventory", "Recommendations"]);
  await expect(nav.getByRole("link", { name: "Ad spend" })).toHaveAttribute("href", /\/app\/products\?tab=ads/);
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
