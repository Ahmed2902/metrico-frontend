import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* AHM-319: Ads leads with ROAS, what moved it, driver tiles, the by-platform table and one tabbed drill-down card. */

type Mode = "no-courier" | "bosta";
async function open(page: Page, scenario: Mode, query = "") {
  await setupApproved(page, {});
  await page.goto(`/app/ads?days=30${query}`);
  await expect(page.getByTestId("ads-screen")).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  const board = page.getByTestId("ads-board");
  await expect(board).toBeVisible();
  return board;
}
/** Under the campaigns table: what moved ROAS, the by-platform table and the drill-downs. */
const detailOf = (page: Page) => page.getByTestId("ads-board-detail");
const tile = (board: ReturnType<Page["getByTestId"]>, label: string) => board.locator(".mx-metric", { has: board.page().locator(".mx-metric-label", { hasText: new RegExp(`^${label}$`) }) });

for (const scenario of ["bosta", "no-courier"] as const) {
  test.describe(`Ads board, ${scenario}`, () => {
    test("platform tabs, ROAS with what moved it, four driver tiles and two behind Show more", async ({ page }) => {
      const board = await open(page, scenario);
      await expect(board.getByRole("group", { name: "Platform" }).getByRole("button")).toHaveText(["All platforms", "Meta", "TikTok", "Google Ads"]);
      await expect(board.getByTestId("ads-roas")).toContainText(/\d\.\d\d×/);
      await expect(board.getByTestId("ads-drivers-empty")).toHaveCount(0);
      if (scenario === "bosta") await expect(board.getByTestId("ads-roas-delivered")).toContainText(/\d\.\d\d×/);
      else await expect(board.getByTestId("ads-roas-delivered")).toContainText("needs a courier");
      const grid = board.getByRole("group", { name: "Ad driver numbers" });
      await expect(grid.locator(".mx-metric")).toHaveCount(4);
      for (const label of ["Ad cost per sale", "CPM \\(cost per 1,000 views\\)", "Click rate", "Click to purchase"]) await expect(tile(board, label)).toHaveCount(1);
      await board.getByRole("button", { name: "Show more (2)" }).click();
      await expect(grid.locator(".mx-metric")).toHaveCount(6);
      await expect(detailOf(page).getByRole("table", { name: "Ads by platform" }).locator("tbody tr")).toHaveCount(3);
      await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
    });

    test("switching platform updates every card, keeps the platform in the URL and never shows a missing field as 0", async ({ page }) => {
      const board = await open(page, scenario);
      await board.getByRole("button", { name: "TikTok" }).click();
      await expect(page).toHaveURL(/platform=tiktok/);
      await expect(board).toHaveAttribute("data-platform", "tiktok");
      await expect(detailOf(page).getByRole("table", { name: "Ads by platform" }).locator("tbody tr")).toHaveCount(1);
      await board.getByRole("button", { name: "Show more (2)" }).click();
      await expect(tile(board, "Order value reported by the platform")).toContainText(/USD \d/);
      await expect(board.getByTestId("ads-roas-delivered")).toHaveCount(0);
      await detailOf(page).getByRole("tab", { name: "Click rate" }).click();
      await expect(page).toHaveURL(/driver=click-rate/);
      await page.reload();
      await expect(page.getByTestId("ads-board")).toHaveAttribute("data-platform", "tiktok");
      await expect(detailOf(page).getByRole("tab", { name: "Click rate" })).toHaveAttribute("aria-selected", "true");
    });

    test("the drill-down is one tabbed card, and click to purchase says which steps the platform does not report", async ({ page }) => {
      await open(page, scenario, "&platform=tiktok");
      const card = detailOf(page).getByRole("heading", { name: "Behind each driver" }).locator("xpath=ancestor::section[1]");
      await expect(card.getByRole("tab")).toHaveText(["CPM", "Click rate", "Click to purchase", "Order value"]);
      await card.getByRole("tab", { name: "Click to purchase" }).click();
      const steps = detailOf(page).getByTestId("ads-drill-steps");
      await expect(steps.locator("li[data-step='landing']")).toContainText("Not reported by this platform");
      await expect(steps.locator("li[data-step='cart']")).toContainText("Not reported by this platform");
      await expect(steps.locator("li[data-step='clicks']")).not.toContainText("Not reported");
      // Meta does report who reached the page.
      await page.getByTestId("ads-board").getByRole("button", { name: "Meta", exact: true }).click();
      await expect(steps.locator("li[data-step='landing']")).toContainText(/Landing page views\s*[\d,]+/);
      await card.getByRole("tab", { name: "Order value" }).click();
      await expect(detailOf(page).getByTestId("ads-drill-order-value")).toContainText("Units per order");
    });

    test("the existing Ads overview is still below", async ({ page }) => {
      await open(page, scenario);
      const screen = page.getByTestId("ads-screen");
      await expect(screen.getByText("Spend by channel", { exact: true })).toBeVisible();
      await expect(screen.getByText("Platform-reported vs Shopify results")).toBeVisible();
    });
  });
}

