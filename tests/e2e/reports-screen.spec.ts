import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Reports library, views, schedules and data quality for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/reports?days=30");
    const screen = page.getByTestId("reports-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Demo scenario").selectOption(scenario);

    // Library: completeness, versions, export, public link create and revoke.
    const monthly = screen.getByTestId("report-rep-monthly");
    await expect(monthly).toContainText("Complete");
    await expect(screen.getByTestId("report-rep-ads")).toContainText("Partial");
    await expect(screen.getByTestId("report-rep-margins")).toContainText("Estimated");
    await monthly.getByRole("button", { name: "2 versions" }).click();
    await expect(monthly.getByRole("list", { name: "Versions of Monthly business review" })).toContainText("Refunds corrected");
    const [download] = await Promise.all([page.waitForEvent("download"), monthly.getByRole("button", { name: "Export CSV" }).click()]);
    expect(download.suggestedFilename()).toBe("rep-monthly.csv");
    const csv = await (await import("node:fs/promises")).readFile(await download.path(), "utf8");
    expect(csv).toContain("Revenue (EGP)");
    expect(csv).toContain(scenario === "bosta" ? "Courier-confirmed" : "Assumed");
    await monthly.getByRole("button", { name: "Export PDF" }).click();
    await expect(screen.getByTestId("reports-message")).toContainText("PDF export");
    await monthly.getByRole("button", { name: "Create public link" }).click();
    await expect(monthly.getByLabel("Public link for Monthly business review")).toHaveValue(/^https:\/\/app\.metrico\.live\/r\//);
    await monthly.getByRole("button", { name: "Revoke link" }).click();
    await expect(monthly.getByRole("button", { name: "Create public link" })).toBeVisible();

    // Saved views: personal and team, and saving a new one.
    await page.getByRole("tab", { name: "Saved views" }).click();
    await expect(page).toHaveURL(/tab=views/);
    await expect(screen.getByRole("heading", { name: "Personal views" })).toBeVisible();
    await expect(screen.getByRole("heading", { name: "Team views" })).toBeVisible();
    await screen.getByLabel("View name").fill("My weekly check");
    await screen.getByLabel("View scope").selectOption("team");
    await screen.getByRole("button", { name: "Save view" }).click();
    await expect(screen.getByRole("link", { name: "My weekly check" })).toBeVisible();

    // Scheduled: list, create with validation, next send.
    await page.getByRole("tab", { name: "Scheduled" }).click();
    await expect(screen.getByTestId("schedule-sch-1")).toContainText("Next send");
    await expect(screen.getByTestId("schedule-sch-1")).toContainText("example.test");
    if (scenario === "bosta") await expect(screen.getByTestId("schedule-sch-3")).toContainText("Failed");
    await screen.getByRole("button", { name: "New schedule" }).click();
    await screen.getByRole("button", { name: "Save schedule" }).click();
    await expect(screen.getByRole("alert")).toContainText("Give the schedule a name");
    await screen.getByLabel("Schedule name").fill("Friday summary");
    await screen.getByLabel("Recipients").fill("ceo@example.test, nope");
    await screen.getByRole("button", { name: "Save schedule" }).click();
    await expect(screen.getByRole("alert")).toContainText("Not an email address: nope");
    await screen.getByLabel("Recipients").fill("ceo@example.test");
    await screen.getByLabel("Weekday").selectOption("5");
    await screen.getByRole("button", { name: "Save schedule" }).click();
    await expect(screen.locator("strong", { hasText: "Friday summary" })).toBeVisible();
    await expect(screen.getByText("Every Friday at 09:00 · ceo@example.test")).toBeVisible();

    // Data quality: gaps with a fix link each.
    await page.getByRole("tab", { name: "Data quality" }).click();
    const list = screen.getByTestId("quality-list");
    await expect(list.getByTestId("gap-missing-cost").getByRole("link", { name: "Add cost" })).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
    await expect(list.getByTestId("gap-unknown-stock")).toBeVisible();
    await expect(list.getByTestId("gap-fx")).toBeVisible();
    if (scenario === "bosta") {
      await expect(list.getByTestId("gap-unmatched")).toBeVisible();
      await expect(list.getByTestId("gap-stale-tiktok")).toBeVisible();
    } else {
      await expect(list.getByTestId("gap-no-courier").getByRole("link", { name: "Connect Bosta" })).toBeVisible();
    }
  });
}

test("briefs and analytics routes redirect to Reports and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/reports/briefs?days=14");
  await expect(page).toHaveURL(/\/app\/reports\?days=14/);
  await page.goto("/app/analytics/sales?days=7");
  await expect(page).toHaveURL(/\/app\/reports\?days=7/);
  await expect(page.getByTestId("reports-screen")).toBeVisible();
});
