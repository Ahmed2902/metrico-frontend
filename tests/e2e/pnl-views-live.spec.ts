import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { pnlServer } from "./helpers/pnl-fixture";

/* Finance > Profit and loss: the months side by side, and every order of a month. Both show what the server sends. */
const URL_ = "/app/finance?tab=profit-and-loss", at = "/v1/stores/store_test_1", base = `${at}/business-performance/profit-and-loss`;
const MONTHS = ["2026-02", "2026-03", "2026-04"];
const cell = (amount: number | null, share: number | null = null) => ({ amount, state: amount === null ? "PARTIAL" : "KNOWN", shareOfNetSales: share, missing: [] });
const line = (key: string, label: string, section: string, kind: string, sign: number, values: [number | null, number | null][], total: [number | null, number | null]) =>
  ({ key, label, section, kind, sign, id: null, category: null, cells: values.map(([a, s]) => cell(a, s)), total: cell(...total) });
const months = {
  currency: "EGP", timezone: "Africa/Cairo", firstMonth: "2026-01", currentMonth: "2026-04", revenue: { basis: "ORDER_PLACED", assumed: true },
  months: MONTHS.map((month) => ({ month, range: { from: `${month}-01`, to: `${month}-28` }, complete: month !== "2026-04", orders: { counted: 10, cancelled: 0, otherCurrency: 0 } })),
  lines: [
    line("netSales", "Net sales", "SALES", "TOTAL", 0, [[78_500, 100], [86_000, 100], [40_000, 100]], [204_500, 100]),
    line("productCosts", "Product costs", "PRODUCT", "LINE", -1, [[31_000, 39.49], [null, null], [15_000, 37.5]], [null, null]),
    line("netProfit", "Net profit", "EXPENSES", "TOTAL", 0, [[9600, 12.23], [null, null], [-500, -1.25]], [null, null]),
  ],
};
const amounts = (profit: number | null, over: Record<string, number | null> = {}) => ({ grossSales: 1000, discounts: 0, refunds: 0, netSales: 1000, productCosts: profit === null ? null : 1000 - profit, shippingCharged: 50, shippingCost: 50, paymentFees: 0, otherOrderCosts: 0, profit, ...over });
const orders = (show: string, page: number) => ({
  month: "2026-03", currency: "EGP", timezone: "Africa/Cairo", firstMonth: "2026-01", currentMonth: "2026-04", range: { from: "2026-03-01", to: "2026-03-31" }, complete: true, truncated: false,
  counts: { total: 63, counted: 60, cancelled: 3, otherCurrency: 0, missing: 1, loss: 1, refunded: 0 },
  totals: amounts(null, { grossSales: 60_000, netSales: 60_000, shippingCharged: 3000, shippingCost: 3000 }),
  pagination: { page, limit: 50, total: show === "all" ? 60 : show === "refunded" ? 0 : 1, pages: show === "all" ? 2 : 1 },
  orders: show === "refunded" ? [] : [
    ...(show === "loss" ? [] : [{ orderId: "o1", name: page === 2 ? "#1051" : "#1001", date: "2026-03-09T10:00:00Z", amounts: amounts(null), missing: ["PRODUCT_COST"], returnNotChecked: true }]),
    ...(show === "missing" ? [] : [{ orderId: "o2", name: "#1002", date: "2026-03-08T10:00:00Z", amounts: amounts(-200), missing: [], returnNotChecked: false }]),
  ],
});
function server(label: Record<string, unknown> = {}) {
  const asked: string[] = [], statement = pnlServer({ label });
  Object.assign(statement.routes, {
    [`GET ${base}/months`]: (r: Request) => { asked.push(`months${new URL(r.url()).search}`); return { json: { ...months, ...label } }; },
    [`GET ${base}/orders`]: (r: Request) => { const q = new URL(r.url()).searchParams; asked.push(`orders?${q}`); return { json: { ...orders(q.get("show")!, Number(q.get("page"))), ...label } }; },
    [`GET ${at}/exports/profit-and-loss-orders`]: (r: Request) => { asked.push(`export${new URL(r.url()).search}`); return { headers: { "content-disposition": 'attachment; filename="o.csv"', "access-control-expose-headers": "content-disposition" }, json: "a,b" }; },
  });
  return { ...statement, asked };
}
async function open(page: Page, s: ReturnType<typeof server> | ReturnType<typeof pnlServer> = server(), { path = `${URL_}&month=2026-03`, live = true, role = "OWNER" } = {}) {
  await setupApproved(page, { ...expensesServer().routes, ...s.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } } } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(path);
}
const view = (page: Page, name: string) => page.getByRole("group", { name: "View" }).getByRole("button", { name, exact: true });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("over time: months as columns, a total, the share of net sales, and an Unknown cell opens its month", async ({ page }) => {
  const s = server();
  await open(page, s);
  await view(page, "Over time").click();
  await expect(page).toHaveURL(/view=months/);
  const table = page.getByTestId("pnl-months-table");
  await expect(table.getByRole("columnheader")).toHaveText(["Line", "Feb 2026", "Mar 2026", "Apr 2026so far", "Total"]);
  await expect(table.locator('[data-line="netSales"] td')).toHaveText(["78,500", "86,000", "40,000", "204,500"]);
  // A month that is not known is Unknown, and so is the total: never the sum of the others.
  await expect(table.locator('[data-line="productCosts"] td')).toHaveText(["31,000", "Unknown", "15,000", "Unknown"]);
  await expect(table.locator('[data-line="netProfit"] td')).toHaveText(["9,600", "Unknown", "-500", "Unknown"]);
  await page.getByRole("button", { name: "% of net sales" }).click();
  await expect(table.locator('[data-line="netProfit"] td')).toHaveText(["12.2%", "Unknown", "-1.3%", "Unknown"]);
  await page.getByRole("button", { name: "This year" }).click();
  await expect.poll(() => s.asked.at(-1)).toBe("months?from=2026-01");
  await page.getByRole("button", { name: "12 months" }).click();
  await expect.poll(() => s.asked.at(-1)).toBe("months?from=2025-05");
  await table.getByRole("button", { name: "Product costs is Unknown. Open March 2026" }).click();
  await expect(page.getByTestId("pnl-table")).toBeVisible();
  await expect(page).not.toHaveURL(/view=/);
});

