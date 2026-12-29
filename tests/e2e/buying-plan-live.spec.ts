import { expect, test, type Page, type Request, type Route } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Costs and expenses > What to order: the stock buying plan, purchases and supplier terms (contract v1.4, section A). */
const scope = "/v1/stores/store_test_1";
const TODAY = "2026-12-23";
const item = (over: Record<string, unknown> = {}) => ({ variantId: "v1", productId: "11111111-1111-4111-8111-111111111111", productTitle: "Linen shirt", variantTitle: "Small", sku: "LS-S", available: 6, incoming: 0, onOrder: 0, unitsPerDay: 2, stockOutDate: "2026-12-26", status: "REORDER_NOW", orderBy: "2026-12-20", arrivesBy: "2027-01-03", suggestedUnits: 94, unitCost: 120, lineCost: 11280, reason: "It sells 2 a day and runs out before a new order could arrive.", ...over });
const TERMS = { supplierName: "Nile Linen Co", depositPercent: 30, balanceDue: "DAYS_AFTER_ARRIVAL", balanceDays: 30 };
const plan = (over: Record<string, unknown> = {}) => ({
  currency: "EGP", today: TODAY, coverDays: 30,
  totals: { suggestedCost: null, knownCost: 13680, unitsWithoutCost: 25, openPurchases: 2, dueNext30Days: 5400, dueNext30DaysReason: null },
  suppliers: [
    { supplierName: "Nile Linen Co", terms: TERMS, orderBy: "2026-12-20", suggestedCost: 13680, knownCost: 13680, unitsWithoutCost: 0, items: [
      item({ variantId: "v3", productTitle: "Wool scarf", variantTitle: null, status: "OK", suggestedUnits: 0, available: 300, stockOutDate: "2027-06-01", orderBy: null, arrivesBy: null, lineCost: 0, reason: "Enough stock for 160 days." }),
      item({ variantId: "v2", variantTitle: "Large", status: "REORDER_SOON", orderBy: "2026-12-30", arrivesBy: "2027-01-13", suggestedUnits: 20, lineCost: 2400, incoming: 10, onOrder: 10, reason: "Order within a week." }), item()] },
    { supplierName: "Delta Bags", terms: null, orderBy: "2027-01-05", suggestedCost: null, knownCost: 0, unitsWithoutCost: 10, items: [item({ variantId: "v5", productId: "p-canvas-tote", productTitle: "Canvas tote", variantTitle: "Default Title", sku: null, status: "REORDER_SOON", orderBy: "2027-01-05", arrivesBy: "2027-01-12", suggestedUnits: 10, unitCost: null, lineCost: null, incoming: null, available: null })] },
    { supplierName: null, terms: null, orderBy: "2027-01-02", suggestedCost: null, knownCost: 0, unitsWithoutCost: 15, items: [item({ variantId: "v6", productId: "p-sun-hat", productTitle: "Sun hat", variantTitle: null, status: "REORDER_SOON", orderBy: "2027-01-02", suggestedUnits: 15, unitCost: null, lineCost: null })] },
  ],
  notPlanned: [{ variantId: "v9", productTitle: "Gift card", variantTitle: null, reason: "Shopify does not track its stock." }], ...over,
});
const line = (over: Record<string, unknown> = {}) => ({ variantId: "v1", title: "Linen shirt (Small)", units: 50, unitCost: 120, lineCost: 6000, ...over });
const purchase = (id: string, over: Record<string, unknown> = {}) => ({ id, supplierName: "Nile Linen Co", status: "PLANNED", orderDate: "2026-12-28", expectedArrivalDate: "2027-01-11", receivedDate: null, notes: null, currency: "EGP", lines: [line()], total: 6000, payments: [{ id: `${id}-d`, label: "DEPOSIT", dueDate: "2026-12-28", amount: 1800, paidDate: null, fromTerms: true }], createdAt: "", updatedAt: "", ...over });
const PURCHASES = [
  purchase("planned"),
  purchase("ordered", { status: "ORDERED", orderDate: "2026-12-10", expectedArrivalDate: null, lines: [line(), line({ variantId: null, title: "Hang tags", unitCost: null, lineCost: null })], total: null, payments: [{ id: "paid", label: "DEPOSIT", dueDate: "2026-12-10", amount: 1500, paidDate: "2026-12-11", fromTerms: true }, { id: "late", label: "OTHER", dueDate: "2026-12-20", amount: 700, paidDate: null, fromTerms: true }, { id: "undated", label: "BALANCE", dueDate: null, amount: 3500, paidDate: null, fromTerms: true }] }),
  purchase("received", { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01" }),
  purchase("cancelled", { status: "CANCELLED", orderDate: "2026-12-01", supplierName: null, payments: [{ id: "c-old", label: "DEPOSIT", dueDate: "2026-12-01", amount: 900, paidDate: null, fromTerms: true }] }),
];
const purchases = (items: unknown[] = PURCHASES, total = items.length, page = 1) => ({ currency: "EGP", items, pagination: { page, limit: 10, total } });
const SUPPLIERS = { suppliers: [{ supplierName: "Nile Linen Co", terms: TERMS, variants: 3 }, { supplierName: "Delta Bags", terms: null, variants: 1 }] };
const missing = { status: 404, json: { code: "NOT_FOUND", message: "Route not found" } };

type Call = { method: string; path: string; query: URLSearchParams; body: unknown; headers: Record<string, string> };
async function open(page: Page, routes: Record<string, unknown> = {}, { role = "OWNER", live = true, at = "2026-12-23T15:00:00Z" } = {}) {
  // The store is in New York: 15:00 UTC is still the same day there.
  await page.clock.setFixedTime(new Date(at));
  const calls: Call[] = [];
  page.on("request", (r) => { const u = new URL(r.url()); const start = u.pathname.indexOf(`${scope}/inventory/`); if (start >= 0 && r.method() !== "OPTIONS") calls.push({ method: r.method(), path: u.pathname.slice(start + scope.length), query: u.searchParams, body: r.postDataJSON(), headers: r.headers() }); });
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${scope}/inventory/buying-plan`]: { json: plan() }, [`GET ${scope}/inventory/suppliers`]: { json: SUPPLIERS }, [`GET ${scope}/inventory/purchases`]: { json: purchases() }, ...routes,
  } as never);
  if (live) { await page.goto("/app/tracking"); await goLive(page); }
  await page.goto("/app/finance?tab=expenses&view=order");
  return calls;
}
const mine = (calls: Call[]) => calls.filter((c) => /buying-plan|suppliers|purchases|overrides/.test(c.path));
const writes = (calls: Call[]) => calls.filter((c) => c.method !== "GET").map(({ method, path, body }) => ({ method, path, body }));
const reads = (calls: Call[], path: string) => calls.filter((c) => c.method === "GET" && c.path === path).length;
const group = (page: Page, name: string) => page.locator(`[data-testid="plan-supplier"][data-supplier="${name}"]`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** Answers one write only when told to, so a test can act while it is on its way. */
async function hold(page: Page, method: string, path: string, answer: () => unknown) {
  let free!: () => void; const gate = new Promise<void>((r) => { free = r; }); let arrived!: () => void; const sent = new Promise<void>((r) => { arrived = r; });
  await page.route((u) => u.pathname.endsWith(`${scope}${path}`), async (route: Route) => { if (route.request().method() !== method) return route.fallback(); arrived(); await gate; await route.fulfill({ contentType: "application/json", body: JSON.stringify(answer()) }); });
  return { free, sent };
}
const noSidewaysScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("the plan shows each supplier, urgent items first, unknown costs in words, and what could not be planned", async ({ page }) => {
  await open(page);
  const totals = page.getByTestId("buying-totals");
  await expect(totals).toContainText("Unknown");
  await expect(totals).toContainText("EGP 13,680 for the items with a cost, 25 units have no cost.");
  await expect(totals).not.toContainText(/at least/i);
  await expect(totals.getByRole("link", { name: "Add costs" })).toHaveAttribute("href", /tab=costs/);
  await expect(totals).toContainText("EGP 5,400");
  const nile = group(page, "Nile Linen Co");
  await expect(nile).toContainText("Order by Dec 20 (the date has passed, 3 days ago)");
  await expect(nile).toContainText("You pay a 30% deposit when you order and the rest 30 days after the stock arrives.");
  const rows = nile.locator("tbody tr");
  await expect(rows.nth(0)).toContainText("Order now");
  await expect(rows.nth(0)).toContainText("It sells 2 a day and runs out before a new order could arrive.");
  await expect(rows.nth(0)).toContainText("in 3 days");
  await expect(rows.nth(0)).toContainText("EGP 11,280");
  await expect(rows.nth(1)).toContainText("10 on open purchases");
  await expect(rows.nth(2)).toContainText("Enough stock for 160 days.");
  await expect(nile.getByRole("table", { name: "Enough stock: Nile Linen Co" }).getByRole("row")).toHaveCount(2);
  const tote = page.getByTestId("plan-item-v5");
  await expect(tote.locator('[data-value-state="unknown"]')).toHaveCount(4);
  await expect(group(page, "Delta Bags")).toContainText("No payment terms set.");
  await expect(group(page, "Delta Bags").getByTestId("plan-supplier-cost")).toContainText("Unknown. None of these items has a cost yet.");
  await expect(page.getByTestId("buying-plan")).not.toContainText("EGP 0 for the items");
  await expect(group(page, "")).toContainText("No supplier set");
  await expect(page.getByTestId("not-planned")).toContainText("Shopify does not track its stock.");
  await noSidewaysScroll(page);
});

test("it lives in Finance now: an old link to it on Products opens it there, and Products keeps no copy", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1, name: "What to order" })).toBeVisible();
  await page.goto("/app/business?tab=products&view=buying-plan");
  await expect(page).toHaveURL(/\/app\/finance\?tab=expenses&view=order/);
  await expect(page.getByTestId("buying-plan")).toBeVisible();
  await page.goto("/app/business?tab=products#products-buying-plan");
  await expect(page).toHaveURL(/\/app\/finance\?tab=expenses&view=order/);
  await page.goto("/app/business?tab=products");
  await expect(page.getByTestId("products-screen")).toBeVisible();
  await expect(page.getByTestId("buying-plan")).toHaveCount(0);
});

test("changing how long new stock should last asks for a new plan", async ({ page }) => {
  const calls = await open(page);
  await page.getByLabel("New stock should last").selectOption("60");
  await expect.poll(() => calls.filter((c) => c.path === "/inventory/buying-plan").map((c) => c.query.get("coverDays")).pop()).toBe("60");
});

test("a purchase is made from the plan: changed lines, a custom line, no payments sent, and the server's total shown after saving", async ({ page }) => {
  const calls = await open(page, { [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new", { total: 12480, expectedArrivalDate: null, payments: [{ id: "n1", label: "DEPOSIT", dueDate: "2026-12-23", amount: 3744, paidDate: null, fromTerms: true }, { id: "n2", label: "BALANCE", dueDate: null, amount: 8736, paidDate: null, fromTerms: true }] }) } });
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog", { name: "New purchase" });
  await expect(form.getByLabel("Supplier", { exact: true })).toHaveValue("Nile Linen Co");
  await expect(form.getByLabel("Units of Linen shirt (Small)")).toHaveValue("94");
  await expect(form.getByTestId("purchase-line")).toHaveCount(2);
  await expect(form.getByTestId("total-after")).toHaveText("The total appears after you save.");
  await expect(form.getByTestId("payments-note")).toContainText("added from this supplier's terms when you save");
  await form.getByLabel("Units of Linen shirt (Small)").fill("100");
  await form.getByRole("button", { name: "Remove Linen shirt (Large)" }).click();
  await form.getByRole("button", { name: "Type another item" }).click();
  await expect(form.getByTestId("typed-note")).toContainText("An item you type is not counted in the plan.");
  await form.getByLabel("Name of item 2").fill("Hang tags");
  await form.getByLabel("Units of Hang tags").fill("0");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("Hang tags: units must be a whole number, 1 or more.");
  expect(writes(calls)).toEqual([]);
  await form.getByLabel("Units of Hang tags").fill("200");
  await form.getByLabel("Expected arrival").fill("");
  await form.getByLabel("Details").fill("Call first");
  await form.getByRole("button", { name: "Save purchase" }).click();
  const saved = page.getByTestId("purchase-saved");
  await expect(saved).toContainText("Total: EGP 12,480");
  await expect(saved).toContainText("no arrival date is entered");
  await expect(saved).toBeFocused();
  const { clientRequestId, ...body } = writes(calls)[0]!.body as Record<string, unknown>;
  expect(clientRequestId).toMatch(UUID);
  expect([{ ...writes(calls)[0], body }]).toEqual([{ method: "POST", path: "/inventory/purchases", body: { supplierName: "Nile Linen Co", status: "PLANNED", orderDate: TODAY, expectedArrivalDate: null, notes: "Call first", lines: [{ variantId: "v1", title: "Linen shirt (Small)", units: 100, unitCost: 120 }, { variantId: null, title: "Hang tags", units: 200, unitCost: null }] } }]);
  await expect.poll(() => [reads(calls, "/inventory/buying-plan"), reads(calls, "/inventory/purchases")]).toEqual([2, 2]);
  await saved.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("without terms the form says no payments are added, own payments can be typed, and a failed save keeps everything", async ({ page }) => {
  let fail = true;
  const calls = await open(page, { [`POST ${scope}/inventory/purchases`]: () => (fail ? { status: 500, json: { message: "Could not save the purchase right now.", code: "INTERNAL" } } : { status: 201, json: purchase("new", { total: null, lines: [line({ title: "Canvas tote", unitCost: null })], payments: [] }) }) });
  await group(page, "Delta Bags").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByTestId("payments-note")).toContainText("No payment terms are set for Delta Bags, so no payments will be added.");
  await expect(form.getByLabel("Order date")).toHaveValue("2027-01-05");
  await form.getByLabel("Status").selectOption("ORDERED");
  await expect(form.getByLabel("Order date")).toHaveValue(TODAY);
  await form.getByLabel("Order date").fill("2026-12-24");
  await form.getByRole("button", { name: "Enter my own payments" }).click();
  await form.getByLabel("Amount of payment 1").fill("250.5");
  await form.getByLabel("Due date of payment 1").fill("2027-01-15");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("This is already ordered, so the order date must be today or earlier.");
  expect(writes(calls)).toEqual([]);
  await form.getByLabel("Order date").fill(TODAY);
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("Could not save the purchase right now.");
  await expect(form.getByLabel("Amount of payment 1")).toHaveValue("250.5");
  fail = false;
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toContainText("Unknown. No cost is entered for Canvas tote.");
  await expect(page.getByTestId("purchase-saved")).toContainText("This purchase has no payments.");
  const [first, second] = writes(calls).map((w) => w.body as Record<string, unknown>);
  expect(second!.clientRequestId).toBe(first!.clientRequestId);
  expect(second).toEqual({ clientRequestId: expect.stringMatching(UUID), supplierName: "Delta Bags", status: "ORDERED", orderDate: TODAY, expectedArrivalDate: "2026-12-30", notes: null, lines: [{ variantId: "v5", title: "Canvas tote", units: 10, unitCost: null }], payments: [{ label: "OTHER", dueDate: "2027-01-15", amount: 250.5 }] });
});

test("closing with typed changes asks first", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "New purchase" }).click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Type another item" }).click();
  await form.getByLabel("Name of item 1").fill("Boxes");
  page.once("dialog", (d) => void d.dismiss());
  await page.keyboard.press("Escape");
  await expect(form.getByLabel("Name of item 1")).toHaveValue("Boxes");
  page.once("dialog", (d) => void d.accept());
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New purchase" })).toBeFocused();
});

test("purchases show unknown totals, overdue and undated payments in words, and closed ones cannot be edited", async ({ page }) => {
  await open(page);
  const ordered = page.getByTestId("purchase-ordered");
  await expect(ordered.getByTestId("purchase-total")).toHaveText("UnknownNo cost is entered for Hang tags.");
  await expect(page.getByTestId("payment-late")).toContainText("Overdue, not paid");
  await expect(page.getByTestId("payment-undated")).toContainText("Due: — No due date yet, because no arrival date is entered.");
  await expect(page.getByTestId("payment-undated")).not.toContainText("Overdue");
  await expect(page.getByTestId("payment-paid")).toContainText("Paid on Dec 11, 2026");
  await expect(ordered).toContainText("This does not change your stock in Shopify.");
  for (const id of ["received", "cancelled"]) {
    const closed = page.getByTestId(`purchase-${id}`);
    await expect(closed.getByRole("button", { name: /^(Edit|Cancel purchase|Mark as (ordered|received)):/ })).toHaveCount(0);
    await expect(closed.getByRole("button", { name: /Mark as paid/ })).toHaveCount(1);
  }
  await expect(page.getByTestId("payment-c-old")).not.toContainText("Overdue");
});

test("payments and status send exact bodies, cancelling asks first, and every write reloads the plan and the list", async ({ page }) => {
  const ok = (id: string) => ({ json: PURCHASES.find((p) => p.id === id) });
  const base = `POST ${scope}/inventory/purchases`;
  const calls = await open(page, { [`${base}/ordered/payments/late/paid`]: ok("ordered"), [`${base}/ordered/payments/paid/paid`]: ok("ordered"), [`${base}/planned/status`]: ok("planned"), [`${base}/ordered/status`]: ok("ordered"), [`${base}/received/payments/received-d/paid`]: ok("received") });
  const step = async (press: () => Promise<void>, n: number) => { await press(); await expect.poll(() => [writes(calls).length, reads(calls, "/inventory/buying-plan"), reads(calls, "/inventory/purchases")]).toEqual([n, n + 1, n + 1]); };
  const planned = page.getByTestId("purchase-planned"), ordered = page.getByTestId("purchase-ordered");
  await expect(planned).toBeVisible();
  const paidOn = page.getByTestId("payment-late").getByLabel(/^Paid on/);
  await expect(paidOn).toHaveValue(TODAY);
  await paidOn.fill("2026-12-24");
  await page.getByTestId("payment-late").getByRole("button", { name: /Mark as paid/ }).click();
  await expect(ordered.getByRole("alert")).toHaveText("The date must be today or earlier.");
  expect(writes(calls)).toEqual([]);
  await paidOn.fill("2026-12-21");
  await step(() => page.getByTestId("payment-late").getByRole("button", { name: /Mark as paid/ }).click(), 1);
  await step(() => page.getByTestId("payment-paid").getByRole("button", { name: /Undo/ }).click(), 2);
  await step(() => planned.getByRole("button", { name: "Mark as ordered: Nile Linen Co, order date Dec 28, 2026" }).click(), 3);
  await ordered.getByLabel(/^Received on/).fill("2026-12-22");
  await step(() => ordered.getByRole("button", { name: "Mark as received" }).click(), 4);
  await step(() => page.getByTestId("purchase-received").getByRole("button", { name: /Mark as paid/ }).click(), 5);
  page.once("dialog", (d) => void d.dismiss());
  await planned.getByRole("button", { name: "Cancel purchase" }).click();
  expect(writes(calls)).toHaveLength(5);
  page.once("dialog", (d) => void d.accept());
  await step(() => planned.getByRole("button", { name: "Cancel purchase" }).click(), 6);
  expect(writes(calls).map((w) => [w.path.replace("/inventory/purchases/", ""), w.body])).toEqual([
    ["ordered/payments/late/paid", { paidDate: "2026-12-21" }], ["ordered/payments/paid/paid", { paidDate: null }], ["planned/status", { status: "ORDERED", date: TODAY }], ["ordered/status", { status: "RECEIVED", date: "2026-12-22" }], ["received/payments/received-d/paid", { paidDate: TODAY }], ["planned/status", { status: "CANCELLED" }],
  ]);
});

test("an edit leaves payments out; changing them sends the ids, and a refusal keeps what was typed", async ({ page }) => {
  const refusal = "The deposit is marked as paid. Mark it as unpaid before you change it.";
  let first = true;
  const calls = await open(page, { [`PUT ${scope}/inventory/purchases/ordered`]: () => { const r = first ? { json: purchase("ordered") } : { status: 409, json: { code: "PAID_PAYMENT", message: refusal } }; first = false; return r; } });
  const edit = page.getByTestId("purchase-ordered").getByRole("button", { name: /Edit/ });
  await edit.click();
  const form = page.getByRole("dialog", { name: "Edit purchase" });
  await expect(form.getByTestId("payments-note")).toContainText("The payments are not changed by hand.");
  await expect(form.getByTestId("payments-follow")).toContainText("follow the order date, the arrival date and the total. A payment you type or change stays as you set it.");
  await form.getByLabel("Units of Linen shirt (Small)").fill("60");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  const lines = [{ variantId: "v1", title: "Linen shirt (Small)", units: 60, unitCost: 120 }, { variantId: null, title: "Hang tags", units: 50, unitCost: null }];
  const body = { supplierName: "Nile Linen Co", orderDate: "2026-12-10", expectedArrivalDate: null, notes: null, lines };
  expect(writes(calls)).toEqual([{ method: "PUT", path: "/inventory/purchases/ordered", body }]);
  await edit.click();
  await form.getByRole("button", { name: "Change the payments" }).click();
  await expect(form.getByLabel("Amount of payment 1")).toBeDisabled();
  // The note of a paid payment does not squeeze its fields.
  const wide = async (n: number) => Math.round((await form.getByLabel(`Amount of payment ${n}`).boundingBox())!.width / 20);
  expect(await wide(1)).toBe(await wide(2));
  await form.getByLabel("Amount of payment 2").fill("800");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toHaveText(refusal);
  await expect(form.getByLabel("Amount of payment 2")).toHaveValue("800");
  expect((writes(calls)[1]!.body as { payments: unknown }).payments).toEqual([{ id: "paid", label: "DEPOSIT", dueDate: "2026-12-10", amount: 1500 }, { id: "late", label: "OTHER", dueDate: "2026-12-20", amount: 800 }, { id: "undated", label: "BALANCE", dueDate: null, amount: 3500 }]);
});

test("the list filters by status and pages", async ({ page }) => {
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: (r: Request) => { const q = new URL(r.url()).searchParams; return { json: q.get("status") ? purchases([]) : purchases(PURCHASES, 14, Number(q.get("page"))) }; } });
  const card = page.getByTestId("purchases");
  await card.getByRole("button", { name: "Next" }).click();
  await expect(card).toContainText("Page 2 of 2");
  await card.getByRole("button", { name: "Received", exact: true }).click();
  await expect(card).toContainText("No received purchases");
  expect(calls.filter((c) => c.path === "/inventory/purchases").map((c) => c.query.toString())).toEqual(["page=1&limit=10", "page=2&limit=10", "status=RECEIVED&page=1&limit=10"]);
});

test("terms and a missing supplier are saved with exact bodies", async ({ page }) => {
  const calls = await open(page, { [`PUT ${scope}/inventory/suppliers/terms`]: { json: TERMS }, [`PUT ${scope}/inventory/planning/overrides`]: { json: { override: null, changed: true, cleared: false } } });
  await group(page, "Delta Bags").getByRole("button", { name: "Set payment terms for Delta Bags" }).click();
  const form = page.getByRole("dialog", { name: "Payment terms" });
  await form.getByLabel("When the rest is due").selectOption("DAYS_AFTER_ARRIVAL");
  await form.getByRole("button", { name: "Save terms" }).click();
  await expect(form.getByRole("alert")).toContainText("from 0 to 100");
  await form.getByLabel("Deposit percent").fill("50");
  await form.getByLabel("Days after arrival").fill("15");
  await form.getByRole("button", { name: "Save terms" }).click();
  await expect(page.getByTestId("terms-saved")).toBeFocused();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(form).toHaveCount(0);
  await page.getByTestId("supplier-terms").getByRole("button", { name: "Edit payment terms for Nile Linen Co" }).click();
  await expect(form.getByLabel("Deposit percent")).toHaveValue("30");
  await form.getByRole("button", { name: "Close", exact: true }).click();
  const set = page.getByTestId("set-supplier");
  await expect(set).toContainText("This applies to every variant of the product.");
  await expect(set.getByLabel("Product to set a supplier for")).toHaveValue("");
  await set.getByLabel("Supplier of this product").fill("Delta Bags");
  await set.getByRole("button", { name: "Set supplier" }).click();
  await expect(set.getByRole("alert")).toHaveText("Choose a product.");
  await set.getByLabel("Product to set a supplier for").selectOption({ label: "Sun hat" });
  await set.getByRole("button", { name: "Set supplier" }).click();
  await expect.poll(() => writes(calls)).toEqual([
    { method: "PUT", path: "/inventory/suppliers/terms", body: { supplierName: "Delta Bags", depositPercent: 50, balanceDue: "DAYS_AFTER_ARRIVAL", balanceDays: 15 } },
    { method: "PUT", path: "/inventory/planning/overrides", body: { productId: "p-sun-hat", supplierName: "Delta Bags" } },
  ]);
  await expect(page.getByTestId("supplier-saved")).toHaveText("Saved. Sun hat is bought from Delta Bags.");
  await expect(page.getByTestId("supplier-saved")).toBeFocused();
});

test("nothing behind an open form can be reached, so what is typed for one purchase never goes to another", async ({ page }) => {
  const calls = await open(page, { [`PUT ${scope}/inventory/purchases/planned`]: { json: purchase("planned") } });
  await page.getByTestId("purchase-planned").getByRole("button", { name: /^Edit/ }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Units of Linen shirt (Small)").fill("77");
  for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement!.closest(".mx-drawer-root")))).toBe(true); }
  // Even a press that gets past that is asked about first, and "no" keeps the form and its own record.
  let asked = 0;
  page.once("dialog", (d) => { asked++; void d.dismiss(); });
  await page.getByTestId("purchase-ordered").locator("button", { hasText: /^Edit$/ }).evaluate((b: HTMLButtonElement) => b.click());
  expect(asked).toBe(1);
  await expect(form.getByLabel("Units of Linen shirt (Small)")).toHaveValue("77");
  // "Yes" opens the other one with its own content.
  page.once("dialog", (d) => void d.accept());
  await page.getByTestId("purchase-ordered").locator("button", { hasText: /^Edit$/ }).evaluate((b: HTMLButtonElement) => b.click());
  await expect(form.getByLabel("Units of Linen shirt (Small)")).toHaveValue("50");
  await expect(form.getByLabel("Units of Hang tags")).toHaveValue("50");
  await form.getByRole("button", { name: "Close", exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(page.locator("[inert]:not(.mx-collapsible-body)")).toHaveCount(0);
  expect(writes(calls)).toEqual([]);
});

test("a payment that saves late leaves the form opened since alone", async ({ page }) => {
  const calls = await open(page);
  const late = await hold(page, "POST", "/inventory/purchases/ordered/payments/late/paid", () => PURCHASES[1]);
  await page.getByTestId("payment-late").getByRole("button", { name: /Mark as paid/ }).click();
  await late.sent;
  await expect(page.getByTestId("purchase-ordered").getByRole("button", { name: /^Edit/ })).toBeDisabled();
  await page.getByRole("button", { name: "New purchase" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Details").fill("Keep me");
  late.free();
  await expect.poll(() => reads(calls, "/inventory/purchases")).toBe(2);
  await expect(form.getByLabel("Details")).toHaveValue("Keep me");
  await expect(form.getByLabel("Details")).toBeFocused();
  // It still counts as not saved.
  let asked = 0;
  page.once("dialog", (d) => { asked++; void d.dismiss(); });
  await page.keyboard.press("Escape");
  expect(asked).toBe(1);
  await expect(form).toBeVisible();
});

test("while a save runs the form is locked and cannot be closed, and the list shows the answer before it is read again", async ({ page }) => {
  let listReads = 0; let freeList!: () => void; const listGate = new Promise<void>((r) => { freeList = r; });
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: async () => { if (++listReads > 1) await listGate; return { json: purchases() }; } });
  const put = await hold(page, "PUT", "/inventory/purchases/planned", () => purchase("planned", { total: 9000, lines: [line({ units: 75 })] }));
  const row = page.getByTestId("purchase-planned");
  await row.getByRole("button", { name: /^Edit/ }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Units of Linen shirt (Small)").fill("75");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await put.sent;
  await expect(form.getByLabel("Units of Linen shirt (Small)")).toBeDisabled();
  await expect(form.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await form.getByRole("button", { name: "Close", exact: true }).click();
  await expect(form).toBeVisible();
  put.free();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(row).toContainText("EGP 9,000");
  await expect(row).toContainText("75 × Linen shirt (Small)");
  await expect(row.getByRole("button", { name: /^Edit/ })).toBeDisabled();
  freeList();
  await expect(row.getByRole("button", { name: /^Edit/ })).toBeEnabled();
  expect(writes(calls)).toHaveLength(1);
});

test("a save with no clear answer says so, reads the list again and keeps the purchase with the same request id", async ({ page }) => {
  const calls = await open(page, { [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new") } });
  let cut = true;
  await page.route((u) => u.pathname.endsWith(`${scope}/inventory/purchases`), (route) => (cut && route.request().method() === "POST" ? route.abort() : route.fallback()));
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Details").fill("Call first");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("may or may not have been saved. Check the list of purchases before you save again.");
  await expect.poll(() => reads(calls, "/inventory/purchases")).toBe(2);
  await form.getByRole("button", { name: "Close", exact: true }).click();
  await expect(form).toHaveCount(0);
  await page.getByTestId("kept-purchase").getByRole("button", { name: "Open it again" }).click();
  await expect(form.getByLabel("Details")).toHaveValue("Call first");
  cut = false;
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  // The answer is another purchase than the one sent now: what the first try saved. It must not be called a save of the later changes.
  await expect(page.getByTestId("purchase-saved")).toContainText("What you changed after it is not in this purchase.");
  await expect(page.getByTestId("kept-purchase")).toHaveCount(0);
  const [first, second] = writes(calls).map((w) => w.body);
  expect(second).toEqual(first);
  await page.getByRole("button", { name: "Done" }).click();
  // A new form is a new request.
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  expect((writes(calls)[2]!.body as { clientRequestId: string }).clientRequestId).not.toBe((first as { clientRequestId: string }).clientRequestId);
});

test("no purchase is made from a plan that is being updated", async ({ page }) => {
  let free!: () => void; const gate = new Promise<void>((r) => { free = r; });
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: async (r: Request) => { if (r.url().includes("coverDays=60")) await gate; return { json: plan() }; } });
  const button = group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ });
  await expect(button).toBeEnabled();
  await page.getByLabel("New stock should last").selectOption("60");
  await expect(button).toBeDisabled();
  free();
  await expect(button).toBeEnabled();
});

test("today is the store's day now, not the day the plan was made", async ({ page }) => {
  // 03:00 UTC on the 25th is still the 24th in New York; the plan was made on the 23rd.
  const calls = await open(page, { [`POST ${scope}/inventory/purchases/planned/status`]: { json: purchase("planned", { status: "ORDERED" }) } }, { at: "2026-12-25T03:00:00Z" });
  await expect(page.getByTestId("payment-late")).toContainText("4 days ago");
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  await expect(page.getByRole("dialog").getByLabel("Order date")).toHaveValue("2026-12-24");
  await page.keyboard.press("Escape");
  await page.getByTestId("purchase-planned").getByRole("button", { name: /^Mark as ordered/ }).click();
  await expect.poll(() => writes(calls).map((w) => w.body)).toEqual([{ status: "ORDERED", date: "2026-12-24" }]);
});

test("a new purchase takes a product of the plan, planned or not, and is in the list before it is read again", async ({ page }) => {
  let listReads = 0;
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: async () => { if (++listReads > 1) await new Promise(() => {}); return { json: purchases() }; }, [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new") } });
  await page.getByRole("button", { name: "New purchase" }).click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("Add at least one item.");
  for (const label of ["Gift card", "Linen shirt (Small) · LS-S"]) { await form.getByLabel("Product to add").selectOption({ label }); await form.getByRole("button", { name: "Add product" }).click(); }
  await expect(form.getByLabel("Product to add").locator("option", { hasText: "Gift card" })).toHaveCount(0);
  await form.getByLabel("Units of Gift card").fill("5");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  await expect(page.getByTestId("purchase-new")).toBeAttached();
  expect((writes(calls)[0]!.body as { lines: unknown }).lines).toEqual([{ variantId: "v9", title: "Gift card", units: 5, unitCost: null }, { variantId: "v1", title: "Linen shirt (Small)", units: 94, unitCost: 120 }]);
});

test("the last unpaid payment can be removed, and payments opened but not changed are left out", async ({ page }) => {
  const calls = await open(page, { [`PUT ${scope}/inventory/purchases/planned`]: { json: purchase("planned") } });
  const form = page.getByRole("dialog");
  const start = async () => { await page.getByTestId("purchase-planned").getByRole("button", { name: /^Edit/ }).click(); await form.getByRole("button", { name: "Change the payments" }).click(); };
  const save = async () => { await form.getByRole("button", { name: "Save purchase" }).click(); await page.getByRole("button", { name: "Done" }).click(); };
  await start(); await save();
  await start();
  await form.getByRole("button", { name: "Remove payment 1" }).click();
  await expect(form.getByTestId("payments-none")).toBeVisible();
  await form.getByRole("checkbox", { name: "There is nothing to pay for this purchase" }).check();
  await save();
  const [same, none] = writes(calls).map((w) => w.body as Record<string, unknown>);
  expect("payments" in same!).toBe(false);
  expect(none!.payments).toEqual([]);
});

test("a due total that is not known gives the server's reason", async ({ page }) => {
  const reason = "The balance to Nile Linen Co has no date.";
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: { json: plan({ totals: { suggestedCost: 13680, knownCost: 13680, unitsWithoutCost: 0, openPurchases: 1, dueNext30Days: null, dueNext30DaysReason: reason } }) } });
  await expect(page.getByTestId("buying-totals")).toContainText(`Unknown${reason}`);
});

test("a 404 after a good answer is an error, not a feature that disappears", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: (r: Request) => (r.url().includes("coverDays=60") ? missing : { json: plan() }) });
  await expect(group(page, "Nile Linen Co")).toBeVisible();
  await page.getByLabel("New stock should last").selectOption("60");
  await expect(page.getByTestId("buying-plan").getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByTestId("purchase-planned")).toBeVisible();
});

test("suppliers that failed to load are not taken for no terms", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/suppliers`]: { status: 400, json: { message: "Not now.", code: "X" } } });
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog"), note = form.getByTestId("payments-note");
  await expect(note).toContainText("You pay a 30% deposit");
  await form.getByLabel("Supplier", { exact: true }).fill("Someone else");
  await expect(note).toHaveText("If this supplier has payment terms, the payments are added from them when you save.");
});

