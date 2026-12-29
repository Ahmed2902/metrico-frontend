import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { costMonth, costRow, costTotals, expenses, expensesServer, payments } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Costs and expenses: everything that costs money in one month, in one list. Every figure is the server's: the page never adds rows, and never adds its two figures to each other. */
const at = "/v1/stores/store_test_1", MONTH = `GET ${at}/business-performance/costs-and-expenses`, PAGE = "/app/finance?tab=expenses";
const jeans = costRow({
  key: "stock:p1", id: "p1", source: "STOCK_ORDER", kind: "STOCK", name: "60 × Striped jeans", details: "20 of each size, light blue", paidTo: "Cairo Denim", date: "2027-01-05", repeat: "ONCE", amount: 7980, knownAmount: 7980, inProfit: { amount: 0, knownAmount: 0 },
  payments: [{ expenseId: null, periodStart: null, paymentId: "pay1", part: "OTHER", date: "2027-01-05", amount: 7980, status: "LATE", paidAssumed: false, paidDate: null }], vat: { amount: 980, percent: 14, onTop: false },
  stock: { status: "RECEIVED", units: 60, lines: [], expectedArrivalDate: null, receivedDate: "2027-01-05", currency: "EGP" },
});
const extra = [jeans, costRow({ key: "auto:ADS:META", kind: "ADS", name: "Meta ads", amount: null, knownAmount: 5000, state: "PARTIAL", inProfit: { amount: null, knownAmount: 5000 }, vat: { amount: null, percent: null, onTop: true } }), costRow({ key: "auto:SHIPPING", kind: "SHIPPING", name: "Shipping and courier fees", amount: null, knownAmount: 0, state: "UNKNOWN", inProfit: { amount: null, knownAmount: 0 } })];
const purchase = { id: "p1", supplierName: "Cairo Denim", status: "RECEIVED", orderDate: "2027-01-05", expectedArrivalDate: null, receivedDate: "2027-01-05", notes: "20 of each size, light blue", currency: "EGP", lines: [{ variantId: null, title: "Striped jeans", units: 60, unitCost: 133, lineCost: 7980 }], total: 7980, vatAmount: null, paymentsDifference: 0, payments: [{ id: "pay1", label: "OTHER", dueDate: "2027-01-05", amount: 7980, paidDate: null as string | null, fromTerms: false }], createdAt: "2027-01-05T00:00:00Z", updatedAt: "2027-01-05T00:00:00Z" };
async function open(page: Page, routes: Record<string, unknown> = {}, { role = "OWNER", live = true, path = PAGE } = {}) {
  await page.clock.setFixedTime(new Date("2027-01-10T15:00:00Z"));
  const server = expensesServer(live ? {} : { label: { dataMode: demoMode } }), asked: URLSearchParams[] = [];
  await setupApproved(page, {
    ...server.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } },
    [MONTH]: (r: Request) => { const q = new URL(r.url()).searchParams; asked.push(q); return { json: { ...costMonth(q.get("month") ?? "2027-01", expenses(), payments(), extra), ...(live ? {} : { dataMode: demoMode }) } }; }, ...routes,
  } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(path);
  return { asked, sent: server.sent };
}
const cost = (page: Page, key: string) => page.locator(`[data-cost="${key}"]`);
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("the two figures are the server's and stay apart: what the month costs in profit, and its bills with what is late", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("costs-in-profit")).toContainText("EGP 18,400");
  await expect(page.getByTestId("costs-in-profit")).toContainText("Up to Jan 10, the same as the costs in Profit and loss.");
  await expect(page.getByTestId("costs-bills")).toContainText("EGP 14,200");
  await expect(page.getByTestId("costs-bills")).toContainText("EGP 5,200 paid, EGP 9,000 still to pay.");
  await expect(page.getByTestId("costs-bills")).toContainText("EGP 9,000 of it is late.");
  await expect(page.locator(".mx-daterange-pill")).toHaveCount(0);
  await noSideScroll(page);
});

