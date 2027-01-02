import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Courier shipments that are not linked to an order: why each waits, and linking, moving and unlinking by hand with a reason that is kept. */
const scope = "/v1/stores/store_test_1";
const O1 = "11111111-1111-4111-8111-111111111111";
const O2 = "22222222-2222-4222-8222-222222222222";
const item = (id: string, over: Record<string, unknown> = {}) => ({ id, providerShipmentId: `bosta-${id}`, trackingNumber: `BST-${id}`, merchantReference: "1042", kind: "FORWARD", status: "OUT_FOR_DELIVERY", statusOccurredAt: "2026-12-04T10:00:00.000Z", waitingBecause: "NO_ORDER", ...over });
const order = (id: string, name: string, over: Record<string, unknown> = {}) => ({ id, shopifyOrderId: `gid://shopify/Order/${id}`, name, shopifyCreatedAt: "2026-12-01T10:00:00.000Z", processedAt: null, cancelledAt: null, cancelReason: null, sourceName: "web", isTest: false, currencyCode: "EGP", presentmentCurrencyCode: null, displayFinancialStatus: "PAID", displayFulfillmentStatus: "FULFILLED", currentSubtotalAmount: "100", currentShippingAmount: "0", currentTotalDiscountsAmount: "0", currentTotalTaxAmount: "0", currentTotalAmount: "100", discountCodes: [], lineItemCount: 1, orderedQuantity: 1, currentQuantity: 1, refundCount: 0, refundedAmount: null, ...over });
const shipment = (over: Record<string, unknown> = {}) => ({
  id: "sh1", provider: "BOSTA", providerShipmentId: "bosta-1", trackingNumber: "BST-1001", merchantReference: "1042", kind: "FORWARD", rawType: "SEND", status: "OUT_FOR_DELIVERY", rawState: 41, rawStatusLabel: null, statusOccurredAt: "2026-12-04T10:00:00.000Z",
  codAmount: null, currencyCode: "EGP", shippingFeeAmount: null, codFeeAmount: null, feeDetails: null, destinationCity: null, destinationZone: null, providerCreatedAt: null, providerUpdatedAt: null, lastSeenAt: null, createdAt: "2026-12-02T10:00:00.000Z",
  linkedOrderId: null, linkedOrder: null, replaces: [], replacedBy: null, unknown: { shippingFee: null, codAmount: null, destination: null, order: "Not linked to a Shopify order yet" }, statusHistory: [], linkHistory: [], ...over,
});