test("orders: the month's totals, a filter with counts, the order's own profit and what it lacks", async ({ page }) => {
  const s = server();
  await open(page, s);
  await page.getByRole("button", { name: "See the orders of March 2026" }).click();
  await expect(page).toHaveURL(/view=orders/);
  const totals = page.getByTestId("pnl-order-totals");
  await expect(totals.locator('[data-total="netSales"]')).toContainText("60,000");
  await expect(totals.locator('[data-total="profit"]')).toHaveText("Profit of these ordersUnknown");
  await expect(page.getByTestId("pnl-orders")).toContainText("before return losses, ads and expenses");
  await expect(page.getByTestId("pnl-orders")).toContainText("60 orders counted. Left out: 3 cancelled.");
  const first = page.locator('[data-order="o1"]');
  await expect(first).toContainText("Missing: product costs");
  await expect(first.locator('[data-col="profit"]')).toHaveText("Unknown");
  await expect(first.getByRole("link", { name: "#1001" })).toHaveAttribute("href", "/app/orders?orderId=o1");
  await expect(first.getByRole("link", { name: "A return has no answer yet" })).toHaveAttribute("href", "/app/finance?tab=expenses&view=settings&part=returns&month=2026-03");
  await expect(page.locator('[data-order="o2"] [data-col="profit"]')).toHaveText("-200");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("link", { name: "#1051" })).toBeVisible();
  await page.getByRole("button", { name: "At a loss (1)" }).click();
  await expect.poll(() => s.asked.at(-1)).toContain("show=loss&sort=date&direction=desc&page=1");
  await expect(page.locator("[data-order]")).toHaveCount(1);
  await page.getByLabel("Order by").selectOption("worst");
  await expect.poll(() => s.asked.at(-1)).toContain("sort=profit&direction=asc");
  await page.getByRole("button", { name: "Export Excel" }).click();
  await expect.poll(() => s.asked.at(-1)).toBe("export?month=2026-03&show=loss&sort=profit&direction=asc&format=xlsx");
  await page.getByRole("button", { name: "Refunded (0)" }).click();
  await expect(page.getByTestId("pnl-orders")).toContainText("No order of this month is in this list.");
});

