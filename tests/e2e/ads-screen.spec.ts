import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("Ads spend matches Home ad spend for the same period", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=30");
  const homeSpend = (await page.getByTestId("home-kpis").locator(".mx-metric", { has: page.locator(".mx-metric-label", { hasText: /^Ad spend$/ }) }).locator(".mx-metric-value").innerText()).trim();
  await page.goto("/app/ads?days=30");
  // The top tile and the chart's headline are the same number as Home.
  await expect(page.getByTestId("ads-kpis").locator(".mx-kpi", { hasText: /^Total spend/ }).locator(".mx-value-number")).toHaveText(homeSpend);
  await expect(page.getByTestId("ads-spend").locator("strong")).toHaveText(new RegExp(homeSpend.replace(/^\D+/, "")));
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
  await page.goto("/app/mappings");
  await expect(page).toHaveURL(/tab=creatives/);
});
