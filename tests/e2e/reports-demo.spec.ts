import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Reports on the server's demo store: the same screens as real data, everything readable and nothing to change. */
for (const scenario of ["no-courier", "bosta"] as const) {
  test(`the ${scenario} demo store has reports, links and schedules to read, and none can be changed`, async ({ page }) => {
    const writes: string[] = [];
    page.on("request", (r) => { if (/\/v1\/stores\//.test(r.url()) && r.method() !== "GET" && r.method() !== "OPTIONS") writes.push(`${r.method()} ${r.url()}`); if (/\/members$/.test(r.url()) && /tab=scheduled/.test(page.url())) writes.push("members"); });
    await setupApproved(page, {});
    await page.addInitScript((s) => sessionStorage.setItem("metrico:demo-scenario:store_test_1", s), scenario);
    await page.goto("/app/reports");
    await expect(page.getByTestId("preview-data-badge")).toBeVisible();
    const cards = page.getByTestId("report-list").locator("li");
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(3);
    await expect(page.getByTestId("report-create")).toContainText("Demo data cannot be changed.");
    await expect(page.getByRole("button", { name: "Make the report" })).toBeDisabled();

    // Every newer type has an example, and the ready-made ones stand under their headings.
    for (const name of ["Ads report", "Stock and reorder", "Product profit", "Customers", "Month-end pack"]) await expect(cards.getByRole("button", { name, exact: true }).first()).toBeVisible();

    await page.goto("/app/reports?tab=scheduled");
    await expect(page.getByTestId("report-templates").getByRole("heading", { level: 3 })).toHaveText(["Your business", "Money", "Ads", "Stock and products", "Customers", "Delivery"]);
    await expect(page.getByTestId("schedule-list").locator("li[data-enabled]").first()).toBeVisible();
    for (const name of ["New schedule", "Edit", "Turn on", "Email me a sample"]) await expect(page.getByRole("button", { name, exact: true }).first()).toBeDisabled();

    await page.goto("/app/reports?tab=quality");
    await expect(page.getByTestId("dq-overall")).toContainText("Trust score");
    expect(writes).toEqual([]);
  });
}

test("old addresses of briefs and analytics open Reports and keep the period", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/reports/briefs?days=14");
  await expect(page).toHaveURL(/\/app\/reports\?days=14/);
  await page.goto("/app/analytics/sales?days=7");
  await expect(page).toHaveURL(/\/app\/reports\?days=7/);
  await expect(page.getByTestId("reports-screen")).toBeVisible();
});
