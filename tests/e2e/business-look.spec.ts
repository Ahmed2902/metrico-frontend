import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Business in the new look: nothing is out of reach inside a tab, nothing starts closed, and each tab fits the screen. */
const TABS = ["overview", "products", "customers", "funnel", "delivery"] as const;
async function open(page: Page, tab: (typeof TABS)[number], scenario = "bosta") {
  await setupApproved(page, {});
  await page.goto(`/app/business?days=30${tab === "overview" ? "" : `&tab=${tab}`}`);
  await page.getByLabel("Data shown").selectOption(scenario);
  await expect(page.getByTestId(`business-${tab}`).locator(".mx-card").first()).toBeVisible();
}

for (const scenario of ["bosta", "no-courier"]) for (const tab of TABS) {
  test(`${tab} opens with every section open and no sideways scroll (${scenario})`, async ({ page, isMobile }) => {
    await open(page, tab, scenario);
    await expect(page.locator(".mx-collapsible-title button[aria-expanded='false']")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // The open tab can be seen in the strip, also on a phone where the strip is wider than the screen.
    const current = page.getByRole("navigation", { name: "Business sections" }).locator("[aria-current='page']");
    await expect(current).toBeInViewport({ ratio: 0.95 });
    if (!isMobile) await expect(page.getByRole("navigation", { name: "Business views" }).locator("[aria-current='page']")).toHaveCount(1);
  });
}

test("cards inside Business keep their own tabs", async ({ page }) => {
  await open(page, "customers");
  await page.getByRole("tab", { name: "By first product" }).click();
  await expect(page.getByRole("table", { name: "New customers by first product" })).toBeVisible();
  await open(page, "overview");
  await page.getByRole("tab", { name: "Store funnel" }).click();
  await expect(page.getByRole("list", { name: "Store funnel" })).toBeVisible();
});

test("a month no cohort has reached is left out of the retention line, not drawn as 0", async ({ page }) => {
  await open(page, "customers");
  const reached = await page.getByTestId("cohort-table").locator("tbody tr").evaluateAll((rows) => Math.max(...rows.map((r) => r.querySelectorAll("td.mx-cohort-cell").length)));
  expect(reached).toBeLessThan(13);
  const card = page.getByRole("heading", { name: "Average retention by month since first order" }).locator("xpath=ancestor::section[1]");
  await expect(card).toContainText(`M${reached - 1}`);
  await expect(card).not.toContainText("M12");
});

test("without a courier, sales say delivery is assumed", async ({ page }) => {
  for (const tab of ["overview", "products"] as const) {
    await open(page, tab, "no-courier");
    await expect(page.getByTestId("metric-note").first()).toHaveText("Delivery assumed: no courier connected");
  }
  await open(page, "products");
  await expect(page.getByTestId("metric-note")).toHaveCount(0);
});

test("both columns of the device table can be read", async ({ page }) => {
  await open(page, "funnel");
  const wrap = page.getByTestId("device-breakdown").locator(".mx-table-wrap");
  expect(await wrap.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
