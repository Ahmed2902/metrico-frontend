import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Motion: things slide or fade in with the shared curves, a collapsed section is really closed, a number glides and settles on the exact value, and none of it moves when motion is reduced. */
const animation = (loc: import("@playwright/test").Locator) => loc.evaluate((el) => getComputedStyle(el).animationName);

test("a drawer slides in and its backdrop fades in", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders?orderId=some-order");
  const drawer = page.getByTestId("order-drawer-live");
  await expect(drawer).toBeVisible();
  expect(await animation(page.locator(".mx-drawer"))).toBe("mx-slide-in-end");
  expect(await animation(page.locator(".mx-drawer-backdrop"))).toBe("mx-fade-in");
});

test("tab panels fade in, without moving: a moving panel would carry a drawer opened from it", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/reports");
  await expect(page.locator(".mx-tabpanel").first()).toBeVisible();
  expect(await animation(page.locator(".mx-tabpanel").first())).toBe("mx-fade-in");
});

test("with reduced motion nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setupApproved(page, {});
  await page.goto("/app/orders?orderId=some-order");
  await expect(page.getByTestId("order-drawer-live")).toBeVisible();
  expect(await animation(page.locator(".mx-drawer"))).toBe("none");
  expect(await animation(page.locator(".mx-drawer-backdrop"))).toBe("none");
});

test("a collapsed section is invisible and cannot be tabbed into; opening it shows it", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  const section = page.locator(".mx-collapsible").first();
  await expect(section).toBeVisible();
  const button = section.locator(".mx-collapsible-title button");
  const body = section.locator(".mx-collapsible-body");
  if ((await button.getAttribute("aria-expanded")) === "true") await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(body).toHaveAttribute("inert", "");
  await expect.poll(() => body.evaluate((el) => getComputedStyle(el).visibility)).toBe("hidden");
  await button.click();
  await expect(body).not.toHaveAttribute("inert", "");
  await expect.poll(() => body.evaluate((el) => getComputedStyle(el).visibility)).toBe("visible");
});

test("a key number settles on a real value after the range changes, never NaN", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  const value = page.locator(".mx-metric-value").first();
  await expect(value).toBeVisible();
  await page.getByRole("button", { name: "Last 7 days" }).click();
  await page.waitForTimeout(1200);
  const settled = await value.innerText();
  expect(settled).not.toMatch(/NaN|undefined|Infinity/);
  await page.waitForTimeout(500);
  expect(await value.innerText()).toBe(settled);
});
