import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Advisor renders the ${scenario} store: grouped findings, evidence drawer, local status`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/advisor");
    const screen = page.getByTestId("advisor-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Advisor" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Demo scenario").selectOption(scenario);
    for (const group of ["Ads", "Products", "Money", "Delivery", "Customers", "Data quality"]) await expect(screen.getByRole("heading", { name: group, exact: true })).toBeVisible();
    const fatigue = screen.getByTestId("finding-fatigue");
    await expect(fatigue).toContainText("Estimated impact");
    await expect(fatigue).toContainText("Next check:");
    await expect(fatigue).toContainText("Data as of");
    if (scenario === "bosta") {
      await expect(screen.getByTestId("finding-refusals")).toBeVisible();
      await expect(screen.getByTestId("finding-connect-courier")).toHaveCount(0);
    } else {
      await expect(screen.getByTestId("finding-connect-courier")).toBeVisible();
      await expect(screen.getByTestId("finding-refusals")).toHaveCount(0);
    }

    // Evidence drawer: numbers with sources and a link to the screen that shows them.
    await fatigue.getByRole("button", { name: "View evidence" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByTestId("evidence-drawer")).toContainText("Spend on fatigued creatives");
    await expect(drawer.getByRole("link", { name: "Open Ads" })).toHaveAttribute("href", /\/app\/ads\?.*tab=creatives/);
    await expect(fatigue).toHaveAttribute("data-status", "seen");

    // Status changes work locally.
    await drawer.getByRole("button", { name: "Mark done" }).click();
    await page.keyboard.press("Escape");
    await expect(screen.getByTestId("finding-fatigue")).toHaveCount(0);
    await screen.getByLabel("Show findings").selectOption("all");
    await expect(screen.getByTestId("finding-fatigue")).toHaveAttribute("data-status", "done");

    await screen.getByTestId("finding-stock").getByRole("button", { name: "View evidence" }).click();
    await page.getByLabel("Dismiss reason").selectOption("Already handled");
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(screen.getByTestId("finding-stock")).toHaveAttribute("data-status", "dismissed");
    await expect(screen.getByTestId("finding-stock")).toContainText("Dismissed: Already handled");

    await screen.getByTestId("finding-repeat").getByRole("button", { name: "View evidence" }).click();
    await page.getByRole("button", { name: "Snooze", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(screen.getByTestId("finding-repeat")).toHaveAttribute("data-status", "snoozed");
    await expect(screen.getByTestId("finding-repeat")).toContainText("Snoozed until");

    // Ask your AI: a short prompt that names the finding ID.
    await screen.getByTestId("finding-tracking").getByRole("button", { name: "Ask your AI about this" }).click();
    await expect(screen.getByTestId("ai-prompt")).toContainText('"tracking"');

    // Advice only: nothing claims to change ads, orders or shipments.
    const labels = await screen.getByRole("button").allInnerTexts();
    expect(labels.join(" | ")).not.toMatch(/pause|apply|change budget|cancel order|ship/i);
  });
}

test("a finding linked from Home opens at its place in the Advisor", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await page.getByTestId("home-screen").getByRole("link", { name: /creatives look fatigued/ }).click();
  await expect(page).toHaveURL(/\/app\/advisor.*#fatigue/);
  await expect(page.getByTestId("finding-fatigue")).toBeVisible();
});
