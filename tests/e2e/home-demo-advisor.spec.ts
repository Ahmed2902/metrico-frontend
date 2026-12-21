import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* On Demo Data the Home advisor cards read the server's demo store; if it cannot answer they are simply not there and nothing on the page is broken. */
const scope = "/v1/stores/store_test_1";
const dataMode = { mode: "DEMO", simulated: true, readOnly: true };

test("the demo Home shows What to do next and Campaigns to act on from the server's demo", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/advisor/actions`]: { json: { items: [{ rank: 1, action: "Restock Linen Shirt", subject: "Linen Shirt", why: "It sells out soon.", valueAtStake: 1200, source: "Inventory" }], dataMode } },
    [`GET ${scope}/advisor/verdicts`]: { json: { items: [{ provider: "META", name: "Demo sale", verdict: "SCALE", rule: "Above target.", numbers: null }], dataMode } },
  } as never);
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  await expect(page.getByTestId("next-actions")).toContainText("Restock Linen Shirt");
  await expect(page.getByTestId("campaign-verdicts")).toContainText("Demo sale");
  await expect(page.getByTestId("home-overview")).toBeVisible();
});

test("if the server's demo cannot answer, the demo Home has neither card and is otherwise unchanged", async ({ page }) => {
  await setupApproved(page, {
    [`GET ${scope}/advisor/actions`]: { status: 500, json: { message: "boom", code: "INTERNAL" } },
    [`GET ${scope}/advisor/verdicts`]: { status: 500, json: { message: "boom", code: "INTERNAL" } },
  } as never);
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("no-courier");
  await expect(page.getByTestId("home-overview")).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.getByTestId("next-actions")).toHaveCount(0);
  await expect(page.getByTestId("campaign-verdicts")).toHaveCount(0);
  await expect(page.getByTestId("home-screen")).not.toContainText(/boom|Could not load what to do next|Could not load campaign/);
});