test("nothing yet says what to do first", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: { json: plan({ suppliers: [], notPlanned: [], totals: { suggestedCost: 0, knownCost: 0, unitsWithoutCost: 0, openPurchases: 0, dueNext30Days: 0 } }) }, [`GET ${scope}/inventory/purchases`]: { json: purchases([]) }, [`GET ${scope}/inventory/suppliers`]: { json: { suppliers: [] } } });
  const box = page.getByTestId("buying-plan");
  await expect(box).toContainText("Sync your products from Shopify first.");
  await expect(box).toContainText("Create one from a supplier in the list above.");
  await expect(box).toContainText("No suppliers yet");
  await expect(page.getByTestId("not-planned")).toHaveCount(0);
});

test("a failed read can be tried again and leaves the other cards alone", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: () => (fail ? { status: 400, json: { message: "The plan is being rebuilt.", code: "X" } } : { json: plan() }) });
  const box = page.getByTestId("buying-plan");
  await expect(box).toContainText("Could not load the buying plan");
  await expect(page.getByTestId("purchase-planned")).toBeVisible();
  fail = false;
  await box.getByRole("button", { name: "Try again" }).click();
  await expect(group(page, "Nile Linen Co")).toBeVisible();
});

test("a server without the feature says it is not there yet", async ({ page }) => {
  const calls = await open(page, { [`GET ${scope}/inventory/buying-plan`]: missing, [`GET ${scope}/inventory/purchases`]: missing, [`GET ${scope}/inventory/suppliers`]: missing });
  await expect.poll(() => reads(calls, "/inventory/buying-plan")).toBeGreaterThan(0);
  await expect(page.getByText("What to order is not available yet")).toBeVisible();
  await expect(page.getByTestId("buying-plan")).toHaveCount(0);
  await expect(page.getByText(/Could not load the (buying plan|purchases|suppliers)/)).toHaveCount(0);
});

