import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { balances, cashOn, demoMode, forecast } from "./helpers/cash-fixture";

/* Business (five tabs) and Finance (five tabs): each tab is one page with the title, the pill strip and the data; nothing from the embedded screens' own header or tab strip repeats. */
const BUSINESS = [["overview", "Business overview"], ["products", "Products"], ["customers", "Customers"], ["funnel", "Funnel analysis"], ["delivery", "Delivery"]] as const;
const FINANCE = [["money", "Money in and out"], ["entries", "Expenses"], ["returns", "Returns to check"], ["cash", "Cash forecast"], ["costs", "Costs"], ["economics", "Business economics"]] as const;

for (const [area, tabs] of [["business", BUSINESS], ["finance", FINANCE]] as const) {
  test(`${area}: every tab is one page with one title and one pill strip`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const cash = "GET /v1/stores/store_test_1/business-performance/cash-";
    await setupApproved(page, { ...cashOn, [`${cash}forecast`]: { json: { ...forecast(), dataMode: demoMode } }, [`${cash}balances`]: { json: { ...balances(), dataMode: demoMode } } });
    for (const [id, title] of tabs) {
      await page.goto(`/app/${area}?tab=${id}`);
      await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toHaveCount(1);
      const strip = page.getByRole("navigation", { name: `${area === "business" ? "Business" : "Finance"} sections` });
      await expect(strip.getByRole("link")).toHaveCount(tabs.length);
      await expect(strip.locator("[aria-current=page]")).toHaveAttribute("data-tab", id);
      await expect(page.getByText("Could not load")).toHaveCount(0);
      await page.waitForTimeout(600);
      await page.screenshot({ path: `artifacts/visual/${area}-${id}-${info.project.name}.png`, fullPage: true });
    }
  });
}

test("the pill strip moves between tabs and keeps the date filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business?days=7&compare=none");
  await page.getByRole("navigation", { name: "Business sections" }).getByRole("link", { name: "Delivery" }).click();
  await expect(page).toHaveURL(/tab=delivery/);
  await expect(page).toHaveURL(/days=7/);
  await expect(page.getByRole("heading", { level: 1, name: "Delivery", exact: true })).toBeVisible();
});

test("the header date control replaces the grey filter bar: presets, a range pill, no currency", async ({ page }) => {
  await setupApproved(page, {});
  for (const path of ["/app/business", "/app/finance?tab=costs"]) {
    await page.goto(path);
    await expect(page.getByTestId("shared-filters")).toHaveCount(0);
    await expect(page.getByLabel("Currency", { exact: true })).toHaveCount(0);
    await expect(page.getByTestId("filter-timezone")).toHaveCount(0);
  }
  await page.goto("/app/business");
  const control = page.getByTestId("date-range-control");
  await control.getByRole("button", { name: "Last 7 days" }).click();
  await expect(page).toHaveURL(/days=7/);
  await expect(control.getByRole("button", { name: "Last 7 days" })).toHaveAttribute("aria-pressed", "true");
  await control.getByRole("button", { name: "Yesterday" }).click();
  await expect(page).toHaveURL(/from=(\d{4}-\d{2}-\d{2})&to=\1/);
  await expect(control.getByRole("button", { name: "Yesterday" })).toHaveAttribute("aria-pressed", "true");
  await control.getByRole("button", { name: "Today" }).click();
  await expect(control.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  await control.getByTestId("date-range-pill").click();
  await expect(page.getByRole("dialog", { name: "Choose dates" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Choose dates" })).toHaveCount(0);
});

test("Home uses the same date control, not the grey Period / Compare / Currency bar", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await expect(page.getByTestId("date-range-control")).toBeVisible();
  await expect(page.getByLabel("Period", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Currency", { exact: true })).toHaveCount(0);
  await expect(page.getByTestId("filter-timezone")).toHaveCount(0);
});
