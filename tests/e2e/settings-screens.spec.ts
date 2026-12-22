import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Costs forms validate, show the effective-date behaviour and save locally (${scenario})`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/settings?tab=costs");
    const tab = page.getByTestId("settings-costs");
    await expect(page.getByRole("heading", { level: 1, name: "Settings & billing" })).toBeVisible();
    await expect(tab.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    const costs = page.getByTestId("costs-tab");
    const ed = page.getByTestId("cost-editor");
    const openEditor = async (kind: string) => {
      if (!(await ed.isVisible())) await costs.getByRole("button", { name: "Add a cost" }).first().click();
      await ed.getByLabel("Kind of cost").selectOption(kind);
    };

    // Shopify cost shown; a missing cost reads Not set.
    await expect(costs.locator('tr[data-product="p-linen-shirt"]')).toContainText("EGP 380");
    await expect(costs.locator('tr[data-product="p-silk-scarf"]')).toContainText("Not set");

    // COGS override: validation, effective-date note, save, remove.
    await openEditor("product");
    await ed.getByRole("button", { name: "Save override" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Choose a product");
    await ed.getByLabel("Override product").selectOption("p-linen-shirt");
    await ed.getByLabel("Override variant").selectOption("XL");
    await ed.getByLabel("Override cost").fill("-5");
    await ed.getByRole("button", { name: "Save override" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Enter a cost of 0 or more");
    await ed.getByLabel("Override cost").fill("410");
    await ed.getByLabel("Override effective date").fill("2099-01-01");
    await expect(costs.getByTestId("effective-note").first()).toContainText("Applies from 2099-01-01");
    await ed.getByRole("button", { name: "Save override" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("year ahead");
    const today = new Date().toISOString().slice(0, 10);
    await ed.getByLabel("Override effective date").fill(today);
    await ed.getByRole("button", { name: "Save override" }).click();
    await expect(page.getByTestId("costs-message")).toContainText("Past reports before that date keep their old values");
    await expect(costs.locator('tr[data-product="p-linen-shirt"]')).toContainText("XL: EGP 410");
    await costs.getByRole("button", { name: "Remove override for Linen shirt XL" }).click();
    await expect(costs.locator('tr[data-product="p-linen-shirt"]')).toContainText("Using Shopify cost");

    // Custom cost item: category, charge basis, scope, effective date.
    await expect(costs.getByTestId("cost-items")).toContainText("Box");
    await expect(costs.getByTestId("cost-items")).toContainText("Embroidery");
    await openEditor("custom");
    await ed.getByRole("button", { name: "Add cost" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Give the cost a name");
    await ed.getByLabel("Cost name", { exact: true }).fill("Gift wrap");
    await ed.getByLabel("Charge basis").selectOption("% of revenue");
    await ed.getByLabel("Cost amount", { exact: true }).fill("150");
    await ed.getByRole("button", { name: "Add cost" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("cannot be more than 100");
    await ed.getByLabel("Cost amount", { exact: true }).fill("2");
    await ed.getByLabel("Cost scope").selectOption("product");
    await ed.getByRole("button", { name: "Add cost" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Name the product");
    await ed.getByLabel("Scope name").selectOption({ label: "Linen shirt" });
    await ed.getByRole("button", { name: "Add cost" }).click();
    await expect(costs.getByTestId("cost-items")).toContainText("Gift wrap");
    await expect(costs.getByTestId("cost-items")).toContainText("2% of revenue");

    // Payment fee rules: Shopify Payments actual; COD actual with Bosta, a rule without.
    const fees = costs.getByTestId("fee-rules");
    await expect(fees.locator('[data-gateway="Shopify Payments"]')).toContainText("Actual from Shopify");
    if (scenario === "bosta") await expect(fees.locator('[data-gateway="Cash on delivery"]')).toContainText("Actual from Bosta");
    else await expect(fees.locator('[data-gateway="Cash on delivery"]')).toContainText("1% + EGP 0 per order");
    await openEditor("fee");
    await ed.getByRole("button", { name: "Save fee rule" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Name the payment gateway");
    await ed.getByLabel("Gateway").fill("Fawry");
    await ed.getByLabel("Fee percent").fill("2.5");
    await ed.getByRole("button", { name: "Save fee rule" }).click();
    await expect(fees).toContainText("Fawry");

    // Fixed monthly and one-off.
    await openEditor("fixed");
    await ed.getByRole("button", { name: "Add monthly cost" }).click();
    await expect(ed.getByRole("alert").first()).toContainText("Give it a name");
    await ed.getByLabel("Fixed cost name").fill("Warehouse");
    await ed.getByLabel("Fixed cost amount").fill("9000");
    await ed.getByRole("button", { name: "Add monthly cost" }).click();
    await expect(costs).toContainText("Warehouse");
    await openEditor("oneoff");
    await ed.getByLabel("One-off name").fill("Trade show");
    await ed.getByLabel("One-off amount").fill("4200");
    await ed.getByRole("button", { name: "Add expense" }).click();
    await expect(page.getByTestId("costs-message")).toContainText("past reports keep their old values");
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
    const today = new Date().toISOString().slice(0, 10);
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

test("Business Brain, Team and Billing are demo forms that validate and save locally", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/brain");
  const brain = page.getByTestId("brain-tab");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await expect(brain.getByLabel("Target margin")).toHaveValue("30");
  await brain.getByLabel("Target margin").fill("130");
  await brain.getByRole("button", { name: "Save Business Brain" }).click();
  await expect(brain.getByRole("alert")).toContainText("Target margin");
  await brain.getByLabel("Target margin").fill("35");
  await brain.getByLabel("Banned words").fill("cheap, guaranteed, best");
  await brain.getByRole("button", { name: "Save Business Brain" }).click();
  await expect(brain.getByRole("status")).toContainText("saved");
  await brain.getByLabel("New note").fill("Winter drop is delayed");
  await brain.getByRole("button", { name: "Add note" }).click();
  await expect(brain).toContainText("Winter drop is delayed");
  await expect(brain.getByRole("link", { name: /lead time and safety buffer/i })).toHaveAttribute("href", /\/app\/business\?tab=products&view=inventory/);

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
