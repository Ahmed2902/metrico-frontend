import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* On real data nothing is sample data: no "Preview data" badge and no sample table on any screen or tab a person can reach.
   (A store with no Shopify connection starts on demo data by design; this is the store that chose, or has, real data.) */
const ROUTES = [
  "/app/overview", "/app/advisor", "/app/ads", "/app/ads?tab=campaigns", "/app/ads?tab=groups", "/app/ads?tab=creatives", "/app/ads?tab=regions",
  "/app/tracking", "/app/tracking?tab=funnel", "/app/tracking?tab=attribution",
  "/app/products", "/app/products?tab=ads", "/app/products?tab=inventory", "/app/products?tab=recommendations",
  "/app/customers", "/app/money", "/app/money?tab=performance", "/app/orders", "/app/orders?tab=delivery",
  "/app/reports", "/app/reports?tab=views", "/app/reports?tab=scheduled", "/app/reports?tab=quality",
  "/app/integrations", "/app/integrations?tab=ai",
  "/app/settings", "/app/settings?tab=brain", "/app/settings?tab=costs", "/app/settings?tab=shipping", "/app/settings?tab=team", "/app/settings?tab=billing", "/app/settings?tab=history",
];

test("no screen or tab shows the Preview data badge or a sample table on real data", async ({ page }) => {
  test.setTimeout(240_000);
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await goLive(page);
  const leaks: string[] = [];
  for (const route of ROUTES) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    const badges = await page.getByTestId("preview-data-badge").count();
    const sample = await page.getByTestId("source-status").count();
    if (badges > 0 || sample > 0) leaks.push(`${route} (badge ${badges}, sample status table ${sample})`);
  }
  expect(leaks).toEqual([]);
});

test("the Saved views tab on real data points to each screen's Saved views button instead of listing sample views", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/reports?tab=views");
  await goLive(page);
  await expect(page.getByTestId("reports-views-live")).toContainText("Your saved views are on each screen");
  await expect(page.getByText("Personal views")).toHaveCount(0);
  await expect(page.getByText("Team views")).toHaveCount(0);
});

test("on demo data the Saved views tab still shows its sample views, labelled as preview", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/reports?tab=views");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await expect(page.getByText("Personal views")).toBeVisible();
});
