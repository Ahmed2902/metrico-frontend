import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { balances, cashOn, demoMode, forecast } from "./helpers/cash-fixture";

/* AHM-165: one smoke spec that opens every area in both demo scenarios. Every area must render its own heading,
   no legacy page chrome, and no uncaught page errors. */
const AREAS: { name: string; path: string; preview: boolean; heading?: string }[] = [
  { name: "Home", path: "/app/overview", preview: true },
  { name: "Advisor", path: "/app/advisor", preview: true },
  { name: "Ads", path: "/app/ads", preview: true },
  { name: "Business", heading: "Business overview", path: "/app/business", preview: true },
  { name: "Business products", heading: "Products", path: "/app/business?tab=products", preview: true },
  { name: "Business customers", heading: "Customers", path: "/app/business?tab=customers", preview: true },
  { name: "Business funnel", heading: "Funnel analysis", path: "/app/business?tab=funnel", preview: true },
  { name: "Business delivery", heading: "Delivery", path: "/app/business?tab=delivery", preview: true },
  { name: "Finance", heading: "Overview", path: "/app/finance", preview: true },
  { name: "Finance cash forecast", heading: "Cash forecast", path: "/app/finance?tab=cash", preview: true },
  { name: "Finance costs", heading: "Cost settings", path: "/app/finance?tab=expenses&view=settings", preview: true },
  { name: "Finance expenses", heading: "Costs and expenses", path: "/app/finance?tab=expenses", preview: true },
  { name: "Tracking", path: "/app/tracking", preview: true },
  { name: "Money (old link)", heading: "Money", path: "/app/money", preview: true },
  { name: "Products (old link)", heading: "Products", path: "/app/products", preview: true },
  { name: "Customers (old link)", heading: "Customers", path: "/app/customers", preview: true },
  { name: "Orders", path: "/app/orders", preview: true },
  { name: "Reports", path: "/app/reports", preview: true },
  // Connections keeps the real Meta and Google Ads cards next to the preview source status; Settings General keeps the real plan.
  { name: "Connections", path: "/app/integrations", preview: false },
  { name: "Settings", heading: "Settings & billing", path: "/app/settings", preview: false },
];

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`every area opens on the ${scenario} demo store`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const at = "GET /v1/stores/store_test_1/business-performance";
    await setupApproved(page, { ...cashOn, [`${at}/cash-forecast`]: { json: { ...forecast(), dataMode: demoMode } }, [`${at}/cash-balances`]: { json: { ...balances(), dataMode: demoMode } } } as never);
    for (const area of AREAS) {
      await page.goto(area.path);
      const scenarioSwitch = page.getByLabel("Data shown");
      if (await scenarioSwitch.count()) await scenarioSwitch.selectOption(scenario);
      await expect(page.getByRole("heading", { level: 1, name: area.heading ?? area.name, exact: true }), `${area.name} heading`).toBeVisible();
      if (area.preview) await expect(page.getByTestId("preview-data-badge").first(), `${area.name} preview badge`).toBeVisible();
      await expect(page.getByText("Could not load"), `${area.name} loads`).toHaveCount(0);
      await expect(page.locator(".mx-page, .mx-connections, main").first(), `${area.name} uses the new page layout`).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

test("old routes land on a new area and never on legacy UI", async ({ page }) => {
  await setupApproved(page, cashOn);
  for (const [from, to] of [
    ["/app/behavior", /\/app\/tracking/],
    ["/app/attribution", /\/app\/tracking\?tab=attribution/],
    ["/app/analytics", /\/app\/(money|reports|products|customers|orders|ads|overview)/],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  }
});
