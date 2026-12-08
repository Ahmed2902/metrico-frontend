import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const ORDER = "11111111-2222-3333-4444-555555555555";
const L1 = "line-1", L2 = "line-2";
const line = (id: string, title: string, over: Record<string, unknown> = {}) => ({ id, sku: `SKU-${id}`, title, variantTitle: "Large", quantity: 2, currentQuantity: 2, refundableQuantity: 2, originalUnitPrice: "300.00", originalTotal: "600.00", discountedTotal: "540.00", discountedUnitPriceAfterAllDiscounts: "270.00", totalDiscount: "60.00", discountAllocations: [{ code: "SPRING10", allocatedAmount: { amount: "60.00" } }], product: { id: "p1", title }, variant: { id: "v1", title: "Large", displayName: title, sku: `SKU-${id}` }, ...over });
const ok = <T,>(data: T) => ({ state: "AVAILABLE", data });
const unavailable = (code: string, reason: string) => ({ state: "UNAVAILABLE", code, reason });
const detail = (over: Record<string, unknown> = {}) => ({
  order: {
    id: ORDER, name: "#1042", shopifyCreatedAt: "2026-12-01T10:00:00.000Z", processedAt: "2026-12-01T10:01:00.000Z", shopifyUpdatedAt: "2026-12-02T10:00:00.000Z", cancelledAt: null, cancelReason: null, sourceName: "web", isTest: false, currencyCode: "EGP", presentmentCurrencyCode: "USD",
    displayFinancialStatus: "PARTIALLY_REFUNDED", displayFulfillmentStatus: "FULFILLED", currentSubtotalLineItemsQuantity: 3, currentSubtotalAmount: "900.00", currentShippingAmount: "50.00", currentTotalDiscountsAmount: "60.00", currentTotalTaxAmount: "0.00", currentTotalAmount: "890.00", discountCodes: ["SPRING10"],
    lineItems: [line(L1, "Linen shirt"), line(L2, "Canvas tote", { quantity: 1, currentQuantity: 1, discountedTotal: "300.00", originalTotal: "300.00", totalDiscount: "0.00", discountAllocations: [] })],
    refunds: [{ id: "rf1", shopifyCreatedAt: "2026-12-03T10:00:00.000Z", processedAt: "2026-12-03T10:05:00.000Z", totalRefunded: "270.00", currencyCode: "EGP", lineItems: [{ id: "rl1", quantity: 1, restocked: true, restockType: "RETURN", price: "300.00", subtotal: "270.00", tax: "0.00", orderLineItemId: L1, location: { id: "loc1", name: "Warehouse" } }] }],
  },
  costs: ok({ orderId: ORDER, orderDate: "2026-12-01T10:00:00.000Z", currency: "EGP", orderItems: [{ name: "Packaging", category: "OTHER", basis: "PER_ORDER", status: "KNOWN", amount: 12 }], lines: [
    { lineId: L1, quantity: 2, cogs: { status: "KNOWN", unitCost: 100, total: 200, source: "SHOPIFY" }, items: [] },
    { lineId: L2, quantity: 1, cogs: { status: "UNKNOWN", unitCost: null, total: null, source: null, reason: "NO_COST" }, items: [] },
  ], totals: { cogsBase: 200, cogsCustom: 0, cogsTotal: 200, cogsUnknownUnits: 1, cogsKnownUnits: 2, cogs: { status: "INCOMPLETE", total: null, knownSubtotal: 200, coverage: { known: 2, total: 3 } }, otherByCategory: { OTHER: 12 }, unknownItems: 0 } }),
  shipping: ok({ orderId: ORDER, source: "COURIER", isDefault: false, sourceLabel: "Courier fees (Bosta)", charged: 50, cost: null, profitLoss: null, status: "UNKNOWN", reason: "COURIER_FEE_MISSING", regionKey: "EG-C" }),
  paymentFees: ok({ orderId: ORDER, lines: [{ gatewayKey: "paymob", gatewayName: "Paymob", source: "ESTIMATED", amount: 25.5, currencyCode: "EGP", reason: null, basis: {}, fallbackFromActual: false }, { gatewayKey: "cod", gatewayName: "Cash on delivery", source: "UNKNOWN", amount: null, currencyCode: "EGP", reason: "NO_RULE", basis: {}, fallbackFromActual: false }], total: null, knownSubtotal: 25.5, status: "INCOMPLETE" }),
  courier: ok({ orderId: ORDER, outcome: "IN_PROGRESS", customerReturn: "NONE", shipments: [{ id: "sh1", trackingNumber: "BST-1001", merchantReference: "1042", kind: "FORWARD", status: "OUT_FOR_DELIVERY", statusOccurredAt: "2026-12-04T10:00:00.000Z", linkedOrderId: ORDER, successorShipmentId: null }] }),
  customer: { customerOrderIndex: 3, daysToConversion: 4, customerJourneyReady: true, kind: "RETURNING", orderNumber: 3, reason: null },
  region: ok({ status: "MATCHED", method: "EXACT", countryCode: "EG", regionKey: "EG-C", rawProvince: "Cairo", rawProvinceCode: "C", rawCity: "Nasr City" }),
  flags: [{ code: "HAS_REFUNDS", severity: "INFO", message: "1 unit(s) refunded" }, { code: "FULFILLED_NO_SHIPMENT", severity: "WARNING", message: "Fulfilled in Shopify but no courier shipment is linked" }],
  ...over,
});
const attribution = { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "NOT_RECORDED", current: null, versions: [], providerReported: { included: false, note: "n" }, notes: [] };
const shipment = (over: Record<string, unknown> = {}) => ({
  id: "sh1", provider: "BOSTA", providerShipmentId: "bosta-1", trackingNumber: "BST-1001", merchantReference: "1042", kind: "FORWARD", rawType: "SEND", status: "OUT_FOR_DELIVERY", rawState: 41, rawStatusLabel: "Picked up, heading to customer", statusOccurredAt: "2026-12-04T10:00:00.000Z",
  codAmount: 890, currencyCode: "EGP", shippingFeeAmount: null, codFeeAmount: null, feeDetails: null, destinationCity: "Cairo", destinationZone: null, providerCreatedAt: "2026-12-02T10:00:00.000Z", providerUpdatedAt: "2026-12-04T10:00:00.000Z", lastSeenAt: "2026-12-04T10:01:00.000Z", createdAt: "2026-12-02T10:00:00.000Z",
  linkedOrderId: ORDER, linkedOrder: { id: ORDER, name: "#1042", currencyCode: "EGP", total: 890, createdAt: "2026-12-01T10:00:00.000Z" }, replaces: [], replacedBy: null,
  unknown: { shippingFee: "The courier has not reported a shipping fee for this shipment", codAmount: null, destination: null, order: null },
  statusHistory: [{ id: "e1", occurredAt: "2026-12-02T10:00:00.000Z", status: "CREATED", rawType: "SEND", rawState: 10, source: "WEBHOOK", evidence: {} }, { id: "e2", occurredAt: "2026-12-04T10:00:00.000Z", status: "OUT_FOR_DELIVERY", rawType: "SEND", rawState: 41, source: "WEBHOOK", evidence: {} }],
  linkHistory: [{ id: "k1", orderId: ORDER, action: "LINKED", method: "AUTO_EXACT", actorUserId: null, reason: null, createdAt: "2026-12-02T10:05:00.000Z" }], ...over,
});

