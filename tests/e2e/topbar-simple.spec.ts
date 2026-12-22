import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";

/* The sidebar names the store but does not open a store menu, and has no account avatar next to the theme button. */
test("the store name is a label and there is no account avatar", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/business");
  await openWorkspaceNavigation(page);
  const name = page.getByTestId("store-name");
  await expect(name).toContainText("Metrico Test Store");
  await name.click({ force: true });
  await expect(page.getByRole("listbox", { name: "Stores" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Switch store" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open account menu" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /switch to (dark|light) mode/i })).toBeVisible();
});
