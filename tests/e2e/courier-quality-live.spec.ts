import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const ORDER = "11111111-2222-3333-4444-555555555555";
const item = (code: string, over: Record<string, unknown> = {}) => ({ code, severity: "WARNING", title: "Fulfilled orders with no courier shipment", message: "These orders were fulfilled in Shopify more than 3 days ago but no courier shipment is linked.", count: 12, truncated: true, links: [{ type: "ORDER", id: ORDER, label: "#1042", detail: "Fulfilled 5 days ago · EGP 640" }], ...over });
const connected = (items: unknown[], over: Record<string, unknown> = {}) => ({ checkedAt: "2026-12-06T09:00:00.000Z", courierConnected: true, thresholds: {}, coverage: { note: "Orders are checked from the day the courier was connected.", ordersFrom: "2026-11-01T00:00:00.000Z", ordersChecked: 340, shipmentsChecked: 310, mayBeIncomplete: false }, items, ...over });

async function openDelivery(page: Page, answer: () => { status?: number; json: unknown }) {
  await setupApproved(page, { [`GET ${scope}/shipments/health`]: answer, [`GET ${scope}/pixel/orders/${ORDER}/attribution`]: { json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "NOT_RECORDED", current: null, versions: [], providerReported: { included: false, note: "n" }, notes: [] } } });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
}

test("the Delivery tab lists where Shopify and the courier disagree, with counts and what was checked", async ({ page }) => {
  await openDelivery(page, () => ({ json: connected([item("FULFILLED_ORDER_NO_SHIPMENT"), item("SHIPMENT_STUCK", { title: "Shipments stuck in one status", message: "Out for delivery for more than 2 days.", count: 1, truncated: false, links: [{ type: "SHIPMENT", id: "s1", label: "BST-1001", detail: "Out for delivery since Dec 2" }] }), item("COD_AMOUNT_MISMATCH", { severity: "INFO", title: "Cash on delivery amount differs from the order", message: "The courier collected a different amount.", count: 2, truncated: false, links: [] })]) }));
  const card = page.getByTestId("courier-quality-live");
  await expect(card).toBeVisible();
  await expect(card.getByTestId("courier-quality-coverage")).toContainText("340 orders and 310 shipments were looked at");
  const missing = card.getByTestId("health-FULFILLED_ORDER_NO_SHIPMENT");
  await expect(missing).toContainText("Fulfilled orders with no courier shipment");
  await expect(missing).toContainText("12 found, 1 shown");
  await expect(missing).toContainText("Only the first 1 are listed.");
  const stuck = card.getByTestId("health-SHIPMENT_STUCK");
  await expect(stuck).toContainText("Shipment");
  await expect(stuck).toContainText("BST-1001");
  await expect(stuck.getByTestId("health-link-s1")).toContainText("BST-1001");
  await expect(card.getByTestId("health-COD_AMOUNT_MISMATCH")).toHaveAttribute("data-severity", "INFO");
});

test("an order link opens that order in the side panel", async ({ page }) => {
  await openDelivery(page, () => ({ json: connected([item("FULFILLED_ORDER_NO_SHIPMENT")]) }));
  await page.getByTestId(`health-link-${ORDER}`).click();
  await expect(page).toHaveURL(new RegExp(`orderId=${ORDER}`));
  await expect(page.getByTestId("order-drawer-live")).toBeVisible();
});

test("with no courier it says there is nothing to compare, never a healthy badge", async ({ page }) => {
  await openDelivery(page, () => ({ json: { checkedAt: "2026-12-06T09:00:00.000Z", courierConnected: false, thresholds: {}, items: [], note: "No courier is connected, so there is nothing to compare Shopify with." } }));
  const none = page.getByTestId("courier-quality-none");
  await expect(none).toContainText("No courier is connected.");
  await expect(none).toContainText("nothing to compare Shopify with");
  await expect(none.getByRole("link", { name: "Connect a courier" })).toHaveAttribute("href", "/app/integrations");
  await expect(page.getByTestId("courier-quality-clear")).toHaveCount(0);
});