test("a Viewer sends no request and sees no money", async ({ page }) => {
  const calls = await open(page, {}, { role: "VIEWER" });
  await expect(page.getByTestId("finance-expenses")).toContainText("Not available for your role");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("buying-plan")).toHaveCount(0);
  await expect(page.getByText("13,680")).toHaveCount(0);
  expect(mine(calls)).toEqual([]);
});

test("an Analyst reads everything, has no edit buttons and is told who can edit", async ({ page }) => {
  await open(page, {}, { role: "ANALYST" });
  const box = page.getByTestId("buying-plan");
  await expect(box.getByTestId("buying-readonly")).toHaveText("Only owners and admins can change purchases and payment terms.");
  await expect(page.getByTestId("purchase-planned")).toContainText("EGP 6,000");
  await expect(page.getByTestId("supplier-terms")).toBeVisible();
  await expect(box.getByRole("button", { name: /purchase$|^Create|Edit|Mark as|Undo|terms|Set supplier/ })).toHaveCount(0);
});

test("demo data comes from the server's demo and cannot be changed", async ({ page }) => {
  const demo = (json: Record<string, unknown>) => ({ json: { ...json, dataMode: { mode: "DEMO", simulated: true, readOnly: true } } });
  const calls = await open(page, { [`GET ${scope}/inventory/buying-plan`]: demo(plan()), [`GET ${scope}/inventory/suppliers`]: demo(SUPPLIERS), [`GET ${scope}/inventory/purchases`]: demo(purchases()) }, { live: false });
  await expect(page.getByTestId("buying-demo")).toContainText("This is demo data, so nothing can be changed.");
  await expect(page.getByTestId("purchase-planned")).toBeVisible();
  await expect(page.getByTestId("supplier-terms")).toBeVisible();
  const buttons = page.getByTestId("buying-plan").getByRole("button", { name: /Create purchase|New purchase|Edit|Mark as|Undo|Cancel purchase|terms|Set supplier/ });
  expect(await buttons.count()).toBeGreaterThan(10);
  for (const b of await buttons.all()) await expect(b).toBeDisabled();
  expect(mine(calls).every((c) => c.headers["x-metrico-data-mode"] === "demo")).toBe(true);
});