test("an address opens its view; a server without the two views keeps the statement alone", async ({ page }) => {
  await open(page, server(), { path: `${URL_}&month=2026-03&view=orders` });
  await expect(page.getByTestId("pnl-orders-table")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, pnlServer(), { path: `${URL_}&month=2026-03&view=months` });
  await expect(page.getByTestId("pnl-table")).toBeVisible();
  await expect(page.getByRole("group", { name: "View" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /See the orders of/ })).toHaveCount(0);
});

test("sample data shows both views, with no export and no link into an order", async ({ page }) => {
  const s = server({ dataMode: demoMode });
  await open(page, s, { live: false });
  await view(page, "Orders").click();
  await expect(page.locator('[data-order="o1"]')).toContainText("#1001");
  await expect(page.locator('[data-order="o1"]').getByRole("link", { name: "#1001" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Export/ })).toHaveCount(0);
  await view(page, "Over time").click();
  await expect(page.getByTestId("pnl-months-table")).toBeVisible();
});

test("on a laptop the profit of each order is on screen without scrolling the table", async ({ page }) => {
  await open(page);
  await view(page, "Orders").click();
  const wrap = page.locator(".mx-pl-orders-wrap");
  await expect(wrap).toBeVisible();
  for (const width of [1280, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    // Large figures, so the table is wider than its card.
    await wrap.evaluate((el) => { for (const td of el.querySelectorAll("tbody td:not([data-col='profit'])")) td.textContent = "12,345,678.90"; el.scrollLeft = 0; });
    expect(await wrap.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    for (const cell of [wrap.locator('thead [data-col="profit"]'), wrap.locator('[data-order="o2"] [data-col="profit"]')]) {
      await cell.scrollIntoViewIfNeeded();
      const [c, w] = [(await cell.boundingBox())!, (await wrap.boundingBox())!];
      expect(c.x).toBeGreaterThanOrEqual(w.x);
      expect(c.x + c.width).toBeLessThanOrEqual(w.x + w.width + 1);
    }
    expect(await wrap.evaluate((el) => el.scrollLeft)).toBe(0);
  }
});

test("on a phone neither view pushes the page sideways, and names stay while months scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  await view(page, "Over time").click();
  await expect(page.getByTestId("pnl-months-table")).toBeVisible();
  expect(await fits(page)).toBeLessThanOrEqual(0);
  const names = page.getByTestId("pnl-months-table").locator('[data-line="netSales"] th');
  // Down to the row only, however far down the page the fonts and notices put it; the table's own sideways position is left as the app set it.
  await names.evaluate((el) => el.scrollIntoView({ block: "center", inline: "nearest" }));
  await expect(names).toBeInViewport();
  // A month is read beside the names, not only the total.
  const month = page.getByTestId("pnl-months-table").locator('[data-line="netSales"] td').nth(2);
  await expect(month).toBeInViewport();
  await view(page, "Orders").click();
  await expect(page.getByTestId("pnl-orders-table")).toBeVisible();
  expect(await fits(page)).toBeLessThanOrEqual(0);
  expect(await page.locator(".mx-pl-orders-wrap").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  for (const b of await page.getByRole("group", { name: "View" }).getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("over time draws net sales and net profit: an unknown month is a gap, a loss goes under zero", async ({ page }) => {
  await open(page, server(), { path: `${URL_}&view=months` });
  const chart = page.getByTestId("pnl-chart");
  await expect(chart.locator("tbody tr").nth(1)).toContainText("Unknown");
  await expect(chart.locator("tbody tr").nth(2)).toContainText("500");
  await expect(chart).toContainText("A month that is not fully known is left out of its line.");
  // The point of the loss stands under the zero line.
  const zero = Number(await chart.locator("svg[data-mode=pair] line:not([stroke-dasharray])").first().getAttribute("y1"));
  const loss = Number(await chart.locator("[data-layer=b] circle").last().getAttribute("cy"));
  expect(loss).toBeGreaterThan(zero);
});

/* With a courier a sale counts when it is delivered (backend docs/COURIER_PROFIT.md). */
const deliveredRevenue = { basis: "DELIVERED", assumed: true, note: "Sales are counted on the day the courier delivers the order.", pending: { orders: 3, netRevenue: 900, unknownOrders: 1 } };

test("with a courier the statement says how sales count and what is on its way", async ({ page }) => {
  const s = pnlServer({ label: { revenue: deliveredRevenue } });
  await open(page, s);
  await expect(page.getByTestId("pnl-pending")).toContainText("Pending: 3 orders on their way, at least EGP 900. They count when they are delivered.");
  await expect(page.getByTestId("pnl-revenue-note")).toHaveText(deliveredRevenue.note);
  await expect(page.getByTestId("pnl-notes")).toContainText("A refund lowers the day its sale was counted.");
  await expect(page.getByTestId("pnl-notes")).not.toContainText("on the day the order was placed");
});

test("the months say the same, with what is on its way per month; a month without it has no line", async ({ page }) => {
  const s = server();
  s.routes[`GET ${base}/months`] = { json: { ...months, revenue: { basis: "DELIVERED", assumed: false }, months: months.months.map((m, i) => ({ ...m, pending: i === 2 ? { orders: 1, netRevenue: 450, unknownOrders: 0 } : null })) } };
  await open(page, s, { path: `${URL_}&view=months` });
  await expect(page.getByTestId("pnl-months")).toContainText("Sales count on the day the courier delivers the order.");
  await expect(page.getByTestId("pnl-months")).not.toContainText("Sales are assumed");
  await expect(page.getByTestId("pnl-months-pending").getByRole("listitem")).toHaveText(["Apr 2026, pending: 1 order on its way, EGP 450. It counts when it is delivered."]);
});

test("each order says whether it was delivered, and one that was not counts only its costs", async ({ page }) => {
  const s = server(), list = orders("all", 1), row = list.orders[1]!;
  s.routes[`GET ${base}/orders`] = { json: { ...list, revenue: { ...deliveredRevenue, pending: null }, counts: { ...list.counts, notDelivered: 2 }, orders: [
    { ...row, orderId: "d1", delivery: "DELIVERED" }, { ...row, orderId: "d2", delivery: "ASSUMED" },
    { ...row, orderId: "d3", delivery: "NOT_DELIVERED", amounts: amounts(-60, { grossSales: 0, netSales: 0, productCosts: 0, shippingCharged: 0, shippingCost: 60 }) }, { ...row, orderId: "d4" },
  ] } };
  await open(page, s, { path: `${URL_}&view=orders&month=2026-03` });
  const at_ = (id: string) => page.locator(`[data-order="${id}"]`);
  await expect(at_("d1").locator("[data-delivery]")).toHaveText("Delivered");
  await expect(at_("d2").locator("[data-delivery]")).toHaveText("Assumed");
  await expect(at_("d3").locator("[data-delivery]")).toHaveText("Not delivered");
  await expect(at_("d3").locator('[data-col="netSales"]')).toHaveText("0");
  // An older server says nothing about delivery, and neither does the page.
  await expect(at_("d4").locator("[data-delivery]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "All (62)" })).toBeVisible();
  await expect(page.getByTestId("pnl-orders")).toContainText("2 orders were not delivered, so only what they cost counts.");
});