test("a connected courier with nothing found says so, and reads the older summary wording too", async ({ page }) => {
  await openDelivery(page, () => ({ json: connected([]) }));
  await expect(page.getByTestId("courier-quality-clear")).toContainText("Nothing disagrees");
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await openDelivery(page, () => (fail ? { status: 500, json: { message: "Could not read courier health", code: "INTERNAL" } } : { json: connected([]) }));
  await expect(page.getByText("Could not load courier data quality")).toBeVisible();
  fail = false;
  await page.getByTestId("courier-quality-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("courier-quality-clear")).toBeVisible();
});

const setting = (over: Record<string, unknown> = {}) => ({ confirmed: true, needsSetup: false, current: { id: "r1", source: "COURIER", effectiveFrom: "2026-11-20T00:00:00.000Z", effectiveUntil: null }, available: { SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true, COURIER: true }, recommended: "COURIER", history: [{ id: "r1", source: "COURIER", effectiveFrom: "2026-11-20T00:00:00.000Z", effectiveUntil: null }, { id: "r0", source: "SHOPIFY_SHIPPING_CHARGE", effectiveFrom: "2026-10-01T00:00:00.000Z", effectiveUntil: "2026-11-20T00:00:00.000Z" }], ...over });
const summary = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, currencyCode: "EGP", orders: 100, knownOrders: 60, unknownOrders: 40, charged: 6000, knownCost: 3600, totalCost: null, profitLoss: -120, shippingLoss: -300, lossOrders: 5,
  bySource: { COURIER: 100 }, unknownByReason: { NO_LINKED_SHIPMENT: 25, COURIER_FEE_MISSING: 15 }, dataQuality: [{ code: "COURIER_SHIPMENT_NOT_LINKED", orders: 25, message: "These orders have no courier shipment linked, so their courier shipping cost is Unknown, not zero. Link them in Orders." }, { code: "COURIER_FEE_MISSING", orders: 15, message: "The courier has not reported a fee for these orders’ shipments, so their shipping cost is Unknown, not zero." }], truncated: false, ...over,
});
async function openShipping(page: Page, s = setting(), sum = summary()) {
  await setupApproved(page, { [`GET ${scope}/costs/shipping/setting`]: { json: s }, [`GET ${scope}/costs/shipping/summary`]: { json: sum } });
  await page.goto("/app/settings?tab=shipping");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("shipping-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("courier fees are labelled, and orders without a fee are counted as Unknown with the reasons, never 0", async ({ page }) => {
  await openShipping(page);
  await expect(page.getByTestId("shipping-source")).toContainText("Courier fees (Bosta)");
  const s = page.getByTestId("shipping-summary");
  await expect(s).toContainText("At least EGP 3,600");
  await expect(s).toContainText("60 of 100 orders have a known cost");
  await expect(s).toContainText("40");
  await expect(s).toContainText("lost money");
  const reasons = page.getByTestId("shipping-unknown");
  await expect(reasons.locator("[data-reason='NO_LINKED_SHIPMENT']")).toContainText("25 orders: No courier shipment is linked to the order");
  await expect(reasons.locator("[data-reason='COURIER_FEE_MISSING']")).toContainText("15 orders: The courier has not reported a fee yet");
  const q = page.getByTestId("shipping-quality");
  await expect(q.locator("[data-code='COURIER_SHIPMENT_NOT_LINKED']")).toContainText("Unknown, not zero");
  await expect(q.getByRole("link", { name: "Open Delivery" })).toHaveAttribute("href", "/app/orders?tab=delivery");
});

test("when every order's cost is unknown the cost reads Unknown, and an unconfirmed source says so", async ({ page }) => {
  await openShipping(page, setting({ confirmed: false, needsSetup: true, current: { source: "SHOPIFY_SHIPPING_CHARGE", isDefault: true }, history: [], available: { SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true, COURIER: false }, recommended: "SHOPIFY_SHIPPING_CHARGE" }), summary({ knownOrders: 0, unknownOrders: 100, knownCost: 0, profitLoss: 0, shippingLoss: 0, lossOrders: 0, unknownByReason: { NO_CHARGE_DATA: 100 }, dataQuality: [] }));
  await expect(page.getByTestId("shipping-source")).toContainText("Shopify shipping charge (default, not confirmed)");
  await expect(page.getByTestId("shipping-needs-setup")).toBeVisible();
  const s = page.getByTestId("shipping-summary");
  await expect(s.locator(".mx-kpi", { hasText: "Shipping cost" }).first()).toContainText("Unknown");
  await expect(page.getByTestId("shipping-unknown")).toContainText("Shopify gave no shipping amount");
  await expect(page.locator("[data-source='COURIER']")).toContainText("Connect a courier to use this.");
});

test("a failed shipping load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/costs/shipping/setting`]: () => (fail ? { status: 500, json: { message: "Could not read shipping", code: "INTERNAL" } } : { json: setting() }), [`GET ${scope}/costs/shipping/summary`]: { json: summary() } });
  await page.goto("/app/settings?tab=shipping");
  await goLive(page);
  await expect(page.getByText("Could not load shipping cost")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("shipping-live")).toBeVisible();
});

test("the demo shipping tab is unchanged without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/settings?tab=shipping");
  await expect(page.getByTestId("shipping-tab")).toBeVisible();
  await expect(page.getByTestId("shipping-live")).toHaveCount(0);
});

test("with a courier and nothing chosen its own fees are used, and nothing has to be confirmed", async ({ page }) => {
  await openShipping(page, setting({ confirmed: false, needsSetup: false, current: { source: "COURIER", isDefault: true }, history: [] }), summary({}));
  await expect(page.getByTestId("shipping-source")).toHaveText("Courier fees (Bosta)");
  await expect(page.getByTestId("shipping-automatic")).toContainText("Bosta's own fees are used automatically.");
  await expect(page.getByTestId("shipping-needs-setup")).toHaveCount(0);
});
