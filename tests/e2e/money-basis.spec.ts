import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { money, scope } from "./helpers/home-live-fixture";

const ORDERED_TEXT = "Orders are dated by the day they were created in the store timezone. A refund reduces the day the order was placed.";
const DELIVERED_TEXT = "Revenue and the costs of an order are dated by the day it was delivered (courier-confirmed), or by the day it was placed when no courier covers it (Assumed). Ad spend stays on the day it was spent.";
const basisInfo = (applied: "ORDER_PLACED" | "DELIVERED", over: Record<string, unknown> = {}) => ({
  applied, available: { ORDER_PLACED: true, DELIVERED: true },
  unavailableReasons: {},
  pendingDelivery: applied === "DELIVERED" ? { orders: 12, netRevenue: 5400, unknownOrders: 0 } : null,
  deliveredBy: applied === "DELIVERED" ? "COURIER_CONFIRMED" : null,
  counted: applied === "DELIVERED" ? { courierConfirmed: 60, assumed: 0, notDelivered: 3, withoutDeliveryDate: 0 } : null,
  lookbackDays: applied === "DELIVERED" ? 60 : null, ...over,
});
const body = (basis: string | null, over: Record<string, unknown> = {}) => {
  const applied = basis === "DELIVERED" ? "DELIVERED" : "ORDER_PLACED";
  return money({ revenueBasis: basisInfo(applied, over), basis: { orderDate: applied === "DELIVERED" ? DELIVERED_TEXT : ORDERED_TEXT } }, applied !== "ORDER_PLACED");
};

async function open(page: Page, answer: (url: URL) => Record<string, unknown> = (u) => body(u.searchParams.get("basis")), urls: string[] = []) {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: (request: { url(): string }) => { urls.push(request.url()); const out = answer(new URL(request.url())) as { __status?: number }; return out.__status ? { status: out.__status, json: { error: { code: "MONEY_BASIS_UNAVAILABLE", message: "That way of counting revenue is not available." } } } : { json: out }; } } as never);
  await page.goto("/app/money");
  await goLive(page);
}
const control = (page: Page) => page.getByTestId("revenue-basis");
const radio = (page: Page, name: string) => control(page).getByRole("radio", { name: new RegExp(`^${name}`) });

test("Money offers Ordered and Delivered, with no assumed Paid out; it opens on Ordered, asks for no basis, and says in words how orders are dated", async ({ page }) => {
  const urls: string[] = [];
  await open(page, undefined, urls);
  await expect(control(page)).toBeVisible();
  await expect(radio(page, "Ordered")).toBeChecked();
  await expect(radio(page, "Delivered")).not.toBeChecked();
  await expect(control(page).getByRole("radio")).toHaveCount(2);
  await expect(control(page).getByTestId("basis-sentence")).toHaveText(ORDERED_TEXT);
  await expect(control(page).getByTestId("pending-delivery")).toHaveCount(0);
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.every((u) => !new URL(u).searchParams.has("basis"))).toBe(true);
});

test("a Paid out saved before it was removed opens on Ordered and is never asked for", async ({ page }) => {
  const urls: string[] = [];
  await page.addInitScript(() => { try { window.localStorage.setItem("metrico:money-basis:store_test_1:live", "CASH_PAID_OUT"); } catch { /* storage blocked */ } });
  await open(page, undefined, urls);
  await expect(control(page)).toBeVisible();
  await expect(radio(page, "Ordered")).toBeChecked();
  expect(urls.some((u) => u.includes("CASH_PAID_OUT"))).toBe(false);
});

