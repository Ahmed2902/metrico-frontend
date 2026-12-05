import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Ads renders every tab for the ${scenario} store with Preview data`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/ads?days=30");
    const screen = page.getByTestId("ads-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Ads" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Demo scenario").selectOption(scenario);

    // Overview: spend by channel, platform-reported vs Shopify (separate), data quality. Google is always Beta.
    await expect(screen.getByText("Platform-reported revenue", { exact: true })).toBeVisible();
    await expect(screen.getByText("Shopify sales (all channels)", { exact: true })).toBeVisible();
    await expect(screen.getByText("Google Ads (Beta) spend", { exact: true })).toBeVisible();
    await expect(screen.getByText("Google Ads", { exact: true })).toHaveCount(0);
    await expect(screen.getByRole("table", { name: "Data quality by platform" })).toBeVisible();

    // Campaigns tab and detail drawer.
    await page.getByRole("tab", { name: "Campaigns" }).click();
    await expect(page).toHaveURL(/tab=campaigns/);
    await screen.getByRole("button", { name: "Meta: Prospecting, summer" }).click();
    const drawer = page.getByTestId("campaign-drawer");
    await expect(drawer).toContainText("platform-reported, not Shopify revenue");
    await page.keyboard.press("Escape");

    // Creatives tab: thumbnails, top creatives, fatigue flag, creative drawer.
    await page.getByRole("tab", { name: "Ads and creatives" }).click();
    await expect(screen.getByText("Top creatives of the week")).toBeVisible();
    await expect(screen.getByText("Fatigued: refresh soon").first()).toBeVisible();
    await expect(screen.getByRole("img", { name: /Creative preview/ }).first()).toBeVisible();
    await screen.getByRole("button", { name: "Open Linen shirt, studio loop" }).first().click();
    await expect(page.getByTestId("creative-drawer")).toContainText("Frequency");
    await page.keyboard.press("Escape");

    // Regions: courier rule.
    await page.getByRole("tab", { name: "Regions" }).click();
    await expect(page).toHaveURL(/tab=regions/);
    const regions = screen.getByRole("table", { name: "Regions" });
    await expect(regions).toContainText("Giza");
    if (scenario === "bosta") {
      await expect(regions.getByText("Courier-confirmed").first()).toBeVisible();
      await expect(regions.getByText("Connect a courier to see this")).toHaveCount(0);
    } else {
      await expect(regions.getByText("Assumed").first()).toBeVisible();
      await expect(regions.getByText("Connect a courier to see this").first()).toBeVisible();
    }
    await expect(regions.getByText("Estimated").first()).toBeVisible();
  });
}

test("Ads spend matches Home ad spend for the same period", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=14");
  const homeSpend = await page.getByTestId("home-screen").locator(".mx-kpi", { hasText: "Ad spend" }).locator(".mx-value-number").innerText();
  await page.goto("/app/ads?days=14");
  await expect(page.getByTestId("ads-screen").locator(".mx-kpi", { hasText: /^Ad spend/ }).locator(".mx-value-number")).toHaveText(homeSpend);
});

test("current campaign and ad routes redirect to the Ads tabs and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/ads/campaigns?days=7");
  await expect(page).toHaveURL(/\/app\/ads\?.*tab=campaigns/);
  await expect(page).toHaveURL(/days=7/);
  await page.goto("/app/ads/ads?days=7");
  await expect(page).toHaveURL(/\/app\/ads\?.*tab=creatives/);
  await page.goto("/app/ads/campaigns/c-meta-retarget?days=7");
  await expect(page).toHaveURL(/campaignId=c-meta-retarget/);
  await expect(page.getByTestId("campaign-drawer")).toBeVisible();
  await page.goto("/app/mappings");
  await expect(page).toHaveURL(/tab=creatives/);
});