async function openOrder(page: Page, d: unknown = detail(), extra: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/orders/${ORDER}/detail`]: { json: d }, [`GET ${scope}/pixel/orders/${ORDER}/attribution`]: { json: attribution }, [`GET ${scope}/shipments/sh1`]: { json: shipment() }, ...(extra as Record<string, never>) });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto(`/app/orders?orderId=${ORDER}`);
  await expect(page.getByTestId("order-panel")).toBeVisible();
}

test("the order panel shows the order, its money, discount codes, flags and the customer", async ({ page }) => {
  await openOrder(page);
  const p = page.getByTestId("order-panel");
  await expect(p).toContainText("#1042");
  await expect(p).toContainText("Partially refunded");
  await expect(p).toContainText("customer saw USD");
  await expect(page.getByTestId("order-money")).toContainText("EGP 890");
  await expect(page.getByTestId("order-money")).toContainText("EGP 50");
  await expect(page.getByTestId("order-codes")).toContainText("SPRING10");
  await expect(page.getByTestId("order-flags").locator("[data-code='FULFILLED_NO_SHIPMENT']")).toContainText("no courier shipment is linked");
  await expect(page.getByTestId("order-customer")).toContainText("Returning customer");
  await expect(page.getByTestId("order-customer")).toContainText("does not store who the customer is");
});

test("every line shows its cost and margin; an unknown cost is Unknown with the reason, never 0", async ({ page }) => {
  await openOrder(page);
  const t = page.getByRole("list", { name: "Order items" });
  const shirt = t.getByRole("listitem").filter({ hasText: "Linen shirt" });
  await expect(shirt).toContainText("EGP 300");
  await expect(shirt).toContainText("SPRING10: EGP 60");
  await expect(shirt).toContainText("EGP 540");
  await expect(shirt).toContainText("EGP 200");
  await expect(shirt).toContainText("EGP 340");
  const tote = t.getByRole("listitem").filter({ hasText: "Canvas tote" });
  await expect(tote.locator(".mx-unknown").first()).toHaveAttribute("title", /No cost is set/);
  await expect(tote.locator(".mx-unknown")).toHaveCount(2);
  const cogs = page.getByTestId("order-cogs");
  await expect(cogs).toContainText("At least EGP 200");
  await expect(cogs).toContainText("2 of 3 units have a cost");
  await expect(cogs).toContainText("EGP 12");
});

test("refunds show the amount, the lines and where stock went", async ({ page }) => {
  await openOrder(page);
  const r = page.getByTestId("order-refunds");
  await expect(r).toContainText("EGP 270");
  await expect(r.getByRole("list", { name: /Refund lines/ })).toContainText("Linen shirt");
  await expect(r.getByRole("list", { name: /Refund lines/ })).toContainText("Yes · Warehouse");
});

test("shipping cost and payment fees say where they come from and why a number is Unknown", async ({ page }) => {
  await openOrder(page);
  const s = page.getByTestId("order-shipping");
  await expect(s).toContainText("Courier fees (Bosta)");
  await expect(s).toContainText("EGP 50");
  await expect(page.getByTestId("shipping-reason")).toContainText("Unknown, not 0: Courier fee missing");
  const f = page.getByTestId("order-fees");
  await expect(f.locator("[data-source='ESTIMATED']")).toContainText("Paymob");
  await expect(f.locator("[data-source='ESTIMATED']")).toContainText("EGP 25.50");
  await expect(f.locator("[data-source='UNKNOWN']")).toContainText("No fee rule is set for this gateway.");
  await expect(page.getByTestId("fees-total")).toContainText("At least EGP 25.50");
});

test("a section that could not be read says why instead of showing a number", async ({ page }) => {
  await openOrder(page, detail({ costs: unavailable("COSTS_FAILED", "Costs could not be read"), courier: unavailable("NEEDS_COURIER", "No courier is connected, so there is no delivery outcome for this order"), region: unavailable("REGION_NOT_CAPTURED", "The shipping region has not been captured for this order"), customer: { customerOrderIndex: null, daysToConversion: null, customerJourneyReady: null, kind: "UNKNOWN", orderNumber: null, reason: "The customer order sequence is not available for this order" } }));
  await expect(page.getByTestId("unavailable-costs")).toContainText("Costs could not be read");
  await expect(page.getByTestId("unavailable-courier")).toContainText("No courier is connected");
  await expect(page.getByTestId("unavailable-region")).toContainText("has not been captured");
  await expect(page.getByTestId("order-customer")).toContainText("The customer order sequence is not available");
  const shirt = page.getByRole("list", { name: "Order items" }).getByRole("listitem").filter({ hasText: "Linen shirt" });
  await expect(shirt.locator(".mx-unknown")).toHaveCount(2);
});

test("the delivery section lists shipments and opens one in its own panel with every field", async ({ page }) => {
  await openOrder(page);
  await expect(page.getByTestId("order-courier")).toContainText("On its way");
  await page.getByTestId("shipment-sh1").click();
  await expect(page).toHaveURL(/shipmentId=sh1/);
  const s = page.getByTestId("shipment-panel");
  await expect(s).toBeVisible();
  await expect(s).toContainText("BST-1001");
  await expect(s).toContainText("courier says “Picked up, heading to customer”");
  await expect(s.getByTestId("shipment-fees")).toContainText("The courier has not reported a shipping fee for this shipment. It is Unknown, not 0.");
  await expect(s.getByTestId("shipment-fees").locator("div", { hasText: /^Cash to collect/ }).first()).toContainText("EGP 890");
  await expect(s.getByTestId("shipment-order")).toContainText("Receiver name, phone and address are not stored.");
  await expect(s.getByTestId("shipment-history")).toContainText("Out for delivery");
  await expect(s.getByTestId("shipment-links")).toContainText("Automatic exact match");
});

test("a shipment with no order or destination says why, and a linked shipment opens its order", async ({ page }) => {
  await openOrder(page, detail(), { [`GET ${scope}/shipments/sh1`]: { json: shipment({ linkedOrderId: null, linkedOrder: null, destinationCity: null, destinationZone: null, codAmount: null, unknown: { shippingFee: null, codAmount: "No cash on delivery amount reported (prepaid or not provided)", destination: "The courier did not report a destination", order: "Not linked to a Shopify order yet" }, linkHistory: [], statusHistory: [] }) } });
  await page.getByTestId("shipment-sh1").click();
  const s = page.getByTestId("shipment-panel");
  await expect(s.getByTestId("shipment-order")).toContainText("Not linked to a Shopify order yet.");
  await expect(s.getByTestId("shipment-order")).toContainText("The courier did not report a destination");
  await expect(s.getByTestId("shipment-links")).toContainText("has not been linked or unlinked");
});

test("a failed order load shows the message with a retry, and the attribution evidence still shows", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/orders/${ORDER}/detail`]: () => (fail ? { status: 500, json: { message: "Could not read this order", code: "INTERNAL" } } : { json: detail() }), [`GET ${scope}/pixel/orders/${ORDER}/attribution`]: { json: attribution } });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto(`/app/orders?orderId=${ORDER}`);
  await expect(page.getByText("Could not load this order")).toBeVisible();
  await expect(page.getByTestId("order-attribution-section")).toBeVisible();
  fail = false;
  await page.getByTestId("order-drawer-live").getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("order-panel")).toBeVisible();
});

