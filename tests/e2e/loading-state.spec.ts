import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* A slow read shows grey placeholder bars with the word Loading for screen readers, in light and in dark, and it is still when motion is reduced. */
for (const theme of ["light", "dark"] as const) {
  test(`a slow read shows the loading placeholder (${theme})`, async ({ page }) => {
    await setupApproved(page, {});
    for (const u of ["inventory*", "costs/returns/products*", "analytics/products/leaderboard*"]) await page.route(`**/v1/stores/store_test_1/${u}`, () => new Promise(() => {}));
    await page.goto("/app/business?tab=products");
    await goLive(page);
    if (theme === "dark") await page.getByRole("button", { name: "Switch to dark mode" }).click();
    const bars = page.getByTestId("loading-state").first();
    await expect(bars).toBeVisible();
    await expect(bars).toHaveAttribute("aria-busy", "true");
    await expect(bars.getByText("Loading…")).toHaveCount(1);
    const bg = await bars.locator(".mx-skeleton-bar").first().evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(bg).toContain("gradient");
  });
}

test("with reduced motion the placeholder does not animate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setupApproved(page, {});
  await page.route("**/v1/stores/store_test_1/inventory*", () => new Promise(() => {}));
  await page.goto("/app/business?tab=products");
  await goLive(page);
  const bar = page.getByTestId("loading-state").first().locator(".mx-skeleton-bar").first();
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