type Call = { method: string; path: string; body: unknown };
function api(opts: { role?: string; unmatched?: unknown[]; pages?: Record<string, { items: unknown[]; nextCursor: string | null }>; linkFail?: { status: number; code: string; message: string }; linked?: boolean; total?: number; links?: unknown[] } = {}) {
  const calls: Call[] = [];
  let items = opts.unmatched ?? [item("a1"), item("a2", { merchantReference: null, waitingBecause: "NO_REFERENCE" })];
  let linked = opts.linked ?? false;
  const routes: Record<string, (r: import("@playwright/test").Request) => { status?: number; json: unknown }> = {
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, ...(opts.role ? { role: opts.role } : {}) }] } }),
    [`GET ${scope}/shipments/health`]: () => ({ json: { checkedAt: "2026-12-06T09:00:00.000Z", courierConnected: true, thresholds: {}, coverage: { note: "n", ordersFrom: "2026-11-01T00:00:00.000Z", ordersChecked: 1, shipmentsChecked: 1, mayBeIncomplete: false }, items: [] } }),
    [`GET ${scope}/shipments/unmatched`]: (r) => { const c = new URL(r.url()).searchParams.get("cursor"); calls.push({ method: "GET", path: `/unmatched${c ? `?cursor=${c}` : ""}`, body: undefined }); return { json: c && opts.pages?.[c] ? opts.pages[c] : { items, nextCursor: opts.pages ? "cur2" : null, ...(opts.total === undefined ? {} : { total: opts.total }) } }; },
    [`GET ${scope}/integrations/shopify/orders`]: (r) => { const q = new URL(r.url()).searchParams.get("q"); calls.push({ method: "GET", path: `/orders?q=${q ?? ""}`, body: undefined }); return { json: { items: [order(O1, "#1042"), order(O2, "#1043", { displayFinancialStatus: "PENDING", cancelledAt: "2026-12-02T00:00:00.000Z" })].filter((o) => !q || o.name.includes(q.replace(/^#?/, "#"))), page: 1, limit: 10, total: 2 } }; },
    [`GET ${scope}/shipments/sh1/links`]: () => ({ json: { items: opts.links ?? [] } }),
    [`GET ${scope}/shipments/sh1`]: () => ({ json: shipment(linked ? { linkedOrderId: O1, linkedOrder: { id: O1, name: "#1042", currencyCode: "EGP", total: 100, createdAt: "2026-12-01T10:00:00.000Z" }, unknown: { shippingFee: null, codAmount: null, destination: null, order: null } } : {}) }),
  };
  for (const id of ["a1", "a2", "sh1"]) {
    routes[`POST ${scope}/shipments/${id}/link`] = (r) => { calls.push({ method: "POST", path: `/${id}/link`, body: r.postDataJSON() }); if (opts.linkFail) return { status: opts.linkFail.status, json: { message: opts.linkFail.message, code: opts.linkFail.code } }; items = items.filter((i) => (i as { id: string }).id !== id); linked = true; return { json: { id, trackingNumber: "BST-1001", merchantReference: "1042", linkedOrderId: O1, status: "OUT_FOR_DELIVERY" } }; };
    routes[`POST ${scope}/shipments/${id}/unlink`] = (r) => { calls.push({ method: "POST", path: `/${id}/unlink`, body: r.postDataJSON() }); linked = false; return { json: { id, trackingNumber: "BST-1001", merchantReference: "1042", linkedOrderId: null, status: "OUT_FOR_DELIVERY" } }; };
  }
  return { routes, calls, writes: () => calls.filter((c) => c.method === "POST") };
}
async function open(page: Page, a: ReturnType<typeof api>, path = "/app/orders?tab=delivery") {
  await setupApproved(page, a.routes as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto(path);
}

test("shipments waiting for an order are listed with why, newest first, and no value is guessed", async ({ page }) => {
  await open(page, api());
  const box = page.getByTestId("unmatched-shipments");
  await expect(box.locator("li[data-shipment]")).toHaveCount(2);
  const a1 = box.locator('[data-shipment="a1"]');
  await expect(a1).toContainText("BST-a1");
  await expect(a1).toContainText("Out for delivery");
  await expect(a1).toContainText("Reference 1042. No Shopify order has this reference yet");
  await expect(box.locator('[data-shipment="a2"]')).toContainText("No reference. The courier sent no order number, and no order has this tracking number.");
  await expect(box).not.toContainText(/EGP|price|cash/i);
});

test("with nothing waiting it says so", async ({ page }) => {
  await open(page, api({ unmatched: [] }));
  await expect(page.getByTestId("unmatched-none")).toContainText("No courier shipment is waiting for an order.");
});

test("show more asks for the next page by cursor and does not repeat a shipment", async ({ page }) => {
  const a = api({ pages: { cur2: { items: [item("a2"), item("a3")], nextCursor: null } } });
  await open(page, a);
  const box = page.getByTestId("unmatched-shipments");
  await expect(box.locator("li[data-shipment]")).toHaveCount(2);
  await box.getByRole("button", { name: "Show more" }).click();
  await expect(box.locator("li[data-shipment]")).toHaveCount(3);
  expect(a.calls.map((c) => c.path)).toContain("/unmatched?cursor=cur2");
  await expect(box.getByRole("button", { name: "Show more" })).toHaveCount(0);
});

test("an owner links a shipment to an order they pick, with a reason; only those two fields are sent and the row goes", async ({ page }) => {
  const a = api();
  await open(page, a);
  const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
  await row.getByRole("button", { name: "Link to an order" }).click();
  const form = row.getByTestId("shipment-link-form");
  await form.getByRole("button", { name: "Link shipment" }).click();
  await expect(form.getByRole("alert")).toContainText("Choose the order this shipment belongs to.");
  await expect(form.getByRole("alert")).toContainText("Say why, in a few words.");
  expect(a.writes()).toHaveLength(0);
  await form.getByLabel("Find the order").fill("1042");
  await expect(form.locator(`[data-order="${O1}"]`)).toContainText("#1042");
  await expect(form.locator(`[data-order="${O2}"]`)).toHaveCount(0);
  await form.locator(`[data-order="${O1}"] input`).check();
  await form.getByLabel("Reason").fill("ab");
  await form.getByRole("button", { name: "Link shipment" }).click();
  await expect(form.getByRole("alert")).toContainText("Say why");
  await form.getByLabel("Reason").fill("Customer gave the order number by phone");
  await form.getByRole("button", { name: "Link shipment" }).click();
  await expect(page.getByTestId("unmatched-message")).toContainText("BST-a1: Linked to #1042.");
  expect(a.writes()).toEqual([{ method: "POST", path: "/a1/link", body: { orderId: O1, reason: "Customer gave the order number by phone" } }]);
  await expect(page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]')).toHaveCount(0);
});

test("a refusal is shown in words and the shipment stays: a changed link, the hourly limit, a missing order", async ({ page }) => {
  for (const [fail, text] of [
    [{ status: 409, code: "LINK_CONFLICT", message: "The shipment changed while you were linking it. Reload and try again." }, "changed while you were linking it"],
    [{ status: 429, code: "RATE_LIMITED", message: "Too many" }, "Too many link changes this hour"],
    [{ status: 404, code: "ORDER_NOT_FOUND", message: "Order not found" }, "That order was not found."],
  ] as const) {
    const a = api({ linkFail: fail });
    await open(page, a);
    const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
    await row.getByRole("button", { name: "Link to an order" }).click();
    const form = row.getByTestId("shipment-link-form");
    await form.getByLabel("Find the order").fill("1042");
    await form.locator(`[data-order="${O1}"] input`).check();
    await form.getByLabel("Reason").fill("Matches by phone call");
    await form.getByRole("button", { name: "Link shipment" }).click();
    await expect(form.getByRole("alert")).toContainText(text);
    await expect(page.getByTestId("unmatched-message")).toHaveCount(0);
    await expect(row).toBeVisible();
  }
});

test("an analyst reads the list and the reasons but has no link buttons", async ({ page }) => {
  await open(page, api({ role: "ANALYST" }));
  const box = page.getByTestId("unmatched-shipments");
  await expect(box.locator("li[data-shipment]")).toHaveCount(2);
  await expect(box).toContainText("Only owners and admins can link them.");
  await expect(box.getByRole("button", { name: /Link to an order/ })).toHaveCount(0);
});

test("the shipment panel of an unlinked shipment offers a link; of a linked one, a move and an unlink with a reason", async ({ page }) => {
  const a = api();
  await open(page, a, "/app/orders?tab=delivery&shipmentId=sh1");
  const panel = page.getByTestId("shipment-panel");
  await expect(panel).toContainText("Not linked to a Shopify order yet");
  await panel.getByRole("button", { name: "Link to an order" }).click();
  await panel.getByLabel("Find the order").fill("1042");
  await panel.locator(`[data-order="${O1}"] input`).check();
  await panel.getByLabel("Reason").fill("Referenced in the courier note");
  await panel.getByRole("button", { name: "Link shipment" }).click();
  await expect(panel.getByTestId("shipment-link-notice")).toContainText("Linked to #1042.");
  await expect(panel.getByTestId("shipment-order-link")).toHaveText("#1042");
  // Now linked: it can be moved or unlinked.
  await expect(panel.getByRole("button", { name: "Link to a different order" })).toBeVisible();
  await panel.getByRole("button", { name: "Unlink", exact: true }).click();
  await panel.getByRole("button", { name: "Unlink shipment" }).click();
  await expect(panel.getByRole("alert")).toContainText("Say why");
  await panel.getByLabel("Reason").fill("Wrong order");
  await panel.getByRole("button", { name: "Unlink shipment" }).click();
  await expect(panel.getByTestId("shipment-link-notice")).toContainText("Unlinked from the order.");
  expect(a.writes().map((w) => [w.path, w.body])).toEqual([["/sh1/link", { orderId: O1, reason: "Referenced in the courier note" }], ["/sh1/unlink", { reason: "Wrong order" }]]);
});

test("an analyst's shipment panel has no link controls", async ({ page }) => {
  await open(page, api({ role: "ANALYST", linked: true }), "/app/orders?tab=delivery&shipmentId=sh1");
  const panel = page.getByTestId("shipment-panel");
  await expect(panel).toContainText("Only owners and admins can link or unlink a shipment.");
  await expect(panel.getByTestId("shipment-link-actions")).toHaveCount(0);
});

test("a failed read shows the server's message with a retry", async ({ page }) => {
  const a = api();
  let fail = true;
  const ok = a.routes[`GET ${scope}/shipments/unmatched`]!;
  a.routes[`GET ${scope}/shipments/unmatched`] = (r) => (fail ? { status: 500, json: { message: "Could not read shipments", code: "INTERNAL" } } : ok(r));
  await open(page, a);
  await expect(page.getByText("Could not load unmatched shipments")).toBeVisible();
  await expect(page.getByText("Could not read shipments")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("unmatched-shipments").locator("li[data-shipment]")).toHaveCount(2);
});

test("the card says how many shipments are waiting in all, and counts down as one is linked", async ({ page }) => {
  await open(page, api({ total: 120 }));
  const total = page.getByTestId("unmatched-total");
  await expect(total).toHaveText("120 shipments are waiting. Showing 2.");
  const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
  await row.getByRole("button", { name: "Link to an order" }).click();
  const form = row.getByTestId("shipment-link-form");
  await form.getByLabel("Find the order").fill("1042");
  await form.locator(`[data-order="${O1}"] input`).check();
  await form.getByLabel("Reason").fill("Matches by phone call");
  await form.getByRole("button", { name: "Link shipment" }).click();
  await expect(total).toHaveText("119 shipments are waiting. Showing 1.");
});

test("without a total from the server no count is claimed", async ({ page }) => {
  await open(page, api());
  await expect(page.getByTestId("unmatched-shipments").locator("li[data-shipment]")).toHaveCount(2);
  await expect(page.getByTestId("unmatched-total")).toHaveCount(0);
});

test("the shipment's link history names the person; an automatic link says Automatic and a person with no name is a team member", async ({ page }) => {
  const links = [
    { id: "k3", orderId: O1, action: "LINKED", method: "MANUAL", actorUserId: "u1", actorName: "Mona Hassan", reason: "Customer called", createdAt: "2026-12-05T10:00:00.000Z" },
    { id: "k2", orderId: null, action: "UNLINKED", method: "MANUAL", actorUserId: "u2", actorName: null, reason: "Wrong order", createdAt: "2026-12-04T10:00:00.000Z" },
    { id: "k1", orderId: O1, action: "LINKED", method: "AUTO_EXACT", actorUserId: null, actorName: null, reason: null, createdAt: "2026-12-03T10:00:00.000Z" },
  ];
  await open(page, api({ links }), "/app/orders?tab=delivery&shipmentId=sh1");
  const history = page.getByTestId("shipment-links");
  await expect(history.getByRole("row", { name: /Customer called/ })).toContainText("Mona Hassan");
  await expect(history.getByRole("row", { name: /Wrong order/ })).toContainText("A team member");
  await expect(history.getByRole("row", { name: /Automatic exact match/ })).toContainText("Automatic");
  await expect(history).not.toContainText(/User [0-9a-f]{8}/);
});

const suggestion = (orderId: string, orderName: string, over: Record<string, unknown> = {}) => ({ orderId, orderName, orderedAt: "2026-12-01T10:00:00.000Z", strength: "LIKELY", reasons: ["SAME_CASH", "SAME_REGION", "CLOSE_DATE"], ...over });
const waiting = (id: string, suggestions: unknown[]) => item(id, { merchantReference: null, waitingBecause: "NO_REFERENCE", codAmount: 570, currencyCode: "EGP", destinationCity: "Cairo", createdAtCourier: "2026-12-02T10:00:00.000Z", suggestions });
function suggesting(opts: { role?: string; unmatched: unknown[]; result?: string; status?: number }) {
  const a = api({ ...opts, total: opts.unmatched.length });
  for (const [path, done] of [["confirm", "LINKED"], ["refuse", "REFUSED"]] as const)
    a.routes[`POST ${scope}/shipments/suggestions/${path}`] = (r) => {
      const body = r.postDataJSON() as { items: object[] };
      a.calls.push({ method: "POST", path: `/suggestions/${path}`, body });
      return opts.status ? { status: opts.status, json: { message: "no", code: "X" } } : { json: { items: body.items.map((i, n) => ({ ...i, result: n === 0 ? (opts.result ?? done) : done })) } };
    };
  return a;
}

test("an order that looks right is flagged with why, and links only when a person confirms it", async ({ page }) => {
  const a = suggesting({ unmatched: [waiting("a1", [suggestion(O1, "#1042")])] });
  await open(page, a);
  const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
  await expect(row.getByTestId("unmatched-facts-a1")).toContainText(/Made Dec 2, 2026 · to Cairo · .*570.* to collect/);
  await expect(row).toContainText("Likely match");
  await expect(row).toContainText("Same cash amount, same governorate and sent soon after the order.");
  expect(a.writes()).toHaveLength(0);
  await row.getByRole("button", { name: "Link BST-a1 to #1042" }).click();
  await expect(page.getByTestId("unmatched-message")).toHaveText("BST-a1: Linked to #1042.");
  expect(a.writes()).toEqual([{ method: "POST", path: "/suggestions/confirm", body: { items: [{ shipmentId: "a1", orderId: O1 }] } }]);
  await expect(page.getByTestId("unmatched-shipments").locator("li[data-shipment]")).toHaveCount(0);
});

test("not this order takes the suggestion away and keeps the shipment waiting", async ({ page }) => {
  const a = suggesting({ unmatched: [waiting("a1", [suggestion(O1, "#1042", { strength: "POSSIBLE" }), suggestion(O2, "#1043", { strength: "POSSIBLE" })])] });
  await open(page, a);
  const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
  await expect(row.getByText("Possible match")).toHaveCount(2);
  await row.getByRole("button", { name: "#1042 is not the order of BST-a1" }).click();
  await expect(row.locator("[data-suggestion]")).toHaveCount(1);
  await expect(row.locator(`[data-suggestion="${O2}"]`)).toBeVisible();
  expect(a.writes()).toEqual([{ method: "POST", path: "/suggestions/refuse", body: { items: [{ shipmentId: "a1", orderId: O1 }] } }]);
});

test("all likely matches link together; possible ones, and one that changed meanwhile, stay", async ({ page }) => {
  const a = suggesting({ unmatched: [waiting("a1", [suggestion(O1, "#1042")]), waiting("a2", [suggestion(O2, "#1043")]), waiting("a3", [suggestion("33333333-3333-4333-8333-333333333333", "#1044", { strength: "POSSIBLE" })])], result: "CHANGED" });
  await open(page, a);
  await page.getByRole("button", { name: "Link all 2 likely matches" }).click();
  await expect(page.getByTestId("suggestion-error")).toContainText("One shipment changed meanwhile and was not linked.");
  const box = page.getByTestId("unmatched-shipments");
  await expect(box.locator('[data-shipment="a2"]')).toHaveCount(0);
  await expect(box.locator('[data-shipment="a1"]')).toBeVisible();
  await expect(box.locator('[data-shipment="a3"]')).toBeVisible();
  expect(a.writes()[0]!.body).toEqual({ items: [{ shipmentId: "a1", orderId: O1 }, { shipmentId: "a2", orderId: O2 }] });
});

test("an analyst sees the flag without buttons, and a refused write keeps the row", async ({ page }) => {
  await open(page, suggesting({ role: "ANALYST", unmatched: [waiting("a1", [suggestion(O1, "#1042")])] }));
  const row = page.getByTestId("unmatched-shipments").locator('[data-shipment="a1"]');
  await expect(row).toContainText("Likely match");
  await expect(row.locator("[data-suggestion]").getByRole("button")).toHaveCount(0);
  await open(page, suggesting({ status: 429, unmatched: [waiting("a1", [suggestion(O1, "#1042")])] }));
  await row.getByRole("button", { name: "Link BST-a1 to #1042" }).click();
  await expect(page.getByTestId("suggestion-error")).toContainText("Too many link changes this hour");
  await expect(row).toBeVisible();
});
