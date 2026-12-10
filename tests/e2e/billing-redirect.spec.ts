import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testBillingState, testStore } from "./helpers/mock-api";

const scope = `/v1/stores/${testStore.id}`;

test("/app/billing opens Settings on the Billing tab", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/billing");
  await expect(page).toHaveURL(/\/app\/settings\?tab=billing/);
  await expect(page.getByRole("link", { name: "Billing", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "General", exact: true })).not.toHaveAttribute("aria-current", "page");
});

test("/app/billing keeps the other parts of the link, and the Billing tab wins over a different tab in it", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/billing?request_id=abc&tab=costs");
  await expect(page).toHaveURL(/\/app\/settings\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("tab")).toBe("billing");
  expect(url.searchParams.get("request_id")).toBe("abc");
});

test("a link to /app/billing from inside the app, Review plan on Connections, lands on the Billing tab", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/billing`]: { json: { ...testBillingState, status: "EXPIRED", accessActive: false } } } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await page.getByRole("link", { name: "Review plan" }).click();
  await expect(page).toHaveURL(/\/app\/settings\?tab=billing/);
  await expect(page.getByRole("link", { name: "Billing", exact: true })).toHaveAttribute("aria-current", "page");
});
