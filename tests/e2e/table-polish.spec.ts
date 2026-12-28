import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Tables: a long one scrolls inside its card with its column names kept in view, row density is a choice kept on this device, and a short table gets neither. */
test("a long table keeps its column names in view and can be scrolled from the keyboard", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  const wrap = page.locator(".mx-table-wrap[data-long]").first();
  await expect(wrap).toBeVisible();
  await expect(wrap).toHaveAttribute("role", "region");
  await expect(wrap).toHaveAttribute("tabindex", "0");
  expect(await wrap.locator("thead th").first().evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  const box = (await wrap.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(680 + 2);
  const before = await wrap.evaluate((el) => el.scrollTop);
  await wrap.evaluate((el) => { el.scrollTop = 300; });
  const th = wrap.locator("thead th").first();
  const top = (await th.boundingBox())!.y, wrapTop = (await wrap.boundingBox())!.y;
  expect(before).toBe(0);
  expect(Math.abs(top - wrapTop)).toBeLessThan(3);
});

test("row density switches to compact, shrinks the rows, is remembered after a reload, and a short table has no switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business?tab=products");
  const wrap = page.locator(".mx-table-wrap").first();
  const toggle = page.getByRole("button", { name: "Comfortable rows" }).first();
  await expect(toggle).toBeVisible();
  const row = wrap.locator("tbody tr").first();
  const tall = (await row.boundingBox())!.height;
  await toggle.click();
  await expect(page.getByRole("button", { name: "Compact rows" }).first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-table-density", "compact");
  expect((await row.boundingBox())!.height).toBeLessThan(tall);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-table-density", "compact");
  await page.goto("/app/ads");
  await expect(page.locator(".mx-table-wrap").first()).toBeVisible();
  const short = page.locator(".mx-table-wrap").filter({ has: page.locator("tbody tr") }).filter({ hasNot: page.locator("tbody tr:nth-child(7)") }).first();
  if (await short.count()) await expect(short.locator("xpath=preceding-sibling::div[contains(@class,'mx-table-tools')]")).toHaveCount(0);
});
