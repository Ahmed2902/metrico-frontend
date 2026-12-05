import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const STEPS = ["shopify", "shipping", "fees", "costs", "brain", "ads", "courier", "ai"];

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Home shows a half-finished setup checklist for ${scenario}`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/overview");
    await page.getByLabel("Demo scenario").selectOption(scenario);
    const home = page.getByTestId("home-screen");
    await expect(home.getByTestId("preview-data-badge")).toBeVisible();
    const card = home.getByTestId("setup-checklist");
    await expect(card).toBeVisible();
    // Collapsed by default so the dashboard stays on screen: the next step is still shown.
    await expect(card.locator("li.mx-setup-step")).toHaveCount(0);
    await expect(card.getByText("Next:")).toBeVisible();
    await page.getByRole("button", { name: "Show checklist" }).click();
    await expect(card.locator("li.mx-setup-step")).toHaveCount(8);
    for (const id of STEPS) await expect(card.locator(`li[data-step="${id}"]`)).toBeVisible();
    // Half-finished: some done, some still to do.
    expect(await card.locator('li[data-status="done"]').count()).toBeGreaterThan(0);
    expect(await card.locator('li[data-status="todo"]').count()).toBeGreaterThan(0);
    await expect(card.locator('li[data-step="courier"]')).toContainText("(optional)");
    await expect(card.locator('li[data-step="courier"]')).toHaveAttribute("data-status", scenario === "bosta" ? "done" : "todo");
    await expect(card.locator('li[data-step="brain"]')).toHaveAttribute("data-status", scenario === "bosta" ? "done" : "todo");
    await expect(card.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", /^\d+$/);
    // Each step links to where it is done.
    await expect(card.locator('li[data-step="fees"] a')).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
    await expect(card.locator('li[data-step="costs"] a')).toHaveAttribute("href", /\/app\/settings\?tab=costs/);
    await expect(card.locator('li[data-step="brain"] a')).toHaveAttribute("href", /\/app\/settings\?tab=brain/);
    await expect(card.locator('li[data-step="shipping"] a')).toHaveAttribute("href", /\/app\/settings\?tab=shipping/);
    await expect(card.locator('li[data-step="ads"] a')).toHaveAttribute("href", /\/app\/integrations/);
  });
}

test("Setup checklist: skip, undo, collapse, and hide once complete", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/overview");
  await page.getByLabel("Demo scenario").selectOption("bosta");
  const card = page.getByTestId("setup-checklist");
  const progress = card.getByRole("progressbar", { name: "Setup progress" });
  await page.getByRole("button", { name: "Show checklist" }).click();
  const before = Number(await progress.getAttribute("aria-valuenow"));
  // Done steps cannot be skipped; to-do steps can.
  await expect(card.locator('li[data-step="shopify"]').getByRole("button", { name: /^Skip/ })).toHaveCount(0);
  await card.getByRole("button", { name: /^Skip: Add fee rules/ }).click();
  await expect(card.locator('li[data-step="fees"]')).toHaveAttribute("data-status", "skipped");
  expect(Number(await progress.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
  await card.getByRole("button", { name: /^Restore: Add fee rules/ }).click();
  await expect(card.locator('li[data-step="fees"]')).toHaveAttribute("data-status", "todo");
  // Collapse keeps the progress bar and hides the steps.
  await page.getByRole("button", { name: "Hide checklist" }).click();
  await expect(card.locator("li.mx-setup-step")).toHaveCount(0);
  await expect(progress).toBeVisible();
  await page.getByRole("button", { name: "Show checklist" }).click();
  await expect(card.locator("li.mx-setup-step")).toHaveCount(8);
  // Skipping every remaining step completes the setup and the card disappears.
  for (const name of [/^Skip: Add fee rules/, /^Skip: Check product costs/]) await card.getByRole("button", { name }).click();
  await expect(page.getByTestId("setup-checklist")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
});
