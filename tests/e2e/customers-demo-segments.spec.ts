import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* On Demo Data the Customers page keeps its own demo numbers and adds the server's demo segments; if the server cannot answer, the page is the same without them. */
const scope = "/v1/stores/store_test_1";
const segments = { customers: 90, segments: [{ key: "ONE_TIME", customers: 60, sharePct: 66.7, orders: 60, revenue: 18000, ordersWithUnknownRevenue: 0 }, { key: "REPEAT", customers: 20, sharePct: 22.2, orders: 45, revenue: 14000, ordersWithUnknownRevenue: 0 }, { key: "LOYAL", customers: 10, sharePct: 11.1, orders: 48, revenue: 22000, ordersWithUnknownRevenue: 0 }], winBack: { note: "Demo customers.", atRisk: 7, lapsed: 12 } };

test("the demo Customers page shows the demo segments and win back", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/customers`]: { json: { currency: "EGP", segments, dataMode: { mode: "DEMO", simulated: true, readOnly: true } } } } as never);
  await page.goto("/app/customers");
  await page.getByLabel("Data shown").selectOption("no-courier");
  await expect(page.getByTestId("customers-screen")).toBeVisible();
  const s = page.getByTestId("customer-segments");
  await expect(s).toBeVisible();
  await expect(s.getByTestId("win-back-at-risk")).toContainText("7");
  await expect(page.getByTestId("customers-visuals")).toBeVisible();
});

test("if the server cannot answer, the demo Customers page is unchanged and nothing is broken", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/customers`]: { status: 500, json: { message: "boom", code: "INTERNAL" } } } as never);
  await page.goto("/app/customers");
  await page.getByLabel("Data shown").selectOption("no-courier");
  await expect(page.getByTestId("customers-visuals")).toBeVisible();
  await expect(page.getByTestId("customer-segments")).toHaveCount(0);
  await expect(page.getByTestId("customers-screen")).not.toContainText(/boom|Could not load/);
});
