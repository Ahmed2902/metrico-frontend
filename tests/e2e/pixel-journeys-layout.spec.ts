import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
test("sessions end at the visit list and open dedicated complete visit details", async ({
  page,
}) => {
  await setupApproved(page);
  await page.goto("/app/behavior/sessions");
  await expect(
    page.getByRole("heading", { name: "Sessions", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Visit timeline" }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: /Open visit/ }).click();
  await expect(page).toHaveURL(/sessions\/session-1/);
  await expect(
    page.getByRole("heading", { name: "Visit timeline", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Products viewed", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Retention expires");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 2,
    ),
  ).toBe(true);
});
