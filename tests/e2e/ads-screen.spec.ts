import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Ads renders every tab for the ${scenario} store with Preview data`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/ads?days=30");
    const screen = page.getByTestId("ads-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Ads" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

    // Overview: spend by channel, platform-reported vs Shopify (separate), data quality. 
    await expect(screen.getByText("Platform-reported revenue", { exact: true })).toBeVisible();
    await expect(screen.getByText("Shopify sales (all channels)", { exact: true })).toBeVisible();
    await expect(screen.getByText("Google Ads spend", { exact: true })).toBeVisible();
    await expect(screen.getByRole("table", { name: "Data quality by platform" })).toBeVisible();

    // The ad manager: four KPI cards, campaigns and ads in one table, column sets, filters, a totals row, read only.
    await expect(screen.getByTestId("ads-kpis")).toContainText("Total spend");
    await expect(screen.getByTestId("ads-kpis")).toContainText("Cost per purchase");
    const manager = screen.getByTestId("ad-manager");
    await expect(manager).toContainText("Read only");
    await expect(manager.getByText("Meta: Prospecting, summer")).toBeVisible();
    // A campaign opens the same side panel as an ad.
    await manager.getByRole("button", { name: "Open Meta: Prospecting, summer" }).click();
    await expect(page.getByTestId("ad-drawer")).toContainText("Every number");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("ad-drawer")).toHaveCount(0);
    await expect(manager.getByText("Profit after ads")).toHaveCount(0);
    await expect(manager.getByRole("columnheader", { name: "Sales after ad spend" })).toBeVisible();
    await expect(manager.getByTestId("ad-manager-table").locator("tfoot")).toContainText("Result from 7 campaigns");
    await expect(manager.getByRole("columnheader", { name: "ROAS" })).toBeVisible();
    await manager.getByRole("button", { name: "Funnel" }).click();
    await expect(manager.getByRole("columnheader", { name: "LPV rate" })).toBeVisible();
    await manager.getByRole("button", { name: "All columns" }).click();
    await expect(manager.getByRole("columnheader", { name: "Objective" })).toBeVisible();
    await manager.getByRole("group", { name: "Platform" }).getByRole("button", { name: /^TikTok/ }).click();
    await expect(manager.getByTestId("ad-manager-table").locator("tbody tr")).toHaveCount(2);
    await manager.getByRole("group", { name: "Platform" }).getByRole("button", { name: /^All/ }).click();
    await manager.getByRole("button", { name: /^Ads/ }).click();
    await expect(manager.getByTestId("ad-manager-table").locator("tfoot")).toContainText("Result from 12 ads");
    await expect(manager.getByRole("switch")).toHaveCount(0);
    // An ad opens a side panel with its artwork, headline numbers and every figure.
    await manager.getByTestId("ad-manager-table").getByRole("button").first().click();
    const adDrawer = page.getByTestId("ad-drawer");
    await expect(adDrawer).toContainText("Every number");
    await expect(adDrawer).toContainText("Purchase value");
    await expect(adDrawer).toContainText("not your Shopify orders");
    await page.keyboard.press("Escape");
    await manager.getByRole("button", { name: /^Campaigns/ }).click();

    // Creatives: spend and ROAS bars with artwork, the best ROAS line, and the table with the best third marked.
    await screen.getByRole("navigation", { name: "Ads sections" }).getByRole("link", { name: "Creatives" }).click();
    await expect(page).toHaveURL(/tab=creatives/);
    await expect(screen.getByTestId("creatives-bars")).toBeVisible();
    await expect(screen.getByTestId("best-roas")).toContainText("Best ROAS");
    await expect(screen.getByTestId("creatives-table").locator("td[data-best='true']").first()).toBeVisible();
    await screen.getByRole("button", { name: "Gallery" }).click();
    await expect(screen.getByTestId("creatives-gallery")).toBeVisible();

    // Regions: courier rule.
    await screen.getByRole("navigation", { name: "Ads sections" }).getByRole("link", { name: "Regions" }).click();
    await expect(page).toHaveURL(/tab=regions/);
    const regions = screen.getByRole("table", { name: "Regions" });
    await expect(regions).toContainText("Giza");
    if (scenario === "bosta") {
      await expect(regions.getByText("Connect a courier to see this")).toHaveCount(0);
    } else {
      await expect(regions.getByText("Connect a courier to see this").first()).toBeVisible();
    }
    // The value state is not drawn as a badge.
    await expect(regions.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
  });
}

test("Ads spend matches Home ad spend for the same period", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=14");
  const homeSpend = (await page.getByTestId("home-kpis").locator(".mx-metric", { has: page.locator(".mx-metric-label", { hasText: /^Ad spend$/ }) }).locator(".mx-metric-value").innerText()).trim();
  await page.goto("/app/ads?days=14");
  // The top tile and the chart's headline are the same number as Home.
  await expect(page.getByTestId("ads-kpis").locator(".mx-kpi", { hasText: /^Total spend/ }).locator(".mx-value-number")).toHaveText(homeSpend);
  await expect(page.getByTestId("ads-spend").locator("strong")).toHaveText(homeSpend);
});

test("current campaign and ad routes redirect to the Ads tabs and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/ads/campaigns?days=7");
  await expect(page).toHaveURL(/\/app\/ads\?.*days=7/);
  await expect(page).toHaveURL(/days=7/);
  await page.goto("/app/ads/ads?days=7");
  await expect(page).toHaveURL(/\/app\/ads\?.*tab=creatives/);
  await page.goto("/app/ads/campaigns/c-meta-retarget?days=7");
  await expect(page).toHaveURL(/campaignId=c-meta-retarget/);
  await expect(page.getByTestId("campaign-drawer")).toBeVisible();
  await page.goto("/app/mappings");
  await expect(page).toHaveURL(/tab=creatives/);
});
