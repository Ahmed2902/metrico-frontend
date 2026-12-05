import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { openWorkspaceNavigation } from "./helpers/mock-api";
test("legacy duplicate and data quality routes resolve to consolidated pages", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/analytics/overview?days=7");
  await expect(page).toHaveURL(/app\/reports\?days=7$/);
  await page.goto("/app/settings/data-quality/advertising");
  await expect(page).toHaveURL(/app\/integrations$/);
});

test("system appearance follows OS preference and retains the explicit setting", async ({
  page,
}) => {
  await setupApproved(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "System", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-stride-theme",
    "dark",
  );
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute(
    "data-stride-theme",
    "light",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "System", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

