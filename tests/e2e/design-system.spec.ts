import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

test("design-system page lists every value state and never shows Unknown as 0", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/design-system");
  const root = page.getByTestId("design-system-page");
  await expect(root.getByRole("heading", { name: "Design system", level: 1 })).toBeVisible();
  await expect(root.getByTestId("preview-data-badge").first()).toBeVisible();
  for (const text of ["Unknown", "Estimated", "Assumed", "Courier-confirmed", "Connect a courier to see this", "Shopify", "Bosta", "Manual"]) {
    await expect(root.getByText(text, { exact: false }).first()).toBeVisible();
  }
  await expect(root.getByRole("link", { name: "Connect a courier to see this" }).first()).toHaveAttribute("href", "/app/integrations");
  await expect(root.locator('[data-value-state="unknown"]').first()).toHaveText("Unknown");
  await root.getByRole("button", { name: "Open drawer" }).click();
  await expect(page.getByRole("dialog", { name: "Order details" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
