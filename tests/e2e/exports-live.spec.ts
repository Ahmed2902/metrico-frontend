import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const order = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  id, shopifyOrderId: `gid-${id}`, name, shopifyCreatedAt: "2026-12-03T10:00:00.000Z", processedAt: null, cancelledAt: null, cancelReason: null, sourceName: "web", isTest: false, currencyCode: "EGP", presentmentCurrencyCode: null,
  displayFinancialStatus: "PAID", displayFulfillmentStatus: "FULFILLED", currentSubtotalAmount: "900.00", currentShippingAmount: "50.00", currentTotalDiscountsAmount: "0.00", currentTotalTaxAmount: "0.00", currentTotalAmount: "950.00", discountCodes: [],
  lineItemCount: 2, orderedQuantity: 3, currentQuantity: 3, refundCount: 0, refundedAmount: "0", ...over,
});
const list = (items: unknown[], total = items.length) => ({ items, page: 1, limit: 25, total });

async function open(page: Page, urls: string[] = [], items = [order("o1", "#1042"), order("o2", "#1043", { isTest: true, displayFinancialStatus: "PARTIALLY_REFUNDED", currentQuantity: 2, refundCount: 1, refundedAmount: "300.00" }), order("o3", "#1044", { currentTotalAmount: null })], total = 1230) {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list(items, total) }; } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await expect(page.getByTestId("orders-live")).toBeVisible();
}
const fileRoute = (page: Page, pattern: string, handler: (url: URL) => { status?: number; body: string | Buffer; headers?: Record<string, string>; json?: unknown; delay?: number }, seen: string[] = []) =>
  page.route(pattern, async (route) => {
    const url = new URL(route.request().url());
    seen.push(url.pathname + url.search);
    const r = handler(url);
    if (r.delay) await new Promise((res) => setTimeout(res, r.delay));
    if (r.json !== undefined) await route.fulfill({ status: r.status ?? 400, contentType: "application/json", body: JSON.stringify(r.json) });
    else await route.fulfill({ status: r.status ?? 200, headers: { "Access-Control-Expose-Headers": "Content-Disposition, X-Export-Total", ...r.headers }, body: r.body });
  });