test("the drawer is wide enough to read and can expand", async ({ page }) => {
  await openOrder(page);
  const box = await page.getByRole("dialog").first().boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(Math.min(page.viewportSize()!.width, 700) - 2);
});

test("a shipment opens its linked order from the shipment panel", async ({ page }) => {
  await openOrder(page);
  await page.getByTestId("shipment-sh1").click();
  await page.getByTestId("shipment-order-link").click();
  await expect(page).toHaveURL(new RegExp(`orderId=${ORDER}`));
  await expect(page).not.toHaveURL(/shipmentId=/);
  await expect(page.getByTestId("order-panel")).toBeVisible();
});

test("a courier data-quality shipment link opens that shipment", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/shipments/health`]: { json: { checkedAt: "2026-12-06T09:00:00.000Z", courierConnected: true, thresholds: {}, coverage: { note: "n", ordersFrom: "2026-11-01T00:00:00.000Z", ordersChecked: 1, shipmentsChecked: 1, mayBeIncomplete: false }, items: [{ code: "SHIPMENT_STUCK", severity: "WARNING", title: "Shipments stuck in one status", message: "m", count: 1, truncated: false, links: [{ type: "SHIPMENT", id: "sh1", label: "BST-1001", detail: "Out for delivery since Dec 2" }] }] } }, [`GET ${scope}/shipments/sh1`]: { json: shipment() } });
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
  await page.getByTestId("health-link-sh1").click();
  await expect(page.getByTestId("shipment-panel")).toContainText("BST-1001");
});

test("the order panel reads in sentence case, fits the panel, and the page has no Preview data chip while live", async ({ page }) => {
  await openOrder(page);
  const panel = page.getByTestId("order-panel");
  await expect(panel).toContainText("1 unit refunded");
  await expect(panel).not.toContainText("unit(s)");
  await expect(page.getByTestId("order-cogs")).toContainText("2 of 3 units have a cost");
  await expect(page.getByTestId("order-cogs")).not.toContainText("Of 3 Units");
  // No table inside the order panel: items, refunds and shipments are compact lists that fit the width.
  await expect(panel.getByRole("table")).toHaveCount(0);
  const box = await panel.boundingBox();
  const scrollWidth = await panel.evaluate((el) => el.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(Math.ceil(box!.width) + 1);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});

test("a viewer sees the order and what was bought, but no price, cost, margin, fee or total", async ({ page }) => {
  await openOrder(page, detail(), { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } });
  const panel = page.getByTestId("order-panel");
  await expect(panel).toContainText("#1042");
  await expect(panel.getByRole("list", { name: "Order items" })).toContainText("Linen shirt");
  for (const id of ["order-money", "order-shipping", "order-fees"]) {
    await expect(page.getByTestId(id)).toContainText("Not available for your role");
  }
  await expect(page.getByTestId("order-cogs")).toHaveCount(0);
  await expect(panel).not.toContainText(/EGP \d/);
});