test("a row says what it is, how often, its details, its state and its VAT; what is not known is never 0", async ({ page }) => {
  await open(page);
  await expect(cost(page, "stock:p1")).toContainText("60 × Striped jeans");
  await expect(cost(page, "stock:p1")).toContainText("20 of each size, light blue");
  await expect(cost(page, "stock:p1")).toContainText("Paid to Cairo Denim");
  await expect(cost(page, "stock:p1").getByTestId("cost-repeat")).toHaveText("One time");
  await expect(cost(page, "stock:p1").getByTestId("cost-vat")).toHaveText("incl. EGP 980 VAT");
  await expect(cost(page, "expense:e-rent")).toContainText("Late");
  await expect(cost(page, "expense:e-rent").getByTestId("cost-repeat")).toHaveText("Every month");
  await expect(cost(page, "expense:e-rent").getByTestId("cost-vat")).toHaveCount(0);
  await expect(cost(page, "expense:e-mail").locator(".mx-exp-amount strong")).toHaveText("Unknown");
  await expect(cost(page, "auto:ADS:META").locator(".mx-exp-amount strong")).toHaveText("At least EGP 5,000");
  await expect(cost(page, "auto:ADS:META").getByTestId("cost-vat")).toHaveText("VAT not fully known");
  await expect(cost(page, "auto:SHIPPING").locator(".mx-exp-amount strong")).toHaveText("Unknown");
});

test("filters, one time or repeating, and the month are asked from the server; the month stays in the address", async ({ page }) => {
  const { asked } = await open(page);
  await page.getByRole("button", { name: /^Stock orders/ }).click();
  await expect.poll(() => asked.at(-1)!.get("kind")).toBe("STOCK");
  await page.getByRole("button", { name: /^Rent and bills/ }).click();
  await expect.poll(() => asked.at(-1)!.get("kind")).toBe("RENT,UTILITIES");
  await page.getByRole("button", { name: "Repeating", exact: true }).click();
  await expect.poll(() => asked.at(-1)!.get("repeats")).toBe("repeating");
  await page.getByRole("button", { name: "Show December 2026" }).click();
  await expect(page).toHaveURL(/month=2026-12/);
  await expect.poll(() => asked.at(-1)!.get("month")).toBe("2026-12");
  await expect(page.getByTestId("costs-in-profit")).toContainText("The same as the costs in Profit and loss.");
  await page.goto("/app/finance?tab=expenses&month=2027-02");
  await expect(page.getByTestId("costs-in-profit")).toContainText("This month has not started.");
});

test("a stock order opens with why it is not a cost yet; it is marked paid there, and its details can change after it arrived", async ({ page }) => {
  const sent: unknown[] = [];
  let p = purchase;
  await open(page, {
    [`GET ${at}/inventory/purchases/p1`]: () => ({ json: p }),
    [`POST ${at}/inventory/purchases/p1/payments/pay1/paid`]: (r: Request) => { sent.push(r.postDataJSON()); p = { ...p, payments: [{ ...p.payments[0]!, paidDate: "2027-01-10" }] }; return { json: p }; },
    [`PUT ${at}/inventory/purchases/p1/notes`]: (r: Request) => { sent.push(r.postDataJSON()); p = { ...p, notes: (r.postDataJSON() as { notes: string }).notes }; return { json: p }; },
  });
  await cost(page, "stock:p1").getByRole("button").click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByTestId("cost-profit-note")).toHaveText("Stock is not a cost when you buy it. Each piece becomes a cost on the day it sells.");
  await expect(panel.getByTestId("cost-in-profit")).toHaveText("EGP 0");
  await panel.getByRole("button", { name: /^Mark as paid/ }).click();
  await expect(panel.getByText("Paid on Jan 10, 2027")).toBeVisible();
  await panel.getByRole("button", { name: "Change the details" }).click();
  await panel.getByRole("textbox", { name: "Details" }).fill("10 are for the shop");
  await panel.getByRole("button", { name: "Save details" }).click();
  await expect.poll(() => sent).toEqual([{ paidDate: "2027-01-10" }, { notes: "10 are for the shop" }]);
});

test("a bill opens with its payments, and marking one paid reads the month again", async ({ page }) => {
  const { asked, sent } = await open(page);
  await cost(page, "expense:e-rent").getByRole("button").click();
  const panel = page.getByRole("dialog"), late = panel.locator('[data-payment="e-rent/2026-12-01"]');
  await late.getByRole("button", { name: /^Mark as paid/ }).click();
  const before = asked.length;
  await late.getByRole("button", { name: "Save as paid" }).click();
  await expect(late).toContainText("paid on");
  expect(sent[0]).toMatchObject({ method: "POST", path: "/expenses/e-rent/payments/2026-12-01/paid" });
  await expect.poll(() => asked.length).toBeGreaterThan(before);
});