test("the real orders list shows status, items, total (Unknown when missing) and refunds, and opens the order panel", async ({ page }) => {
  await open(page);
  const t = page.getByRole("table", { name: "Orders" });
  await expect(t.getByRole("row", { name: /#1042/ })).toContainText("EGP 950");
  await expect(t.getByRole("row", { name: /#1043/ })).toContainText("Test");
  await expect(t.getByRole("row", { name: /#1043/ })).toContainText("2 of 3 items");
  await expect(t.getByRole("row", { name: /#1043/ })).toContainText("EGP 300");
  await expect(t.getByRole("row", { name: /#1044/ }).locator(".mx-unknown")).toHaveAttribute("title", "Shopify gave no total");
  await expect(page.getByTestId("orders-pager")).toContainText("1,230 orders. An export holds all 1,230.");
  await page.getByTestId("order-o1").click();
  await expect(page).toHaveURL(/orderId=o1/);
});

test("the filters go to the server as the list query, with the period as the store's own days", async ({ page }) => {
  const urls: string[] = [];
  await open(page, urls);
  await expect.poll(() => urls[0] ?? "").toContain("from=");
  const first = new URL(urls[0]!);
  expect(first.searchParams.get("limit")).toBe("25");
  expect(first.searchParams.get("from")).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  await page.getByLabel("Payment status").selectOption("PARTIALLY_REFUNDED");
  await page.getByLabel("Fulfilment status").selectOption("UNFULFILLED");
  await page.getByLabel("Sales channel").fill("web");
  await page.getByLabel("Real or test orders").selectOption("test");
  await page.getByLabel("Search orders").fill("#10");
  await page.getByLabel("Search orders").press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("financialStatus=PARTIALLY_REFUNDED") && u.includes("fulfillmentStatus=UNFULFILLED") && u.includes("sourceName=web") && u.includes("isTest=true") && u.includes("q=%2310"))).toBe(true);
  await page.getByLabel("Orders period").selectOption("all");
  await expect.poll(() => urls.some((u) => !u.includes("from="))).toBe(true);
});

test("Export CSV sends the same filters without a page, downloads the file and says how many rows it holds", async ({ page }) => {
  await open(page);
  const seen: string[] = [];
  await fileRoute(page, "**/exports/orders**", () => ({ body: "﻿Order,Total\n#1042,950\n", headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="orders-2026-12-06.csv"', "X-Export-Total": "1230" } }), seen);
  await page.getByLabel("Payment status").selectOption("PAID");
  await expect.poll(() => seen.length).toBe(0);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export orders as CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("orders-2026-12-06.csv");
  expect(seen).toHaveLength(1);
  const u = new URL(`http://x${seen[0]}`);
  expect(u.searchParams.get("format")).toBe("csv");
  expect(u.searchParams.get("financialStatus")).toBe("PAID");
  expect(u.searchParams.get("from")).toMatch(/Z$/);
  expect(u.searchParams.has("page")).toBe(false);
  expect(u.searchParams.has("limit")).toBe(false);
  await expect(page.getByTestId("export-notice")).toContainText("Exported 1,230 orders.");
  await expect(page.getByTestId("export-notice")).toContainText("Missing values are written as “Unknown”, not 0.");
});

test("Export Excel asks for xlsx", async ({ page }) => {
  await open(page);
  const seen: string[] = [];
  await fileRoute(page, "**/exports/orders**", () => ({ body: "PK", headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="orders.xlsx"', "X-Export-Total": "1" } }), seen);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export orders as Excel" }).click()]);
  expect(download.suggestedFilename()).toBe("orders.xlsx");
  expect(new URL(`http://x${seen[0]}`).searchParams.get("format")).toBe("xlsx");
  await expect(page.getByTestId("export-notice")).toContainText("Exported 1 order.");
});

test("a file that is too big shows the server's own message, and the rate limit is explained", async ({ page }) => {
  await open(page);
  let mode: "big" | "rate" = "big";
  await fileRoute(page, "**/exports/orders**", () => (mode === "big" ? { status: 413, body: "", json: { message: "This export has 61,000 rows, more than the 50,000 limit. Narrow the filters and try again.", code: "EXPORT_TOO_LARGE" } } : { status: 429, body: "", json: { message: "Too many requests", code: "RATE_LIMITED" } }));
  await page.getByRole("button", { name: "Export orders as CSV" }).click();
  await expect(page.getByTestId("export-notice")).toContainText("Narrow the filters and try again.");
  mode = "rate";
  await page.getByRole("button", { name: "Export orders as CSV" }).click();
  await expect(page.getByTestId("export-notice")).toContainText("You can export 30 times an hour.");
});

test("the buttons are disabled while a download is running", async ({ page }) => {
  await open(page);
  await fileRoute(page, "**/exports/orders**", () => ({ delay: 800, body: "a", headers: { "Content-Disposition": 'attachment; filename="orders.csv"', "X-Export-Total": "5" } }));
  await page.getByRole("button", { name: "Export orders as CSV" }).click();
  await expect(page.getByRole("button", { name: "Export orders as Excel" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Export orders as CSV" })).toContainText("Exporting…");
  await expect(page.getByTestId("export-notice")).toContainText("Exported 5 orders.");
  await expect(page.getByRole("button", { name: "Export orders as Excel" })).toBeEnabled();
});

test("a failed orders load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: () => (fail ? { status: 500, json: { message: "Could not read orders", code: "INTERNAL" } } : { json: list([order("o1", "#1042")]) }) } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await expect(page.getByText("Could not load orders")).toBeVisible();
  fail = false;
  await page.getByTestId("orders-live").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("table", { name: "Orders" })).toBeVisible();
});

test("Products has an export card that sends its own filters", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/products");
  await goLive(page);
  const seen: string[] = [];
  await fileRoute(page, "**/exports/products**", () => ({ body: "x", headers: { "Content-Disposition": 'attachment; filename="products-2026-12-06.csv"', "X-Export-Total": "42" } }), seen);
  await page.getByLabel("Export search").fill("shirt");
  await page.getByLabel("Export status").selectOption("ACTIVE");
  await page.getByLabel("Export vendor").fill("Acme");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export products as CSV" }).click()]);
  expect(download.suggestedFilename()).toBe("products-2026-12-06.csv");
  const u = new URL(`http://x${seen[0]}`);
  expect([u.searchParams.get("q"), u.searchParams.get("status"), u.searchParams.get("vendor"), u.searchParams.get("format")]).toEqual(["shirt", "ACTIVE", "Acme", "csv"]);
  await expect(page.getByTestId("export-notice")).toContainText("Exported 42 products.");
});

test("a demo store has no export buttons", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await expect(page.getByTestId("orders-screen")).toBeVisible();
  await expect(page.getByTestId("export-buttons")).toHaveCount(0);
});

test("a viewer is not offered exports", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: { json: list([order("o1", "#1042")], 1) }, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await expect(page.getByTestId("orders-live")).toBeVisible();
  await expect(page.getByTestId("export-buttons")).toHaveCount(0);
});

test("for a viewer the order list shows money columns as Not available for your role, even when the server sends null", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/integrations/shopify/orders`]: { json: list([order("o1", "#1042", { currentTotalAmount: null, refundedAmount: null }), order("o2", "#1043", { currentTotalAmount: null })], 2) }, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } } as never);
  await page.goto("/app/orders");
  await goLive(page);
  const table = page.getByRole("table").first();
  await expect(page.getByTestId("orders-live")).toBeVisible();
  const row = table.getByRole("row", { name: /#1042/ });
  await expect(row).toContainText("Not available for your role");
  await expect(row).not.toContainText("Unknown");
  await expect(row).toContainText("#1042");
});
