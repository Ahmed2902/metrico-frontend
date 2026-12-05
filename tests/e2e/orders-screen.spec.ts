import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Orders list, detail and delivery outcomes for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/orders?days=30");
    const screen = page.getByTestId("orders-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Demo scenario").selectOption(scenario);

    // List with filters; no personal data.
    const count = async () => Number((await screen.getByTestId("order-count").innerText()).split(" ")[0]);
    const all = await count();
    expect(all).toBeGreaterThan(100);
    await screen.getByLabel("Payment method").selectOption("Cash on delivery");
    const cod = await count();
    expect(cod).toBeLessThan(all);
    await screen.getByLabel("Region").selectOption({ index: 1 });
    expect(await count()).toBeLessThan(cod);
    await screen.getByLabel("Region").selectOption("");
    await screen.getByLabel("Payment method").selectOption("");
    await screen.getByLabel("Status").selectOption("cancelled");
    await expect(screen.getByRole("table", { name: "Orders" }).locator("tbody tr").first()).toContainText("Cancelled");
    await screen.getByLabel("Status").selectOption("");
    await screen.getByRole("button", { name: "Next" }).click();
    await expect(screen.getByTestId("page-status")).toHaveText(/^Page 2 of/);
    const text = await screen.getByRole("table", { name: "Orders" }).innerText();
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    await expect(screen.getByRole("link", { name: /^Open #\d+ in Shopify$/ }).first()).toHaveAttribute("href", /^https:\/\/admin\.shopify\.com\//);
    if (scenario === "bosta") await expect(screen.getByRole("table", { name: "Orders" })).toContainText("Courier-confirmed");
    else await expect(screen.getByRole("table", { name: "Orders" })).toContainText("Assumed delivered");

    // Order detail drawer: lines, costs with sources, contribution, timeline.
    await screen.getByLabel("Search by order number").fill("#2");
    await screen.getByRole("table", { name: "Orders" }).getByRole("button", { name: /^#2\d+$/ }).first().click();
    const drawer = page.getByTestId("order-drawer");
    await expect(drawer.getByRole("table", { name: "Order lines" })).toBeVisible();
    await expect(drawer).toContainText("Attribution source");
    await expect(drawer).toContainText(scenario === "bosta" ? "Bosta courier fee" : "Shopify shipping charge");
    await expect(drawer.getByTestId("order-timeline")).toContainText("Order placed");
    await expect(drawer.getByTestId("order-contribution")).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Open this order in Shopify" })).toBeVisible();
    await page.keyboard.press("Escape");

    // Delivery outcomes.
    await page.getByRole("tab", { name: "Delivery outcomes" }).click();
    await expect(page).toHaveURL(/tab=delivery/);
    const tab = screen.getByTestId("delivery-tab");
    for (const status of ["Unfulfilled", "Fulfilled", "Partially fulfilled", "Cancelled", "Refunded"]) await expect(tab.locator(".mx-kpi-label", { hasText: new RegExp(`^${status}$`) })).toBeVisible();
    await expect(tab.getByText("Average time to fulfil", { exact: true })).toBeVisible();
    if (scenario === "no-courier") {
      // No delivery rate is ever 0 or Unknown without a courier.
      await expect(tab.locator(".mx-kpi", { hasText: "Delivery rate" })).toContainText("Connect a courier to see this");
      await expect(tab.locator(".mx-kpi", { hasText: "Refusal rate" })).toContainText("Connect a courier to see this");
      await expect(tab.locator(".mx-kpi", { hasText: "Return-to-origin rate" })).toContainText("Connect a courier to see this");
      await expect(tab.getByRole("link", { name: "Connect Bosta" })).toHaveAttribute("href", /\/app\/integrations/);
      await expect(tab.locator(".mx-kpi", { hasText: /Delivery rate|Refusal rate/ }).getByText("0.0%")).toHaveCount(0);
    } else {
      await expect(tab.locator(".mx-kpi", { hasText: "Delivery rate" })).toContainText("%");
      await expect(tab.getByRole("table", { name: "Shipment status funnel" })).toContainText("Out for delivery");
      await expect(tab.getByRole("table", { name: "Delivery by region" })).toContainText("Giza");
      await expect(tab.getByRole("table", { name: "Delivery by product" })).toContainText("Linen shirt");
      await expect(tab.getByRole("table", { name: "Unmatched shipments" })).toContainText("BST-DEMO");
      await expect(tab.getByText("Bosta fee per order")).toBeVisible();
    }
  });
}

test("current order routes redirect here and keep filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders/%231050?days=14");
  await expect(page).toHaveURL(/\/app\/orders\?.*orderId=%231050/);
  await expect(page).toHaveURL(/days=14/);
  await expect(page.getByTestId("order-drawer")).toContainText("Order placed");
  await page.goto("/app/orders?orderId=order-from-live-data");
  await expect(page.getByRole("link", { name: "Open the classic order page" })).toHaveAttribute("href", /\/app\/orders\/classic\/order-from-live-data/);
});