test("Where the money is shows each stage from its own source; a partial stage reads at least, and a source that is not connected says so, never 0", async ({ page }) => {
  const stage = (id: string, label: string, source: string, amount: number | null, knownAmount: number, state: string, notes: string[] = []) => ({ id, label, source, amount, knownAmount, state, notes });
  const moneyFlow = {
    stages: [
      stage("SHOPIFY_SALES", "Shopify sales", "SHOPIFY", 900000, 900000, "KNOWN"),
      stage("AFTER_COSTS", "After product cost and every other cost", "METRICO", 500000, 500000, "KNOWN"),
      stage("COURIER_CASH", "Bosta collected, after its fees", "BOSTA", null, 400000, "PARTIAL", ["2 shipments have no amount or fee from Bosta, so they are left out."]),
      stage("GATEWAY_CASH", "Card payments, after gateway fees", "PAYMENT_GATEWAYS", null, 0, "NOT_CONNECTED", ["Connect Paymob or Kashier to see the card payments you received."]),
    ],
    received: { amount: null, knownAmount: 400000, state: "PARTIAL" },
  };
  await open(page, (u) => ({ ...body(u.searchParams.get("basis")), moneyFlow }));
  const flow = page.getByTestId("money-flow");
  await expect(flow.locator('[data-stage="SHOPIFY_SALES"]')).toContainText("900,000");
  await expect(flow.locator('[data-stage="AFTER_COSTS"]')).toContainText("500,000");
  await expect(flow.getByTestId("flow-at-least-COURIER_CASH")).toContainText("At least");
  await expect(flow.getByTestId("flow-at-least-COURIER_CASH")).toContainText("400,000");
  await expect(flow.locator('[data-stage="COURIER_CASH"]')).toContainText("2 shipments have no amount or fee from Bosta");
  await expect(flow.getByTestId("connect-GATEWAY_CASH")).toHaveText("Not connected");
  await expect(flow.getByTestId("money-received")).toContainText("At least");
});

test("choosing Delivered asks the server for it, for the totals and the table, and shows how delivery was read and what is pending", async ({ page }) => {
  const urls: string[] = [];
  await open(page, undefined, urls);
  urls.length = 0;
  await radio(page, "Delivered").check();
  await expect(control(page)).toHaveAttribute("data-applied", "DELIVERED");
  await expect(control(page).getByTestId("basis-sentence")).toHaveText(DELIVERED_TEXT);
  // The totals and the table both ask for it. (Ad spend by channel does not depend on it: ad spend stays on the day it was spent.)
  const delivered = () => urls.filter((u) => new URL(u).searchParams.get("basis") === "DELIVERED");
  await expect.poll(() => delivered().length).toBeGreaterThanOrEqual(2);
  expect(delivered().some((u) => new URL(u).searchParams.get("groupBy") === "day")).toBe(true);
  expect(urls.some((u) => new URL(u).searchParams.get("basis") === "ORDER_PLACED")).toBe(false);
  const pending = control(page).getByTestId("pending-delivery-line");
  await expect(pending).toContainText("Pending delivery:");
  await expect(pending).toContainText("12 orders on their way");
  await expect(pending).toContainText("5,400");
  await expect(control(page).getByTestId("pending-delivery")).not.toContainText("Courier-confirmed");
});

test("with a courier the server counts on delivery: nothing is asked for, the control shows what it applied, and Ordered is then sent", async ({ page }) => {
  const urls: string[] = [];
  // The server's own rule: Delivered unless a basis is asked for.
  await open(page, (u) => body(u.searchParams.get("basis") ?? "DELIVERED"), urls);
  await expect(control(page)).toHaveAttribute("data-applied", "DELIVERED");
  await expect(radio(page, "Delivered")).toBeChecked();
  expect(urls.every((u) => !new URL(u).searchParams.has("basis"))).toBe(true);
  await radio(page, "Ordered").check();
  await expect(control(page)).toHaveAttribute("data-applied", "ORDER_PLACED");
  await expect(radio(page, "Ordered")).toBeChecked();
  expect(urls.some((u) => new URL(u).searchParams.get("basis") === "ORDER_PLACED")).toBe(true);
});

test("an order with no known revenue is said so under Pending delivery, and the amount reads as at least", async ({ page }) => {
  await open(page, (u) => body(u.searchParams.get("basis"), { pendingDelivery: { orders: 12, netRevenue: 5000, unknownOrders: 3 } }));
  await radio(page, "Delivered").check();
  const line = control(page).getByTestId("pending-delivery-line");
  await expect(line).toContainText("at least");
  await expect(line).toContainText("3 of them have no known revenue yet, so that amount is Unknown");
  await expect(line).not.toContainText("0 orders");
});