test("Add asks what it is first: 60 jeans that are here and paid are one form and one request", async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  await open(page, { [`POST ${at}/inventory/purchases`]: (r: Request) => { sent.push(r.postDataJSON()); return { status: 201, json: { ...purchase, payments: [{ ...purchase.payments[0]!, paidDate: "2027-01-10" }] } }; } });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("list", { name: "What do you want to add?" }).getByRole("button").locator("strong")).toHaveText(["Stock order", "Salary", "Repeating cost", "One-time cost"]);
  await panel.getByRole("button", { name: /^Stock order/ }).click();
  await panel.getByRole("combobox", { name: "Status" }).selectOption({ label: "Already here" });
  await expect(panel.getByLabel("Arrived on")).toHaveValue("2027-01-10");
  await expect(panel.getByLabel("Expected arrival")).toHaveCount(0);
  await panel.getByRole("combobox", { name: "Supplier" }).fill("Cairo Denim");
  await panel.getByLabel("Name of item 1").fill("Striped jeans");
  await panel.getByLabel("Units of Striped jeans").fill("60");
  await panel.getByLabel("Unit cost of Striped jeans").fill("133");
  await panel.getByRole("button", { name: "Enter my own payments" }).click();
  await panel.getByLabel("Amount of payment 1").fill("7980");
  await panel.getByLabel("Day payment 1 was paid").fill("2027-01-11");
  await panel.getByRole("textbox", { name: "Details" }).fill("20 of each size");
  await panel.getByRole("button", { name: "Save purchase" }).click();
  await expect(panel.getByRole("alert")).toContainText("Payment 1: the day it was paid must be today or earlier.");
  expect(sent).toEqual([]);
  await panel.getByLabel("Day payment 1 was paid").fill("2027-01-10");
  await panel.getByRole("button", { name: "Save purchase" }).click();
  await expect(panel.getByTestId("purchase-saved")).toContainText("Paid on Jan 10, 2027");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ status: "RECEIVED", receivedDate: "2027-01-10", supplierName: "Cairo Denim", notes: "20 of each size", lines: [{ variantId: null, title: "Striped jeans", units: 60, unitCost: 133 }], payments: [{ amount: 7980, paidDate: "2027-01-10" }] });
  await panel.getByRole("button", { name: "Done" }).click();
  await expect(page.getByTestId("costs-said")).toHaveText("Stock order saved.");
});

test("a one-time cost and a repeating one start as chosen; a store that does not record expenses is asked to turn it on there", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: /^One-time cost/ }).click();
  await expect(panel.getByLabel("How often")).toHaveValue("ONCE");
  await expect(panel.getByLabel("Details (optional)")).toBeVisible();
  await panel.getByRole("button", { name: "Choose something else" }).click();
  await panel.getByRole("button", { name: /^Repeating cost/ }).click();
  await expect(panel.getByLabel("How often")).toHaveValue("MONTHLY");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, { [`GET ${at}/costs/expenses`]: { status: 404, json: { error: { code: "EXPENSES_NOT_ENABLED", message: "x" } } } });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await panel.getByRole("button", { name: /^One-time cost/ }).click();
  await expect(panel.getByTestId("expenses-turn-on")).toBeVisible();
});

