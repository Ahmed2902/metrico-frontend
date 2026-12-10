import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* The Billing tab on demo data shows the real plan cards in each state a store can be in. The server does not serve demo billing, so the states are built from the real plans. */
for (const scenario of ["no-courier", "bosta"] as const) {
  test(`demo ${scenario}: the Billing tab shows every plan state, with prices from the real plans`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/settings?tab=billing");
    await page.getByLabel("Data shown").selectOption(scenario);
    const tab = page.getByTestId("demo-billing");
    await expect(tab.getByTestId("billing-plan")).toHaveText("Essentials");
    await expect(tab.getByTestId("billing-price")).toHaveText("$34.99 USD every 30 days");
    await expect(tab.getByTestId("billing-pro-adds")).toContainText("Cross-channel findings");
    const pick = (label: string) => tab.getByLabel("Plan state").selectOption({ label });
    await pick("Pro, active");
    await expect(tab.getByTestId("billing-plan")).toHaveText("Pro");
    await expect(tab.getByTestId("billing-price")).toHaveText("$49.99 USD every 30 days");
    await expect(tab.getByTestId("billing-pro-adds")).toHaveCount(0);
    await expect(tab.getByTestId("billing-status")).toContainText("Current period ends");
    await pick("Pro, on trial");
    await expect(tab.getByTestId("billing-status")).toContainText("Your trial ends");
    await pick("Essentials, payment due");
    await expect(tab.getByTestId("billing-status")).toContainText("could not collect the last payment");
    await pick("Pro, ending this period");
    await expect(tab.getByTestId("billing-status")).toContainText("Your subscription ends");
    await pick("Not active");
    await expect(tab.getByTestId("billing-status")).toContainText("not active");
    await expect(tab.getByRole("button", { name: "Choose plan in Shopify" })).toBeVisible();
    await expect(tab.getByTestId("billing-seats")).toContainText("seats used");
    // It is a preview: no real subscription is touched.
    await expect(tab).toContainText("nothing here changes your subscription");
  });
}
