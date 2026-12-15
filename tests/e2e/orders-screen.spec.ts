import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`Orders list, detail and delivery outcomes for the ${scenario} store`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/orders?days=30");
    const screen = page.getByTestId("orders-screen");
    await expect(screen.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
    await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);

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
    if (scenario === "bosta") await expect(screen.getByRole("table", { name: "Orders" })).toContainText("Delivered");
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
    const tab = screen.getByTestId("delivery-board");
    await expect(tab.getByTestId("delivery-top")).toBeVisible();
    if (scenario === "no-courier") {
      // Without a courier: Shopify fulfilment on top, and every courier tab says so. Never 0 or Unknown.
      await expect(tab.getByTestId("delivery-shopify-note")).toBeVisible();
      await expect(tab.getByTestId("delivery-right-now").getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
      await expect(tab.getByTestId("delivery-top").getByText(/^Courier-confirmed$/)).toHaveCount(0);
    } else {
      await expect(tab.getByTestId("delivery-days")).toContainText("from pickup to door");
      await expect(tab.getByTestId("delivery-right-now")).toContainText("On the way");
      await expect(tab.getByTestId("delivery-top").getByText(/^Courier-confirmed$/)).toHaveCount(0);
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
  await expect(page.getByRole("link", { name: "Back to orders" })).toHaveAttribute("href", /\/app\/orders/);
});
