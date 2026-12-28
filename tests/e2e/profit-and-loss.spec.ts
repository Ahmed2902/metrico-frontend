import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { openWorkspaceNavigation, testStore } from "./helpers/mock-api";
import { pnlServer, statement } from "./helpers/pnl-fixture";

/* Finance > Profit and loss: the server's statement, line by line. Nothing is worked out in the browser. */
const URL_ = "/app/finance?tab=profit-and-loss", FLAGS = "GET /v1/stores/store_test_1/feature-flags";
type Options = { server?: ReturnType<typeof pnlServer>; live?: boolean; routes?: Record<string, unknown>; path?: string };
async function open(page: Page, { server = pnlServer(), live = true, routes = {}, path = `${URL_}&month=2026-03` }: Options = {}) {
  await setupApproved(page, { ...expensesServer().routes, ...server.routes, ...routes } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(path);
  return server;
}
const line = (page: Page, key: string) => page.locator(`[data-line="${key}"]`);
const cells = (page: Page, key: string) => line(page, key).getByRole("cell");

test("a month from gross sales to net profit, beside the month before", async ({ page }) => {
  await open(page);
  const table = page.getByRole("table", { name: "Profit and loss for March 2026, in EGP, beside February 2026" });
  await expect(table.getByRole("columnheader")).toHaveText(["EGP", "March 2026", "February 2026", "Change"]);
  await expect(cells(page, "grossSales")).toHaveText(["100,000", "92,000", "+8,000+8.7%"]);
  await expect(cells(page, "netProfit")).toHaveText(["12,000", "9,600", "+2,400+25%"]);
  // A cost that falls is good, one that rises is not, and a channel without spend before has no percentage.
  await expect(cells(page, "discounts").nth(2)).toHaveAttribute("data-tone", "good");
  await expect(cells(page, "refunds").nth(2)).toHaveAttribute("data-tone", "bad");
  await expect(cells(page, "ads:TIKTOK")).toHaveText(["4,000", "0", "+4,000"]);
  await expect(cells(page, "expense:g-rent").nth(2)).toHaveText("No change");
  await expect(page.locator("[data-line]")).toHaveCount(21);
  await expect(page.locator(".mx-pl-category")).toHaveText(["Operations", "Marketing"]);
  await expect(page.getByTestId("pnl-netProfit")).toContainText("EGP 12,000");
  await expect(page.getByTestId("pnl-missing")).toHaveCount(0);
  await expect(page.getByTestId("pnl-notes")).toContainText("a refund lowers that same day");
  await expect(page.getByTestId("pnl-notes")).toContainText("Sales are assumed at order creation");
  await expect(page.getByTestId("pnl-notes")).toContainText("412 orders counted. Left out: 9 cancelled.");
  // Outside the profit: VAT that is not read is Unknown, never 0.
  await expect(page.locator('[data-section="outside"]')).toContainText("Not counted in net profit.");
  await expect(cells(page, "taxCollected").first()).toHaveText("Unknown");
});

test("what is not known is Unknown, named, and linked to where it is fixed", async ({ page }) => {
  await open(page, { server: pnlServer({ of: () => statement({ miss: {
    productCosts: { known: 33_400, missing: [{ code: "PRODUCT_COST", count: 3, fixPath: null }] },
    returnLosses: { known: 0, missing: [{ code: "RETURN_NOT_CHECKED", count: 1, fixPath: "/app/finance?tab=returns&month=2026-03" }] },
    otherOrderCosts: { known: 0, missing: [{ code: "SOMETHING_NEW", count: 2, fixPath: "https://example.com/x" }] },
  } }) }) });
  await expect(cells(page, "netSales").first()).toHaveText("86,000");
  await expect(cells(page, "productCosts").first()).toHaveText("At least 33,400");
  await expect(cells(page, "returnLosses").first()).toHaveText("Unknown");
  await expect(line(page, "productCosts")).toContainText("3 sold units have no product cost.");
  await expect(line(page, "productCosts").getByRole("link", { name: "Add product costs" })).toHaveAttribute("href", "/app/finance?tab=costs");
  await expect(line(page, "returnLosses")).toContainText("1 returned order has no result yet, so what it cost you is not known.");
  await expect(line(page, "returnLosses").getByRole("link")).toHaveAttribute("href", "/app/finance?tab=returns&month=2026-03");
  // A total never shows its known part, which would be a profit that is too high.
  for (const key of ["grossProfit", "profitBeforeAds", "profitAfterAds", "netProfit"]) await expect(cells(page, key).first()).toHaveText("Unknown");
  await expect(page.getByTestId("profit-and-loss")).not.toContainText("99,999");
  await expect(line(page, "netProfit")).toContainText("Missing: product costs, return results and some details");
  await expect(page.getByTestId("pnl-missing").getByRole("listitem")).toHaveCount(3);
  // No code of the server, and no address outside the app.
  await expect(page.getByTestId("profit-and-loss")).not.toContainText("SOMETHING_NEW");
  await expect(page.locator('[data-testid="profit-and-loss"] a[href*="example.com"]')).toHaveCount(0);
});

test("a return cost that is not confirmed, and late ad spend, are notes beside a net profit that is known", async ({ page }) => {
  await open(page, { server: pnlServer({ of: () => { const s = statement(); return { ...s, lines: s.lines.map((l) => (l.key === "grossSales" ? { ...l, notes: [{ code: "VAT_IN_SALES", amount: 1250, count: 12 }] } : l.key === "returnLosses" ? { ...l, notes: [{ code: "RETURNS_NOT_CONFIRMED", amount: 350 }] } : l.key === "ads:META" ? { ...l, notes: [{ code: "ADS_KNOWN_UP_TO", date: "2026-03-29" }, { code: "NOT_KNOWN_HERE" }] } : l.key === "netProfit" ? { ...l, notes: [{ code: "RETURNS_NOT_CONFIRMED", amount: 350 }, { code: "ADS_KNOWN_UP_TO", date: "2026-03-29" }] } : l)) }; } }) });
  await expect(line(page, "returnLosses")).toContainText("EGP 350 of return costs is not confirmed yet, so it is not counted.");
  await expect(line(page, "grossSales")).toContainText("VAT of EGP 1,250 is still inside sales and profit, on 12 orders");
  const net = page.getByTestId("pnl-netProfit");
  await expect(net).toContainText("EGP 12,000");
  await expect(net).toContainText("EGP 350 of return costs is not confirmed yet");
  await expect(net).toContainText("Ad spend known up to Mar 29.");
  await expect(page.getByTestId("profit-and-loss")).not.toContainText("NOT_KNOWN_HERE");
});

test("the month arrows stop at the first and the current month, and the address keeps the month", async ({ page }) => {
  const server = await open(page, { path: URL_ });
  await expect(page.getByTestId("expense-month")).toHaveText("April 2026");
  await expect(page.getByRole("columnheader")).toHaveText(["EGP", "Apr 1 to 15, 2026", "Mar 1 to 15, 2026", "Change"]);
  await expect(page.getByTestId("pnl-notes")).toContainText("This month is not over.");
  await expect(page.getByTestId("pnl-notes")).toContainText("The Expenses page shows the cost of the whole month");
  await expect(page.getByRole("button", { name: "Show May 2026" })).toBeDisabled();
  await page.getByRole("button", { name: "Show March 2026" }).click();
  await expect(page).toHaveURL(/month=2026-03/);
  await expect(page.getByTestId("pnl-notes")).not.toContainText("This month is not over.");
  await page.getByRole("button", { name: "Show February 2026" }).click();
  await page.getByRole("button", { name: "Show January 2026" }).click();
  await expect(page.getByTestId("expense-month")).toHaveText("January 2026");
  await expect(page.getByRole("button", { name: "Show December 2025" })).toBeDisabled();
  await page.getByRole("button", { name: "This month" }).click();
  await expect(page).not.toHaveURL(/month=/);
  expect(server.asked).toEqual(["now", "2026-03", "2026-02", "2026-01", "now"]);
});

test("a month without a statement, a first month, and a read that fails", async ({ page }) => {
  let down = true;
  await open(page, { path: `${URL_}&month=2020-01`, server: pnlServer({ of: (month) => statement({ month, noBefore: true }) }) });
  await expect(page.getByText("There is no statement for this month")).toBeVisible();
  await page.getByRole("button", { name: "Show this month" }).click();
  await expect(cells(page, "grossSales").nth(1)).toHaveText("None");
  await expect(page.getByTestId("pnl-netProfit")).toContainText("No earlier month to compare with");
  await page.route("**/business-performance/profit-and-loss?month=2026-02", (r) => (down ? r.fulfill({ status: 500, json: { message: "The server is busy." }, headers: { "access-control-allow-origin": "*" } }) : r.fallback()));
  await page.goto(`${URL_}&month=2026-02`);
  await expect(page.getByRole("alert").filter({ hasText: "Could not load your profit and loss" })).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(cells(page, "netProfit").first()).toHaveText("12,000");
});

test("what a line is made of opens beside it", async ({ page }) => {
  await open(page);
  await line(page, "expense:g-sal").getByRole("button", { name: "Salaries" }).click();
  const panel = page.getByRole("dialog", { name: "Salaries" });
  await expect(panel.getByRole("row")).toHaveText(["ExpenseDaysAmount", "Mona, packing316,000", "Omar, photos204,000", "Salaries10,000"]);
  await page.keyboard.press("Escape");
  await expect(line(page, "expense:g-sal").getByRole("button")).toBeFocused();
  await line(page, "refunds").getByRole("button").click();
  await expect(page.getByRole("dialog", { name: "Refunds" }).getByRole("row")).toHaveText(["DayAmount", "Mar 94,500.50", "Mar 21,499.50", "Refunds6,000.00"]);
  // A total has no detail.
  await expect(line(page, "netProfit").getByRole("button")).toHaveCount(0);
});

test("a section with no line of its own has no heading", async ({ page }) => {
  await open(page, { server: pnlServer({ of: () => { const s = statement(); return { ...s, lines: s.lines.filter((l) => l.section !== "ADS" || l.kind === "TOTAL") }; } }) });
  await expect(line(page, "profitAfterAds")).toBeVisible();
  await expect(page.locator(".mx-pl-section")).not.toContainText(["Ads"]);
  await expect(page.locator(".mx-pl-section").filter({ hasText: /^Expenses$/ })).toHaveCount(1);
});

test("a detail shows what is still open, and a month too large to read is not called empty", async ({ page }) => {
  const lines = "**/business-performance/profit-and-loss/lines/*";
  await open(page);
  await page.route(lines, (r) => r.fulfill({ json: r.request().url().includes("returnLosses") ? { key: "returnLosses", month: "2026-03", currency: "EGP", by: "day", rows: [], total: 0, open: [], openTotal: 2 } : { key: "x", month: "2026-03", currency: "EGP", by: "day", rows: [], total: null }, headers: { "access-control-allow-origin": "*" } }));
  await line(page, "returnLosses").getByRole("button").click();
  await expect(page.getByTestId("pnl-open-returns")).toContainText("2 returned orders have no answer yet.");
  await expect(page.getByTestId("pnl-open-returns").getByRole("link")).toHaveAttribute("href", "/app/finance?tab=returns&month=2026-03");
  await page.keyboard.press("Escape");
  await line(page, "refunds").getByRole("button").click();
  await expect(page.getByRole("dialog")).toContainText("is not known for March 2026");
  await expect(page.getByRole("dialog")).not.toContainText("Nothing in");
});

test("the file is for the month on screen, and paper gets the statement alone", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stride-workspace-theme-v2", "dark"));
  await open(page);
  await expect(page.getByTestId("pnl-table")).toBeVisible();
  const file = page.waitForEvent("download"), asked = page.waitForRequest(/exports\/profit-and-loss/);
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await asked).url()).toContain("month=2026-03&format=csv");
  await file;
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Metrico Test Store: profit and loss, March 2026")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden();
  await expect(page.getByRole("navigation").first()).toBeHidden();
  await expect(line(page, "netProfit")).toBeVisible();
  // Dark ink, also when the screen is dark.
  await expect(cells(page, "netProfit").first()).toHaveCSS("color", "rgb(17, 17, 17)");
});

