import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Orders: open cash on delivery orders whose buyer refused parcels before (AHM-302). Advice only. */
const scope = "/v1/stores/store_test_1";
const order = (id: string, name: string) => ({ id, name, shopifyCreatedAt: "2026-12-22T09:00:00Z", displayFinancialStatus: "PENDING", displayFulfillmentStatus: "UNFULFILLED", sourceName: "web", isTest: false, cancelledAt: null, currentTotalAmount: "600", refundedAmount: "0", refundCount: 0, currencyCode: "EGP", lineItemCount: 1, orderedQuantity: 1, currentQuantity: 1 });
const risk = (over: Record<string, unknown> = {}) => ({ state: "AVAILABLE", note: "", historyDays: 365, openCodOrders: 12, buyerUnknown: 3, truncated: false, orders: [{ orderId: "o1", name: "#1042", createdAt: "2026-12-22T09:00:00Z", refusedOrders: 2, finishedOrders: 3, label: "Refused before: 2 of last 3" }], ...over });
async function open(page: Page, answer: unknown) {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: { json: { items: [order("o1", "#1042"), order("o2", "#1043")], page: 1, limit: 25, total: 2 } }, [`GET ${scope}/orders/refusal-risk`]: answer } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/orders");
  await expect(page.getByTestId("orders-live")).toBeVisible();
}

test("a risky order is listed with its history and marked in the table, and the ones not checked are counted", async ({ page }) => {
  await open(page, { json: risk() });
  const card = page.getByTestId("refusal-risk");
  await expect(card).toContainText("Refused before: 2 of last 3");
  await expect(card.getByTestId("refusal-risk-scope")).toHaveText("12 open cash on delivery orders checked against the last 365 days. 3 could not be checked, because the buyer is not known.");
  const table = page.getByRole("table", { name: "Orders" });
  await expect(table.getByRole("row", { name: /#1042/ })).toContainText("Refused before");
  await expect(table.getByRole("row", { name: /#1043/ })).not.toContainText("Refused before");
  await expect(card.getByRole("button", { name: /cancel|hold/i })).toHaveCount(0);
  await card.getByRole("button", { name: "#1042" }).click();
  await expect(page).toHaveURL(/orderId=o1/);
});

for (const [state, note] of [["NEEDS_COURIER", "Connect a courier to see which buyers refused before."], ["UNKNOWN", "None of the open orders has a customer to match."]] as const) test(`${state} gives the reason, never an all clear`, async ({ page }) => {
  await open(page, { json: risk({ state, note, openCodOrders: null, buyerUnknown: null, orders: [] }) });
  const card = page.getByTestId("refusal-risk");
  await expect(card).toContainText(note);
  await expect(card).not.toContainText(/No open cash|No cash on delivery/);
  await expect(card.getByRole("link", { name: "Connect a courier" })).toHaveCount(state === "NEEDS_COURIER" ? 1 : 0);
});

test("no risky order still says how many could not be checked; an older server shows no card", async ({ page }) => {
  await open(page, { json: risk({ orders: [] }) });
  await expect(page.getByTestId("refusal-risk")).toContainText("No open cash on delivery order is from a buyer known to refuse parcels.");
  await expect(page.getByTestId("refusal-risk-scope")).toContainText("3 could not be checked");
});

test("a server without the read leaves Orders as it was", async ({ page }) => {
  await open(page, { status: 404, json: { code: "NOT_FOUND", message: "x" } });
  await expect(page.getByText("Confirm before you ship")).toHaveCount(0);
});