test("on a phone nothing scrolls sideways and every control is easy to press", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  const box = page.getByTestId("buying-plan");
  await expect(page.getByTestId("purchase-planned")).toBeVisible();
  await noSidewaysScroll(page);
  const row = page.getByTestId("plan-item-v1");
  await expect(row.getByText("Units to order")).toBeVisible();
  expect((await row.boundingBox())!.width).toBeLessThanOrEqual(375);
  // Two facts to a line, not one tall column.
  const cell = async (n: number) => (await row.getByRole("cell").nth(n).boundingBox())!;
  expect((await cell(1)).y).toBe((await cell(2)).y);
  expect(await box.locator(".mx-table-wrap").evaluateAll((els) => els.every((e) => e.scrollWidth <= e.clientWidth))).toBe(true);
  await expect(page.getByTestId("purchase-planned").getByLabel(/^Ordered on/)).toBeVisible();
  const small = () => box.locator("button:visible, select:visible, input:visible").evaluateAll((els) => els.filter((e) => !e.classList.contains("mx-drawer-backdrop") && e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 120)));
  expect(await small()).toEqual([]);
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await small()).toEqual([]);
  expect(await page.locator(".mx-drawer-body").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test("units that are only on a planned purchase are not offered again, and a shortened plan says so", async ({ page }) => {
  const reason = "10 units are planned but not ordered. Place the planned order.";
  await open(page, { [`GET ${scope}/inventory/buying-plan`]: { json: plan({ truncated: { shown: 2000, total: 5400 }, suppliers: [{ supplierName: "Nile Linen Co", terms: TERMS, orderBy: "2026-12-20", suggestedCost: 0, knownCost: 0, unitsWithoutCost: 0, items: [item({ suggestedUnits: 0, onOrder: 10, lineCost: 0, reason })] }] }) } });
  const nile = group(page, "Nile Linen Co");
  await expect(nile).toContainText("Order now");
  await expect(nile).toContainText(reason);
  await expect(nile.getByTestId("plan-all-planned")).toBeVisible();
  await expect(nile.getByRole("button", { name: /Create purchase/ })).toHaveCount(0);
  await expect(page.getByTestId("plan-truncated")).toHaveText("This plan covers your 2,000 best sellers of 5,400 products and variants.");
});

test("editing a purchase without payments leaves them out, unless the person says there is nothing to pay", async ({ page }) => {
  const bare = purchase("bare", { payments: [] });
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: { json: purchases([bare]) }, [`PUT ${scope}/inventory/purchases/bare`]: { json: bare } });
  const form = page.getByRole("dialog"), edit = page.getByTestId("purchase-bare").getByRole("button", { name: /^Edit/ });
  await edit.click();
  await form.getByLabel("Details").fill("Call first");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await page.getByRole("button", { name: "Done" }).click();
  expect(writes(calls)[0]!.body).not.toHaveProperty("payments");
  await edit.click();
  await form.getByRole("button", { name: "Change the payments" }).click();
  // Empty alone is not an answer: nothing is sent until the person says it.
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form).toContainText("Add a payment, or tick that there is nothing to pay.");
  expect(writes(calls)).toHaveLength(1);
  await form.getByRole("checkbox", { name: "There is nothing to pay for this purchase" }).check();
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  expect((writes(calls)[1]!.body as { payments: unknown }).payments).toEqual([]);
});