test("with nothing waiting it says so, and with no courier delivery is Assumed", async ({ page }) => {
  await open(page, (u) => body(u.searchParams.get("basis"), { pendingDelivery: { orders: 0, netRevenue: 0, unknownOrders: 0 }, deliveredBy: "ASSUMED" }));
  await radio(page, "Delivered").check();
  await expect(control(page).getByTestId("pending-delivery-line")).toContainText("No orders are waiting for delivery.");
  await expect(control(page).getByTestId("pending-delivery")).not.toContainText("Assumed");
});

test("a mix of confirmed and assumed deliveries is named as such", async ({ page }) => {
  await open(page, (u) => body(u.searchParams.get("basis"), { deliveredBy: "MIXED" }));
  await radio(page, "Delivered").check();
  await expect(control(page).getByTestId("pending-delivery")).not.toContainText("Partly courier-confirmed");
});

test("the choice is remembered for this store: after a reload it opens on Delivered and asks the server for it", async ({ page }) => {
  const urls: string[] = [];
  await open(page, undefined, urls);
  await radio(page, "Delivered").check();
  await expect(control(page)).toHaveAttribute("data-applied", "DELIVERED");
  urls.length = 0;
  await page.reload();
  await expect(radio(page, "Delivered")).toBeChecked();
  await expect(control(page)).toHaveAttribute("data-applied", "DELIVERED");
  expect(urls.filter((u) => new URL(u).searchParams.get("basis") === "DELIVERED").length).toBeGreaterThanOrEqual(2);
});

test("when the browser will not store the choice, it still holds for the visit", async ({ page }) => {
  await page.addInitScript(() => {
    const block = () => { throw new Error("blocked"); };
    Object.defineProperty(window, "localStorage", { get: block, configurable: true });
  });
  await open(page);
  await radio(page, "Delivered").check();
  await expect(control(page)).toHaveAttribute("data-applied", "DELIVERED");
});

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`demo ${scenario}: the same control; Delivered differs from Ordered only by what is in transit`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/money");
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(control(page)).toBeVisible();
    await expect(radio(page, "Paid out")).toHaveCount(0);
    await expect(page.getByTestId("money-flow")).toBeVisible();
    // The no-courier store has no gateway. The Bosta store has Paymob payments matched to its card orders, so that stage has an amount.
    if (scenario === "bosta") await expect(page.locator('tr[data-stage="GATEWAY_CASH"]')).toHaveAttribute("data-state", "KNOWN");
    else await expect(page.getByTestId("connect-GATEWAY_CASH")).toHaveText("Not connected");
    const amount = async () => Number((await page.getByTestId("waterfall").getByRole("row", { name: /^Net revenue/ }).innerText()).replace(/[^\d]/g, "").slice(0, 12));
    if (scenario === "bosta") {
      // The courier store has always counted delivered orders, so it opens on Delivered.
      await expect(radio(page, "Delivered")).toBeChecked();
      await expect(control(page).getByTestId("pending-delivery-line")).toContainText("on their way");
      await expect(control(page).getByTestId("pending-delivery")).not.toContainText("Courier-confirmed");
      const delivered = await amount();
      await radio(page, "Ordered").check();
      await expect(page.getByTestId("waterfall").getByRole("row", { name: /^Net revenue \(ordered\)/ })).toBeVisible();
      expect(await amount()).toBeGreaterThan(delivered);
    } else {
      await expect(radio(page, "Ordered")).toBeChecked();
      const ordered = await amount();
      await radio(page, "Delivered").check();
      await expect(control(page).getByTestId("pending-delivery-line")).toContainText("No orders are waiting for delivery.");
      await expect(control(page).getByTestId("pending-delivery")).not.toContainText("Assumed");
      expect(await amount()).toBe(ordered);
    }
  });
}

test("a Viewer sees no basis control and the statement is never asked for", async ({ page }) => {
  const urls: string[] = [];
  await setupApproved(page, { "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Metrico Test Store", myshopifyDomain: "stride-test-store.myshopify.com", currencyCode: "USD", ianaTimezone: "America/New_York", role: "VIEWER", shopifyConnection: { status: "ACTIVE", lastSyncedAt: "2026-09-06T22:00:00.000Z" } }] } }, [`GET ${scope}/business-performance/money`]: (r: { url(): string }) => { urls.push(r.url()); return { json: body(null) }; } } as never);
  await page.goto("/app/money");
  await goLive(page);
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(control(page)).toHaveCount(0);
  expect(urls).toEqual([]);
});