test("spend and ROAS share one chart by day, and the platform switch redraws it", async ({ page }) => {
  const board = await open(page, "no-courier");
  const chart = board.locator(".mx-compare-svg[data-mode='combo']");
  await expect(chart.locator("rect[data-layer='bar']")).toHaveCount(30);
  await expect(chart.locator("path[data-layer='line']")).toHaveCount(1);
  await expect(chart.locator("path[data-layer='line-previous']")).toHaveCount(1);
  await board.getByRole("button", { name: "TikTok", exact: true }).click();
  await expect(board).toHaveAttribute("data-platform", "tiktok");
  // The spend of each platform stays beside the chart, whichever is chosen.
  await expect(board.getByTestId("spend-by-channel").locator("li")).toHaveCount(3);
});

test("the demo shows every platform by day, also when the real store has connected none of them", async ({ page }) => {
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Metrico Test Store", myshopifyDomain: "stride-test-store.myshopify.com", currencyCode: "USD", ianaTimezone: "UTC", role: "OWNER", shopifyConnection: { status: "ACTIVE" }, metaConnection: null, tiktokConnection: null, googleAdsConnection: null }] } } } as never);
  await page.goto("/app/ads?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  await expect(page.getByTestId("ads-board")).toBeVisible();
  await page.getByRole("button", { name: /More from your ad accounts/ }).click();
  for (const provider of ["META", "TIKTOK", "GOOGLE_ADS"]) await expect(page.getByTestId(`chart-${provider}`)).toContainText(/EGP [\d,]+/);
  await expect(page.getByText(/not connected|Could not load/)).toHaveCount(0);
});

test("the campaigns table shows the server's verdict for a campaign it has one for, a dash for the others, and no column without verdicts", async ({ page }) => {
  await setupApproved(page, { "GET /v1/stores/store_test_1/advisor/verdicts": { json: { items: [
    { provider: "META", name: "Catalog sales", verdict: "SCALE", rule: "Above target." }, { provider: "META", name: "Prospecting, new customers", verdict: "CUT" },
    // One name twice on one platform cannot be told apart, so neither is shown.
    { provider: "TIKTOK", name: "Prospecting, best sellers", verdict: "SCALE" }, { provider: "TIKTOK", name: "Prospecting, best sellers", verdict: "CUT" },
  ], dataMode: { mode: "DEMO", simulated: true, readOnly: true } } } } as never);
  await page.goto("/app/ads?days=30");
  const table = page.getByTestId("ad-manager-table");
  await expect(table.getByRole("columnheader", { name: "What to do" })).toBeVisible();
  const row = (name: string) => table.locator("tbody tr", { hasText: name });
  await expect(row("Catalog sales").locator(".mx-badge")).toHaveText("Scale");
  await expect(row("Prospecting, new customers").locator(".mx-badge")).toHaveText("Cut");
  await expect(row("Prospecting, best sellers").locator(".mx-badge")).toHaveCount(0);
  await page.getByTestId("ad-manager").getByRole("button", { name: /^Ads/ }).click();
  await expect(table.getByRole("columnheader", { name: "What to do" })).toHaveCount(0);
});

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  for (const scenario of ["no-courier", "bosta"] as const) {
    const board = await open(page, scenario);
    await board.getByRole("button", { name: "Show more (2)" }).click();
    await page.screenshot({ path: `artifacts/visual/ads-${testInfo.project.name}-${scenario}.png`, fullPage: true });
  }
});
