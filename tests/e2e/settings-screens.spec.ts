import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Costs shows the demo store's own costs, and nothing can be changed (${scenario})`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/settings?tab=costs");
    await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    const tab = page.getByTestId("settings-costs");
    // The example costs: one product has none, and it reads Not set, never 0.
    await expect(tab.getByRole("row", { name: /Silk tie/ })).toContainText(/USD \d/);
    await expect(tab.getByRole("row", { name: /Demo · Gift box/ })).toContainText("Not set");
    await expect(tab).toContainText("Example costs.");
    await expect(tab).toContainText("Demo data cannot be changed.");
    await expect(tab.getByRole("button", { name: /^(Add|Save|Remove)/ })).toHaveCount(0);
  });

  test(`Shipping source: the Courier option needs Bosta, rules validate, changes are dated (${scenario})`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/settings?tab=shipping");
    await page.getByLabel("Data shown").selectOption(scenario);
    const tab = page.getByTestId("shipping-tab");
    const courier = tab.locator('[data-option="courier"] input');
    if (scenario === "bosta") {
      await expect(courier).toBeEnabled();
      await expect(courier).toBeChecked();
      await expect(tab.locator('[data-option="courier"]')).toContainText("Recommended");
    } else {
      await expect(courier).toBeDisabled();
      await expect(tab.locator('[data-option="courier"]')).toContainText("Connect Bosta to use courier fees");
      await expect(tab.locator('[data-option="shopify-charge"] input')).toBeChecked();
    }
    await expect(tab.getByTestId("effective-note")).toContainText("Past reports");

    await tab.locator('[data-option="merchant-rule"] input').check();
    await tab.getByLabel("Flat shipping cost").fill("");
    await tab.getByRole("button", { name: "Save shipping source" }).click();
    await expect(tab.getByRole("alert")).toContainText("flat shipping cost");
    await tab.getByLabel("Flat shipping cost").fill("48");
    await tab.getByLabel("Shipping effective date").fill("2099-05-05");
    await tab.getByRole("button", { name: "Save shipping source" }).click();
    await expect(tab.getByRole("alert")).toContainText("year ahead");
    // Today where the store is: in UTC it is already tomorrow for part of the night.
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: testStore.ianaTimezone }).format(new Date());
    await tab.getByLabel("Shipping effective date").fill(today);
    await tab.getByRole("button", { name: "Save shipping source" }).click();
    await expect(tab.getByTestId("shipping-message")).toContainText("Merchant rule");
    await expect(tab.getByTestId("shipping-message")).toContainText("Past reports before that date keep their old values");
    // History keeps the earlier source.
    await expect(tab.getByTestId("shipping-history").locator("li")).toHaveCount(2);
    await expect(tab.getByTestId("shipping-history")).toContainText(scenario === "bosta" ? "Courier fees (Bosta)" : "Shopify shipping charge");

    // Per-region rule validates each region.
    await tab.getByRole("radio", { name: "Per governorate or region", exact: true }).check();
    await tab.getByLabel("Shipping cost for Giza").fill("abc");
    await tab.getByRole("button", { name: "Save shipping source" }).click();
    await expect(tab.getByRole("alert")).toContainText("Giza");
    await tab.getByLabel("Shipping cost for Giza").fill("50");
    await tab.getByRole("button", { name: "Save shipping source" }).click();
    await expect(tab.getByTestId("shipping-history").locator("li")).toHaveCount(3);
  });
}

test("Team and Billing are demo forms that validate and save locally", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/settings?tab=team");
  const team = page.getByTestId("team-tab");
  await team.getByRole("button", { name: "Send invite" }).click();
  await expect(team.getByRole("alert")).toContainText("valid email");
  await team.getByLabel("Invite email").fill("admin@example.test");
  await team.getByRole("button", { name: "Send invite" }).click();
  await expect(team.getByRole("alert")).toContainText("already on the team");
  await team.getByLabel("Invite email").fill("new@example.test");
  await team.getByLabel("Invite role").selectOption("Viewer");
  await team.getByRole("button", { name: "Send invite" }).click();
  await expect(team.locator('[data-member="new@example.test"]')).toContainText("Invited");
  await team.getByLabel("Role for new@example.test").selectOption("Analyst");
  await team.getByRole("button", { name: "Remove new@example.test" }).click();
  await expect(team.locator('[data-member="new@example.test"]')).toHaveCount(0);

  await page.goto("/app/settings?tab=billing");
  // Demo billing: the real plan cards in each state a store can be in, with seats.
  const demoBilling = page.getByTestId("demo-billing");
  await expect(demoBilling.getByTestId("billing-plan")).toHaveText("Essentials");
  await expect(demoBilling.getByTestId("billing-seats")).toContainText("seats used");
});

test("General keeps the real plan and read-only store settings", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "General" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Store settings")).toBeVisible();
});
