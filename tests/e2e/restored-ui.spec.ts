import { expect, test } from "@playwright/test";
import { openWorkspaceNavigation, installSignedInApiMock } from "./helpers/mock-api";
import { commerceSnapshot } from "./helpers/commerce-fixture";
import { dashboard } from "./helpers/home-fixture";

test("original dashboard and Commerce navigation remain the main UI in both themes", async ({ page }, info) => {
  await installSignedInApiMock(page, {
    "GET /v1/stores/store_test_1/commerce/snapshot": { json: commerceSnapshot },
    "GET /v1/stores/store_test_1/analytics/dashboard": { json: dashboard },
    "GET /v1/stores/store_test_1/analytics/unified/home": { status: 503, json: { message: "No paid reporting available" } },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": { status: 503, json: { message: "No advertising findings available" } },
    "GET /v1/stores/store_test_1/analytics/advertising/unified": { status: 503, json: { message: "No paid reporting available" } },
  });
  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { name: "Know what changed before you decide what to do." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Revenue and commerce trend" })).toBeVisible();
  await expect(page.locator(".v3-metric-card").filter({ has: page.getByText("Shopify net revenue", { exact: true }) })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sales, stock and refund checks" })).toBeVisible();
  await expect(page.getByText("Everyday T-shirt / Medium: unavailable stock", { exact: true })).toBeVisible();
  await page.screenshot({ path: `artifacts/browser/restored-home-${info.project.name}.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => { localStorage.setItem("stride-workspace-theme-v2", "dark"); });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-stride-theme", "dark");
  await expect(page.getByRole("heading", { name: "Revenue and commerce trend" })).toBeVisible();
  await expect(page.getByText("Everyday T-shirt / Medium: unavailable stock", { exact: true })).toBeVisible();
  await page.screenshot({ path: `artifacts/browser/restored-home-dark-${info.project.name}.png`, fullPage: true });
  // The existing theme control remains available; all original charts use shared theme tokens.
  await page.goto("/app/products");
  await expect(page.getByRole("heading", { name: "Products", exact: true })).toBeVisible();
  await openWorkspaceNavigation(page);
  await expect(page.getByRole("navigation", { name: "Commerce views" }).getByRole("link", { name: "Inventory", exact: true })).toBeVisible();
});

test("old duplicate screen URLs resolve to the single canonical UI", async ({ page }) => {
  await installSignedInApiMock(page);
  await page.goto("/app/analytics/overview?days=7");
  await expect(page).toHaveURL(/\/app\/analytics\?days=7$/);
  await expect(page.getByRole("heading", { name: "Performance analytics" })).toBeVisible();
  await page.goto("/app/settings/data-quality/advertising");
  await expect(page).toHaveURL(/\/app\/settings\/data-quality$/);
});
