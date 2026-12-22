import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";

/* The look of the app, in both themes: a floating sidebar with one clear current page, grey cards on the canvas, tables on a tile inside them, and no page that scrolls sideways. */
for (const theme of ["light", "dark"] as const) {
  test(`${theme}: cards stand out from the canvas, the current page is readable, nothing scrolls sideways`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript((t) => { localStorage.setItem("stride-workspace-theme-v2", t); }, theme);
    await setupApproved(page, {});
    for (const path of ["/app/overview", "/app/finance", "/app/orders"]) {
      await page.goto(path);
      await expect(page.locator(".mx-card").first()).toBeVisible();
      const seen = await page.evaluate(() => {
        const bg = (s: string) => getComputedStyle(document.querySelector(s)!).backgroundColor;
        const card = [...document.querySelectorAll(".mx-card")].find((c) => !c.parentElement!.closest(".mx-card"))!;
        return { canvas: bg(".app-shell"), card: getComputedStyle(card).backgroundColor, sideways: document.documentElement.scrollWidth - window.innerWidth };
      });
      expect(seen.card, path).not.toBe(seen.canvas);
      expect(seen.sideways, path).toBeLessThanOrEqual(0);
    }
    await openWorkspaceNavigation(page);
    const active = page.locator(".mx-nav-item.active");
    await expect(active).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(active).toHaveCSS("background-color", "rgb(37, 99, 235)");
    await expect(page.getByTestId("store-name")).toBeVisible();
  });
}

test("a courier-only headline wraps inside its tile", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.locator(".mx-hero-courier").first()).toBeVisible();
  const spill = await page.locator(".mx-hero-tab").evaluateAll((tabs) => tabs.map((t) => t.scrollWidth - t.clientWidth));
  for (const over of spill) expect(over).toBeLessThanOrEqual(1);
});

test("the store and the search each have one place", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await expect(page.getByTestId("store-name")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Search pages, actions and products" })).toHaveCount(1);
});