test("an analyst reads and cannot add; a viewer sees no money and asks for none; sample data cannot be changed", async ({ page }) => {
  await open(page, {}, { role: "ANALYST" });
  await expect(cost(page, "expense:e-rent")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await expect(page.getByText("Only owners and admins can change this.")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const { asked } = await open(page, {}, { role: "VIEWER" });
  await expect(page.getByTestId("finance-expenses")).toContainText("Not available for your role");
  expect(asked).toEqual([]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.evaluate(() => sessionStorage.clear());
  await open(page, {}, { live: false });
  await expect(page.getByText("Demo data cannot be changed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
});

test("no bill, no cost and a failed read each say what they are", async ({ page }) => {
  let answer: unknown = { status: 500, json: { message: "The server is busy." } };
  await open(page, { [MONTH]: () => answer });
  await expect(page.getByText("Could not load your costs and expenses")).toBeVisible();
  answer = { json: { ...costMonth("2027-01", [], []), totals: costTotals({ rows: 0, inProfit: { amount: 0, knownAmount: 0 }, bills: { total: 0, paid: 0, stillToPay: 0, late: 0, notConverted: 0 } }) } };
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("costs-bills")).toContainText("No payment this month.");
  await expect(page.getByTestId("cost-list")).toContainText("Nothing in January yet. Add a stock order, a salary or a bill.");
});

for (const [old, url, place] of [
  ["entries", /tab=expenses$/, "costs-expenses"], ["costs", /tab=expenses&view=settings$/, "cost-settings"], ["returns", /view=settings&part=returns$/, "cost-settings"], ["vat", /view=settings&part=vat$/, "cost-settings"], ["economics", /\/app\/finance$/, "money-screen"], ["money", /\/app\/finance/, "money-screen"],
] as const) test(`an old link to the ${old} page opens the place it moved to`, async ({ page }) => {
  await open(page, {}, { path: `/app/finance?tab=${old}` });
  await expect(page).toHaveURL(url);
  await expect(page.getByTestId(place)).toBeVisible();
});

test("the search still finds what has no page of its own any more", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog");
  await search.locator("input").fill("what to order");
  await search.getByText("What to order", { exact: true }).click();
  await expect(page).toHaveURL(/tab=expenses&view=order/);
  await expect(page.getByRole("heading", { level: 1, name: "What to order" })).toBeVisible();
});

test("on a phone the amount stands beside the name, nothing scrolls sideways and the controls are big enough", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  const row = cost(page, "stock:p1"), name = (await row.getByRole("button").boundingBox())!, amount = (await row.locator(".mx-exp-amount").boundingBox())!;
  expect(amount.x).toBeGreaterThanOrEqual(name.x + name.width - 1);
  expect(Math.abs(amount.y - name.y)).toBeLessThan(30);
  await noSideScroll(page);
  for (const el of [page.getByRole("button", { name: "Add", exact: true }), row.getByRole("button"), page.getByRole("link", { name: "Cost settings" }), page.getByRole("button", { name: "One time", exact: true })]) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
});

const loss = costRow({ key: "loss:l1", id: "l1", source: "STOCK_LOSS", kind: "STOCK_LOSS", name: "2 × Denim jacket, damaged", details: "Water in the storage room", date: "2027-01-08", repeat: "ONCE", amount: 744.8, knownAmount: 744.8, inProfit: { amount: 744.8, knownAmount: 744.8 }, vatSaid: false });
const VARIANTS = [{ variantId: "v1", productId: "p1", productTitle: "Denim jacket", variantTitle: "Default Title", sku: "DJ", price: 900, unitCost: 372.4, hasCost: true, source: "MANUAL", setAsPercentOfPrice: null }, { variantId: "v2", productId: "p2", productTitle: "Canvas tote", variantTitle: "Large", sku: null, price: 200, unitCost: null, hasCost: false, source: null, setAsPercentOfPrice: null }];
const withLosses = (items: Record<string, unknown>[], warnings: unknown[] = []) => ({ json: { ...costMonth("2027-01", expenses(), payments(), items), warnings } });

test("lost or damaged stock: the form asks for a cost only when the server needs one, and one entry is one request id", async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  await open(page, {
    [MONTH]: () => withLosses([loss]),
    [`GET ${at}/costs/variants`]: (r: Request) => { const q = new URL(r.url()).searchParams.get("search") ?? "", variants = VARIANTS.filter((v) => v.productTitle.toLowerCase().includes(q.toLowerCase())); return { json: { coverage: { known: 1, total: 2, missing: 1 }, page: 1, limit: 50, total: variants.length, truncated: false, variants } }; },
    [`POST ${at}/costs/stock-losses`]: (r: Request) => { const b = r.postDataJSON() as Record<string, unknown>; sent.push(b); return b.unitCost === undefined ? { status: 409, json: { error: { code: "STOCK_LOSS_NEEDS_COST", message: "What this product cost is not known. Enter the cost of one piece" } } } : { status: 201, json: { id: "l2", ...b, title: "Canvas tote (Large)", amount: 240 } }; },
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const panel = page.getByRole("dialog"), save = panel.getByRole("button", { name: "Record it" });
  await panel.getByRole("button", { name: /^Lost or damaged stock/ }).click();
  await expect(panel).toContainText("Not for items customers sent back. Those are counted in Returns.");
  await save.click();
  await expect(panel.getByRole("alert")).toContainText("Choose a product.");
  await panel.getByLabel("Find a product").fill("tote");
  const product = panel.getByRole("combobox", { name: /^Product/ });
  await expect(product.locator("option")).toHaveText(["Choose a product", "Canvas tote (Large)"]);
  await product.selectOption("v2");
  // A search for something else keeps what was chosen.
  await panel.getByLabel("Find a product").fill("denim");
  await expect(product.locator("option")).toHaveText(["Choose a product", "Canvas tote (Large)", "Denim jacket · DJ"]);
  await expect(product).toHaveValue("v2");
  await panel.getByLabel("What happened").selectOption({ label: "Lost" });
  await panel.getByLabel("Pieces").fill("3");
  await panel.getByLabel("Day").fill("2027-01-09");
  await noSideScroll(page);
  await save.click();
  await expect(panel.getByRole("alert")).toContainText("What this product cost is not known. Enter the cost of one piece");
  await expect(panel).toContainText("The cost of this product is not known. Enter what one piece cost you.");
  await save.click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]!.clientRequestId).toBe(sent[0]!.clientRequestId);
  await panel.getByLabel(/^Cost of one piece/).fill("80");
  await save.click();
  await expect(page.getByTestId("costs-said")).toHaveText("3 × Canvas tote (Large): EGP 240 counts as a cost on Jan 9.");
  expect(sent[0]).toEqual({ date: "2027-01-09", variantId: "v2", units: 3, reason: "LOST", notes: null, clientRequestId: sent[0]!.clientRequestId });
  expect(sent[2]).toMatchObject({ unitCost: 80 });
  expect(sent[2]!.clientRequestId).not.toBe(sent[0]!.clientRequestId);
});

test("a loss is a cost and no payment: it can be removed after a question, never marked paid", async ({ page }) => {
  let gone = false;
  await open(page, { [MONTH]: () => withLosses(gone ? [] : [loss]), [`DELETE ${at}/costs/stock-losses/l1`]: () => { gone = true; return { json: { id: "l1" } }; } });
  await expect(cost(page, "loss:l1")).toContainText("Lost or damaged stock");
  await expect(page.getByRole("group", { name: "Show one kind of cost" }).getByRole("button", { name: /^Lost or damaged stock/ })).toBeVisible();
  await cost(page, "loss:l1").getByRole("button").click();
  const panel = page.getByRole("dialog");
  await expect(panel.getByTestId("cost-details")).toHaveText("Water in the storage room");
  await expect(panel.getByTestId("cost-profit-note")).toContainText("It is no payment.");
  await expect(panel.getByRole("button", { name: /paid/i })).toHaveCount(0);
  await panel.getByRole("button", { name: "Remove", exact: true }).click();
  expect(gone).toBe(false);
  await panel.getByRole("button", { name: "Remove it" }).click();
  await expect(page.getByTestId("costs-said")).toHaveText('"2 × Denim jacket, damaged" removed.');
  await expect(cost(page, "loss:l1")).toHaveCount(0);
});

test("a packaging warning opens the cost it names, also one on another page; an older server has no warning and no lost stock", async ({ page }) => {
  const far = costRow({ key: "old:box", id: "box", source: "OLD_COST", name: "Boxes and tape", date: "2027-01-02" });
  const month = (r: Request) => { const n = Number(new URL(r.url()).searchParams.get("page") ?? 1), one = withLosses([], [{ key: "PACKAGING_COUNTED_TWICE", items: ["Printed box"], rows: [{ key: "old:box", name: "Boxes and tape" }] }, { key: "SOMETHING_NEW", items: [], rows: [{ key: "x", name: "Secret code" }] }]).json; return { json: { ...one, items: n === 2 ? [far] : one.items, pagination: { page: n, limit: 50, total: 51, pages: 2 } } }; };
  await open(page, { [MONTH]: month });
  const box = page.getByTestId("cost-warnings");
  await expect(box).toContainText("Packaging is a cost of each order (Printed box) and an expense too (Boxes and tape). Your profit is probably too low. Keep one of them.");
  await expect(box).not.toContainText("Secret code");
  await box.getByRole("button", { name: "Open Boxes and tape" }).click();
  await expect(page.getByRole("dialog", { name: "Boxes and tape" })).toContainText("This cost was entered before payments had dates");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page);
  await expect(cost(page, "stock:p1")).toBeVisible();
  await expect(page.getByTestId("cost-warnings")).toHaveCount(0);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^One-time cost/ })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Lost or damaged/ })).toHaveCount(0);
});
