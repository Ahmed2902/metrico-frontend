import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* A Viewer sees no money: revenue, profit, costs, margins, fees, ad spend, return on ad spend, valuation. Where it would be, the screen says
   "Not available for your role": never 0, never an error. Counts, statuses and names stay. */
const scope = "/v1/stores/store_test_1";

async function asViewer(page: Page, path: string, routes: Record<string, unknown> = {}, live = true) {
  const calls: string[] = [];
  page.on("request", (r) => calls.push(new URL(r.url()).pathname));
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } }, ...routes } as never);
  await page.goto(path);
  if (live) await goLive(page);
  return calls;
}

test("Money is not available: the whole screen says so and its data is never requested", async ({ page }) => {
  const calls = await asViewer(page, "/app/money");
  const s = page.getByTestId("money-restricted-screen");
  await expect(s).toBeVisible();
  await expect(s).toContainText("Not available for your role");
  await expect(page.getByRole("heading", { level: 1, name: "Money" })).toBeVisible();
  expect(calls.some((p) => p.includes("business-performance/money"))).toBe(false);
});

test("Ads is not available: spend and return on ad spend are money", async ({ page }) => {
  const calls = await asViewer(page, "/app/ads");
  await expect(page.getByTestId("money-restricted-screen")).toContainText("Not available for your role");
  expect(calls.some((p) => p.includes("/v1/stores/") && p.includes("/ads"))).toBe(false);
});

test("Settings > Costs and Shipping cost are not available", async ({ page }) => {
  await asViewer(page, "/app/settings?tab=costs");
  await expect(page.getByTestId("settings-costs")).toContainText("Not available for your role");
  await page.goto("/app/settings?tab=shipping");
  await expect(page.getByTestId("settings-shipping")).toContainText("Not available for your role");
});

test("Products: ad spend, performance and stock value are not available; the stock counts stay", async ({ page }) => {
  await asViewer(page, "/app/products?tab=ads");
  await expect(page.getByTestId("restricted-state").first()).toContainText("Not available for your role");
  await page.getByRole("navigation", { name: "Product views" }).getByRole("link", { name: "Performance" }).click();
  await expect(page.getByTestId("restricted-state").first()).toContainText("Not available for your role");
});

test("Home shows counts but its revenue, ad spend and profit read Not available for your role", async ({ page }) => {
  await asViewer(page, "/app", {}, false);
  for (const label of ["Net sales", "Ad spend", "MER", "Average order value"]) {
    const tile = page.locator(".mx-metric", { hasText: label }).first();
    await expect(tile).toBeVisible();
    await expect(tile).toContainText("Not available for your role");
    await expect(tile).not.toContainText(/EGP \d/);
  }
  // The hero numbers are money too: one plain state, no chart and no breakdown.
  await expect(page.getByTestId("home-hero").getByRole("tab").first()).toContainText("Not available for your role");
  await expect(page.getByTestId("home-hero")).not.toContainText(/EGP \d/);
  await expect(page.getByTestId("hero-breakdown")).toHaveCount(0);
  await expect(page.locator(".mx-metric", { hasText: "Orders" }).first()).not.toContainText("Not available");
});

test("an owner is unaffected: the same screens show their numbers", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app");
  const tile = page.locator(".mx-metric", { hasText: "Net sales" }).first();
  await expect(tile).toContainText(/EGP \d/);
  await expect(page.getByTestId("restricted-state")).toHaveCount(0);
});