test("a received purchase: only its payments can be entered or changed, and nothing to pay is said, never assumed", async ({ page }) => {
  const bare = purchase("bare", { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01", payments: [] });
  const kept = { id: "k", label: "DEPOSIT", dueDate: "2026-12-01", amount: 1800, paidDate: "2026-12-02", fromTerms: true }, rest = { id: "o", label: "BALANCE", dueDate: "2026-12-15", amount: 4200, paidDate: null, fromTerms: true };
  const part = purchase("part", { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01", payments: [kept, rest] });
  const added = { id: "n", label: "OTHER", dueDate: "2027-01-05", amount: 1250.5, paidDate: null, fromTerms: false };
  const reason = "One received purchase has no payment plan.";
  const short = purchase("short", { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01", paymentsDifference: 200, payments: [{ ...rest, id: "s", amount: 5800, fromTerms: false }] });
  let refuse = true;
  const calls = await open(page, {
    [`PUT ${scope}/inventory/purchases/short/payments`]: { json: { ...short, paymentsDifference: 299.5, payments: [{ ...rest, id: "s", amount: 5700.5, fromTerms: false }] } },
    [`GET ${scope}/inventory/buying-plan`]: { json: plan({ totals: { ...(plan() as { totals: object }).totals, dueNext30Days: null, dueNext30DaysReason: reason } }) },
    [`GET ${scope}/inventory/purchases`]: { json: purchases([bare, part, short]) },
    [`PUT ${scope}/inventory/purchases/bare/payments`]: { json: { ...bare, paymentsDifference: 6000 } },
    [`PUT ${scope}/inventory/purchases/part/payments`]: () => (refuse ? { status: 409, json: { code: "PURCHASE_PAYMENT_PAID", message: "A paid payment cannot be changed or removed. Mark it unpaid first" } } : { json: { ...part, payments: [kept, { ...rest, amount: 2949.5 }, added] } }),
  });
  await expect(page.getByTestId("buying-totals")).toContainText(reason);
  await expect(page.getByTestId("buying-totals")).toContainText("Unknown");
  const form = page.getByRole("dialog"), save = form.getByRole("button", { name: "Save payments" });
  await expect(page.getByTestId("purchase-bare")).toContainText("Enter what you still owe, or that there is nothing to pay.");
  await page.getByTestId("purchase-bare").getByRole("button", { name: /^Enter payments/ }).click();
  await expect(form.getByLabel("Details")).toHaveCount(0);
  await expect(form.getByTestId("payments-add-up")).toHaveCount(0);
  await expect(form.getByLabel(/^Units of/)).toHaveCount(0);
  await save.click();
  await expect(form).toContainText("Add a payment, or tick that there is nothing to pay.");
  expect(writes(calls)).toEqual([]);
  const tick = form.getByRole("checkbox", { name: "There is nothing to pay for this purchase" });
  await tick.check();
  // Adding a payment takes the tick back.
  await form.getByRole("button", { name: "Add a payment" }).click();
  await form.getByRole("button", { name: "Remove payment 1" }).click();
  await expect(tick).not.toBeChecked();
  await tick.check();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await save.click();
  await expect(page.getByTestId("purchase-saved")).toContainText("There is nothing to pay for this purchase.");
  await expect(page.getByTestId("saved-gap")).toHaveCount(0);
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByTestId("purchase-part").getByRole("button", { name: /^Change payments/ }).click();
  await expect(form.getByLabel("Amount of payment 1")).toBeDisabled();
  await expect(form.getByTestId("payments-add-up")).toHaveText("When you save, the unpaid balance changes so that all payments add up to the total. If you lower or remove the balance itself, the difference is left out.");
  await expect(form.getByTestId("payments-gap")).toHaveCount(0);
  await form.getByRole("button", { name: "Add a payment" }).click();
  await form.getByLabel("Amount of payment 3").fill("1250.50");
  await form.getByLabel("Due date of payment 3").fill("2027-01-05");
  await save.click();
  await expect(form).toContainText("A paid payment cannot be changed or removed.");
  await expect(form.getByLabel("Amount of payment 3")).toHaveValue("1250.50");
  refuse = false;
  await save.click();
  await expect(page.getByTestId("purchase-saved")).toContainText("Other payment: EGP 1,250.50");
  await expect(page.getByTestId("saved-gap")).toHaveCount(0);
  await page.getByRole("button", { name: "Done" }).click();
  // The balance was lowered by hand before: the part nobody pays is named, before and after saving.
  await page.getByTestId("purchase-short").getByRole("button", { name: /^Change payments/ }).click();
  await expect(form.getByTestId("payments-gap")).toHaveText("EGP 200 of the total has no payment.");
  await expect(form.getByTestId("payments-add-up")).toHaveCount(0);
  await form.getByLabel("Amount of payment 1").fill("5700.5");
  await save.click();
  await expect(page.getByTestId("saved-gap")).toHaveText("EGP 299.50 of the total has no payment.");
  const full = { payments: [{ id: "k", label: "DEPOSIT", dueDate: "2026-12-01", amount: 1800 }, { id: "o", label: "BALANCE", dueDate: "2026-12-15", amount: 4200 }, { label: "OTHER", dueDate: "2027-01-05", amount: 1250.5 }] };
  expect(writes(calls).map((w) => [w.path, w.body])).toEqual([["/inventory/purchases/bare/payments", { payments: [] }], ["/inventory/purchases/part/payments", full], ["/inventory/purchases/part/payments", full], ["/inventory/purchases/short/payments", { payments: [{ id: "s", label: "BALANCE", dueDate: "2026-12-15", amount: 5700.5 }] }]]);
});

test("editing only the dates or the lines leaves the payments out, with or without payments", async ({ page }) => {
  const bare = purchase("bare", { payments: [] }), planned = purchase("planned");
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: { json: purchases([bare, planned]) }, [`PUT ${scope}/inventory/purchases/bare`]: { json: bare }, [`PUT ${scope}/inventory/purchases/planned`]: { json: planned } });
  const form = page.getByRole("dialog");
  for (const id of ["bare", "planned"]) for (const change of [
    () => form.getByLabel("Expected arrival").fill("2027-02-20"),
    () => form.getByLabel(/^Units of /).first().fill("77"),
  ]) {
    await page.getByTestId(`purchase-${id}`).getByRole("button", { name: /^Edit/ }).click();
    await change();
    await form.getByRole("button", { name: "Save purchase" }).click();
    await page.getByRole("button", { name: "Done" }).click();
  }
  const sent = writes(calls).map((w) => w.body as Record<string, unknown>);
  expect(sent).toHaveLength(4);
  for (const body of sent) expect(body).not.toHaveProperty("payments");
});

test("an order placed now leaves out items to order later, names them, and says which day the units are for", async ({ page }) => {
  const later = item({ variantId: "v7", productTitle: "Wool scarf", variantTitle: null, status: "OK", orderBy: "2027-01-12", arrivesBy: "2027-01-26", suggestedUnits: 11, unitCost: 80, lineCost: 880, reason: "Order it by Jan 12." });
  const calls = await open(page, { [`GET ${scope}/inventory/buying-plan`]: { json: plan({ suppliers: [{ supplierName: "Nile Linen Co", terms: TERMS, orderBy: "2026-12-20", suggestedCost: 12160, knownCost: 12160, unitsWithoutCost: 0, items: [item(), later] }] }) }, [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new") } });
  const row = page.getByTestId("plan-item-v7");
  await expect(row).toContainText("Order later");
  await expect(row).toContainText("if ordered Jan 12");
  await expect(page.getByTestId("plan-item-v1")).not.toContainText("if ordered");
  await expect(page.getByTestId("plan-supplier-cost")).toContainText("Cost, with the items to order later: EGP 12,160");
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByTestId("purchase-line")).toHaveCount(1);
  await expect(form.getByTestId("left-out")).toHaveText("Not added, because you can order them later: Wool scarf (by Jan 12, 2027). Choose them below to add them now.");
  await form.getByLabel("Product to add").selectOption("v7");
  await form.getByRole("button", { name: "Add product" }).click();
  await expect(form.getByTestId("left-out")).toHaveCount(0);
  await expect(form.getByTestId("line-later")).toHaveText("The plan suggests these units for an order on Jan 12, 2027.");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  expect((writes(calls)[0]!.body as { lines: unknown[] }).lines).toEqual([{ variantId: "v1", title: "Linen shirt (Small)", units: 94, unitCost: 120 }, { variantId: "v7", title: "Wool scarf", units: 11, unitCost: 80 }]);
});

test("a purchase takes the VAT on its invoice, only while the store has the VAT page", async ({ page }) => {
  const calls = await open(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "vat-report": true } } }, [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new") } });
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog", { name: "New purchase" });
  await form.getByLabel("VAT on the invoice").fill("abc");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter the VAT written on the invoice, or leave it empty.");
  await form.getByLabel("VAT on the invoice").fill("1680");
  await form.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  expect(writes(calls)[0]!.body).toMatchObject({ vatAmount: 1680 });
});

const here = (id: string, over: Record<string, unknown> = {}) => purchase(id, { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01", freightAmount: null, customsAmount: null, goodsTotal: 6000, setsProductCost: true, lines: [line({ landedUnitCost: 120 })], ...over });

test("freight and customs: only what was typed is sent, and empty is never 0", async ({ page }) => {
  const calls = await open(page, { [`GET ${scope}/inventory/purchases`]: { json: purchases([purchase("planned", { freightAmount: 300, customsAmount: null })]) }, [`POST ${scope}/inventory/purchases`]: { status: 201, json: purchase("new") }, [`PUT ${scope}/inventory/purchases/planned`]: { json: purchase("planned") } });
  await group(page, "Nile Linen Co").getByRole("button", { name: /Create purchase/ }).click();
  const form = page.getByRole("dialog"), save = form.getByRole("button", { name: "Save purchase" });
  await form.getByLabel("Freight", { exact: true }).fill("a lot");
  await save.click();
  await expect(form.getByRole("alert")).toContainText("Freight must be a number. Leave it empty if you do not know it yet.");
  await form.getByLabel("Freight", { exact: true }).fill("1,500");
  await save.click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByTestId("purchase-planned").getByRole("button", { name: /^Edit/ }).click();
  await expect(form.getByLabel("Freight", { exact: true })).toHaveValue("300");
  await form.getByLabel("Freight", { exact: true }).fill("");
  await save.click();
  await expect(page.getByTestId("purchase-saved")).toBeVisible();
  const [created, edited] = writes(calls).map((w) => w.body as Record<string, unknown>);
  expect(created).toMatchObject({ freightAmount: 1500 });
  expect(created).not.toHaveProperty("customsAmount");
  expect(edited).toMatchObject({ freightAmount: null });
  expect(edited).not.toHaveProperty("customsAmount");
});

test("an order that arrived says what a unit costs and whether profit uses it, and its costs can still be entered", async ({ page }) => {
  const unpriced = here("unpriced", { supplierName: "Giza Trading", setsProductCost: false, freightAmount: 500, goodsTotal: null, total: null, payments: [], lines: [line({ unitCost: null, lineCost: null, landedUnitCost: null }), line({ variantId: null, title: "Hang tags", units: 1, unitCost: 5, lineCost: 5, landedUnitCost: null })] });
  const priced = { ...unpriced, setsProductCost: true, customsAmount: 0, goodsTotal: 6005, total: 6505, lines: [line({ landedUnitCost: 129.99 }), line({ variantId: null, title: "Hang tags", units: 1, unitCost: 5, lineCost: 5, landedUnitCost: 5.42 })] };
  let refuse = true;
  const calls = await open(page, {
    [`GET ${scope}/inventory/purchases`]: { json: purchases([here("used"), unpriced, purchase("older", { status: "RECEIVED", receivedDate: "2026-12-15", orderDate: "2026-12-01" }), purchase("cancelled", { status: "CANCELLED", setsProductCost: false })]) },
    [`PUT ${scope}/inventory/purchases/unpriced/costs`]: () => (refuse ? { status: 400, json: { code: "PURCHASE_VAT_TOO_HIGH", message: "The VAT cannot be more than the total of the purchase" } } : { json: priced }),
  });
  await page.setViewportSize({ width: 375, height: 900 });
  const used = page.getByTestId("purchase-used"), row = page.getByTestId("purchase-unpriced");
  await expect(used.getByTestId("profit-use")).toHaveText("Used in your profit since Dec 15, 2026, averaged with the stock you had left.");
  await expect(used.getByTestId("purchase-units")).toContainText("Cost per unit EGP 120");
  await expect(row.getByTestId("profit-use")).toHaveText("Add the price so your profit can use it.");
  await expect(row.getByTestId("purchase-units").locator("li").first()).toContainText("Cost per unit with freight and customs Unknown");
  // A server that does not send this yet, and a cancelled order, offer nothing.
  for (const id of ["older", "cancelled"]) await expect(page.getByTestId(`purchase-${id}`).getByRole("button", { name: /^Edit costs/ })).toHaveCount(0);
  await expect(page.getByTestId("purchase-older").getByTestId("profit-use")).toHaveCount(0);
  await row.getByRole("button", { name: /^Edit costs/ }).click();
  const form = page.getByRole("dialog", { name: "Costs of this order" }), save = form.getByRole("button", { name: "Save costs" });
  await save.click();
  await expect(form.getByRole("alert")).toContainText("Nothing has changed yet.");
  await form.getByLabel("Price of one Linen shirt (Small)").fill("120");
  await form.getByLabel("Customs", { exact: true }).fill("0");
  await noSidewaysScroll(page);
  for (const b of await form.locator("button:visible, input:visible").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await save.click();
  await expect(form.getByRole("alert")).toContainText("The VAT cannot be more than the total of the purchase");
  await expect(form.getByLabel("Price of one Linen shirt (Small)")).toHaveValue("120");
  refuse = false;
  await save.click();
  await expect(page.getByTestId("purchase-saved")).toContainText("Costs saved.");
  await expect(page.getByTestId("purchase-saved")).toContainText("No payments are listed.");
  await expect(page.getByTestId("saved-profit-use")).toContainText("Used in your profit since Dec 15, 2026");
  const body = { customsAmount: 0, prices: [{ line: 0, unitCost: 120 }] };
  expect(writes(calls)).toEqual([1, 2].map(() => ({ method: "PUT", path: "/inventory/purchases/unpriced/costs", body })));
});