test("on a phone it stays a table, with nothing to scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, { server: pnlServer({ of: () => { const s = statement({ scale: 1234.56, miss: { productCosts: { known: 33_400_000.25, missing: [{ code: "PRODUCT_COST", count: 1200, fixPath: null }] } } }); return s; } }) });
  await expect(page.getByRole("table", { name: /Profit and loss for March/ }).getByRole("columnheader")).toHaveCount(4);
  await expect(cells(page, "grossSales").first()).toHaveText("123,456,000.00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const over = await page.locator("[data-line] > *").evaluateAll((all) => all.filter((c) => c.getBoundingClientRect().right > 375 || c.scrollWidth > c.clientWidth + 1).map((c) => `${c.parentElement!.dataset.line} ${c.textContent} ${c.scrollWidth}/${c.clientWidth}`));
  expect(over).toEqual([]);
  for (const b of await page.getByTestId("profit-and-loss").getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

for (const [name, routes] of [["off", { [FLAGS]: { json: { flags: { "profit-and-loss": false } } } }], ["unreadable", { [FLAGS]: { status: 500, json: { message: "The server is busy." } } }]] as [string, Record<string, unknown>][]) test(`switch ${name}: no tab, no menu entry, no request`, async ({ page }) => {
  const server = await open(page, { routes });
  await expect(page.getByRole("heading", { level: 1, name: "Money in and out" })).toBeVisible();
  await openWorkspaceNavigation(page);
  await expect(page.getByText("Profit and loss", { exact: true })).toHaveCount(0);
  expect(server.asked).toEqual([]);
});

test("a role without money sees none of it", async ({ page }) => {
  const server = pnlServer();
  await setupApproved(page, { ...server.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } } as never);
  await page.goto(`${URL_}&month=2026-03`);
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("pnl-table")).toHaveCount(0);
  expect(server.asked).toEqual([]);
});

test("the example store shows it too, without a file to download", async ({ page }) => {
  await open(page, { live: false, server: pnlServer({ label: { dataMode: demoMode } }) });
  await expect(cells(page, "netProfit").first()).toHaveText("12,000");
  await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0);
});

test("Expenses says why its cost differs while the month is not over", async ({ page }) => {
  await open(page, { path: "/app/finance?tab=entries" });
  await expect(page.getByTestId("cost-and-pnl")).toContainText("Profit and loss counts the days up to today");
  await page.goto("/app/finance?tab=entries&month=2026-10");
  await expect(page.getByTestId("expense-month")).toHaveText("October 2026");
  await expect(page.getByTestId("cost-total")).toBeVisible();
  await expect(page.getByTestId("cost-and-pnl")).toHaveCount(0);
});
