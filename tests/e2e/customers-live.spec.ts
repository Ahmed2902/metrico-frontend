import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const sum = (amount: number | null, knownAmount: number, known: number, total: number) => ({ amount, knownAmount, state: amount !== null ? "KNOWN" : known === 0 ? "UNKNOWN" : "PARTIAL", coverage: { known, total } });
const metrics = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-06", to: "2026-12-05" }, orders: 40, guestOrders: 0, newOrders: 25, returningOrders: 12, unknownOrders: 3,
  customers: 30, newCustomers: 20, returningCustomers: 9, unknownCustomers: 1, repeatRate: 0.3, ordersPerCustomer: 1.33,
  netRevenue: { total: sum(null, 7000, 30, 40), new: sum(4000, 4000, 25, 25), returning: sum(3000, 3000, 12, 12), unknown: sum(null, 0, 0, 3) },
  aov: { new: 160, returning: 250 }, daysToSecondOrder: { average: 21.5, customers: 6 }, ...over,
});
const month = (k: number, over: Record<string, unknown> = {}) => ({ month: k, reached: true, complete: true, retention: k === 0 ? 1 : 0.2, revenuePerCustomer: 100 + k * 20, contributionPerCustomer: 40, revenue: null, contribution: null, ...over });
const body = (over: Record<string, unknown> = {}) => ({
  contractVersion: 1, range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, currency: "EGP",
  identity: { state: "CAPTURED", orders: 40, ordersWithCustomer: 40, guestOrders: 0, customersSeen: 30 },
  basis: { newOrReturning: "From Shopify's own order count for the customer on each order.", revenue: "Net revenue after discounts and refunds, ex-tax, the same as the Money screen.", contribution: "Net revenue plus shipping charged, less costs.", revenueTiming: "ASSUMED_AT_ORDER_CREATION" },
  courier: { connected: false, mode: "NO_COURIER", note: "Revenue is assumed at order creation. Connect a courier to count only delivered orders." },
  period: metrics(), previous: metrics({ newCustomers: 10, repeatRate: 0.35 }),
  cohorts: { maxMonths: 12, firstCohort: "2025-12", customersLeftOut: 2, items: [
    { cohort: "2026-09", customers: 12, months: [month(0), month(1), month(2, { contributionPerCustomer: null }), ...Array.from({ length: 10 }, (_, i) => month(i + 3, { reached: false, retention: null, revenuePerCustomer: null, contributionPerCustomer: null }))] },
    { cohort: "2026-12", customers: 8, months: [month(0, { complete: false }), ...Array.from({ length: 12 }, (_, i) => month(i + 1, { reached: false, retention: null, revenuePerCustomer: null, contributionPerCustomer: null }))] },
  ] },
  breakdowns: {
    channel: { groups: [{ key: "meta", label: "Meta", customers: 12, repeatRate: 0.25, revenuePerCustomer: 180, contributionPerCustomer: null, revenue: sum(2160, 2160, 12, 12), contribution: sum(null, 500, 8, 12) }, { key: "UNATTRIBUTED", label: "Not attributed", customers: 8, repeatRate: null, revenuePerCustomer: null, contributionPerCustomer: null, revenue: sum(null, 900, 5, 8), contribution: sum(null, 0, 0, 8) }], otherGroups: 2 },
    firstProduct: { groups: [{ key: "p1", label: "Linen shirt", customers: 9, repeatRate: 0.4, revenuePerCustomer: 210, contributionPerCustomer: 80, revenue: sum(1890, 1890, 9, 9), contribution: sum(720, 720, 9, 9) }], otherGroups: 0 },
  },
  dataQuality: [{ code: "ORDERS_CANCELLED_EXCLUDED", severity: "INFO", message: "Cancelled orders are left out.", count: 4 }, { code: "COHORT_FIRST_ORDER_UNVERIFIED", severity: "INFO", message: "Some first orders are older than the synced history.", count: 2 }],
  ...over,
});
const notCaptured = () => body({
  identity: { state: "NOT_CAPTURED", orders: 40, ordersWithCustomer: 0, guestOrders: 40, customersSeen: 0 },
  period: metrics({ customers: 0, newCustomers: 0, returningCustomers: 0, unknownCustomers: 0, repeatRate: null, ordersPerCustomer: null, daysToSecondOrder: { average: null, customers: 0 }, guestOrders: 40 }),
  previous: null, cohorts: { maxMonths: 12, firstCohort: "2025-12", customersLeftOut: 0, items: [] },
  breakdowns: { channel: { groups: [], otherGroups: 0 }, firstProduct: { groups: [], otherGroups: 0 } },
  dataQuality: [{ code: "CUSTOMER_ID_NOT_CAPTURED", severity: "WARNING", message: "Customer identity is not being collected yet, so repeat rate, cohorts and lifetime value are unavailable. New and returning orders still work." }],
});

const whyMissing = { cause: "SHOPIFY_SCOPE_MISSING", message: "Shopify has not given Metrico permission to read customers.", nextStep: "Open Connections and approve the customer permission." };

async function openCustomers(page: Page, response: () => { status?: number; json: unknown }, urls: string[] = []) {
  await setupApproved(page, { [`GET ${scope}/customers`]: (request) => { urls.push(request.url()); return response(); } });
  await page.goto("/app/customers");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("customers-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("when customer identity is not collected the screen says so and still shows new and returning orders", async ({ page }) => {
  await openCustomers(page, () => ({ json: notCaptured() }));
  const screen = page.getByTestId("customers-live");
  await expect(screen.getByTestId("identity-not-captured")).toContainText("Repeat rate, cohorts and lifetime value need to know which orders came from the same customer");
  await expect(screen.getByText("New orders", { exact: true })).toBeVisible();
  await expect(screen.getByText("Returning orders", { exact: true })).toBeVisible();
  // Customer-level numbers are not shown at all, and the repeat rate is Unknown rather than 0.
  await expect(screen.getByTestId("cohort-table")).toHaveCount(0);
  // The page keeps the demo store's shape: every section is there, each saying what it needs instead of showing a made-up number.
  for (const title of ["Average retention by month since first order", "Monthly cohorts", "By first-order channel", "By first product"]) {
    await expect(screen.getByRole("heading", { name: title })).toBeVisible();
  }
  await expect(screen.getByTestId("needs-identity")).toHaveCount(4);
  await expect(screen.getByText("Repeat rate", { exact: true }).first()).toBeVisible();
  await expect(screen.getByTestId("repeat-unknown")).toContainText("It needs customer identity");
  await expect(screen.getByTestId("customers-data-quality")).toContainText("Customer identity is not being collected yet");
});

test("captured identity: key numbers, comparison, no state badge, and Unknown instead of a partial sum", async ({ page }) => {
  const urls: string[] = [];
  await openCustomers(page, () => ({ json: body() }), urls);
  // The demo page also asks for its segments before the switch to real data; the real read is the one with compare.
  expect(urls.some((u) => u.includes("compare=true"))).toBe(true);
  expect(urls[0]).toMatch(/from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/);
  const screen = page.getByTestId("customers-live");
  const tile = (label: string) => screen.locator(".mx-kpi", { has: page.getByText(label, { exact: true }) });
  await expect(tile("New customers")).toContainText("20");
  await expect(tile("New customers")).toContainText("100% vs previous period");
  await expect(tile("Repeat rate")).toContainText("30%");
  await expect(tile("Repeat rate")).toContainText("5 points vs previous period");
  await expect(tile("Average time to second order")).toContainText("21.5 days");
  await expect(tile("Net revenue, new customers")).toContainText("EGP 4,000");
  await expect(tile("Net revenue, new customers")).not.toContainText("Assumed");
  await expect(tile("AOV, returning customers")).toContainText("EGP 250");
  await expect(screen.getByTestId("identity-not-captured")).toHaveCount(0);
});

test("the cohort table shows dashes for months not reached, Unknown for unknown values, and * for the filling month", async ({ page }) => {
  await openCustomers(page, () => ({ json: body() }));
  const table = page.getByTestId("cohort-table");
  const sep = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: /Sep 2026/ }) });
  await expect(sep.getByRole("cell").nth(1)).toHaveText("100%");
  await expect(sep.locator(".mx-cohort-empty").first()).toHaveText("–");
  const dec = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: /Dec 2026/ }) });
  await expect(dec.getByRole("cell").nth(1)).toHaveText("100%*");
  await page.getByLabel("Cohort measure").selectOption("contribution");
  await expect(sep.getByRole("cell").nth(2)).toHaveText("EGP 40.00");
  await expect(sep.locator('[data-cell="unknown"]')).toHaveText("Unknown");
});

test("breakdowns show Unknown for per-customer values that are not fully known, and name unlisted groups", async ({ page }) => {
  await openCustomers(page, () => ({ json: body() }));
  const channel = page.getByRole("table", { name: "New customers by first-order channel" });
  const meta = channel.getByRole("row", { name: /Meta/ });
  await expect(meta).toContainText("25%");
  await expect(meta).toContainText("EGP 180");
  await expect(meta).toContainText("Unknown");
  const unattributed = channel.getByRole("row", { name: /Not attributed/ });
  await expect(unattributed).toContainText("Unknown");
  await expect(unattributed).toContainText("At least EGP 900");
  await expect(page.getByText("2 smaller channels are not listed.")).toBeVisible();
  await expect(page.getByRole("table", { name: "New customers by first product" })).toContainText("Linen shirt");
});

test("customers whose first product is not known are one named row, so nobody disappears", async ({ page }) => {
  const b = body(), first = (b.breakdowns as { firstProduct: { groups: object[] } }).firstProduct;
  await openCustomers(page, () => ({ json: body({ breakdowns: { ...(b.breakdowns as object), firstProduct: { ...first, groups: [...first.groups.map((g) => ({ ...g, reason: null })), { ...first.groups[0], key: null, label: "First product not known", reason: "UNREADABLE_LINES", customers: 4, revenue: sum(null, 0, 0, 4), revenuePerCustomer: null, contributionPerCustomer: null }] } } }) }));
  const row = page.getByRole("table", { name: "New customers by first product" }).locator("tbody tr").filter({ hasText: "First product not known" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Some order lines could not be read");
  await expect(row).toContainText("4");
  await expect(row).toContainText("Unknown");
});

test("a partly guest store shows a notice, and the basis and courier note are explained", async ({ page }) => {
  await openCustomers(page, () => ({ json: body({ identity: { state: "PARTIAL", orders: 40, ordersWithCustomer: 30, guestOrders: 10, customersSeen: 25 } }) }));
  await expect(page.getByTestId("identity-partial")).toContainText("10 of 40");
  await expect(page.getByTestId("courier-note")).toContainText("Connect a courier to count only delivered orders.");
  await expect(page.getByTestId("customers-data-quality")).toContainText("Cancelled orders are left out. (4)");
});

test("a failed load shows the server's message with a retry, never demo numbers", async ({ page }) => {
  let fail = true;
  await openCustomers(page, () => (fail ? { status: 500, json: { message: "Could not read customers", code: "INTERNAL" } } : { json: body() }));
  await expect(page.getByText("Could not load Customers")).toBeVisible();
  await expect(page.getByTestId("cohort-table")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("cohort-table")).toBeVisible();
});

test("the demo Customers screen is unchanged without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/customers");
  await expect(page.getByTestId("customers-screen")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await expect(page.getByTestId("customers-live")).toHaveCount(0);
});

test("a viewer sees customer counts but no revenue: the revenue tiles and the revenue card say Not available for your role", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/customers`]: { json: body() }, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } } as never);
  await page.goto("/app/customers");
  await goLive(page);
  const screen = page.getByTestId("customers-live");
  await expect(screen).toBeVisible();
  await expect(screen.getByText("New customers", { exact: true }).first()).toBeVisible();
  for (const label of ["Net revenue, new customers", "Net revenue, returning customers", "AOV, new customers"]) {
    const tile = screen.locator(".mx-kpi", { hasText: label });
    await expect(tile).toHaveAttribute("data-restricted", "true");
    await expect(tile).toContainText("Not available for your role");
    await expect(tile).not.toContainText(/EGP|USD/);
  }
  await expect(screen.locator(".mx-card", { hasText: "Where the revenue comes from" })).toContainText("Not available for your role");
});

/* AHM-261 and AHM-187 on real data: the value-against-cost board reads the server's summary. */
const fig = (value: number | null, previous: number | null = null) => ({ value, previous, change: value !== null && previous !== null ? { absolute: value - previous, percent: previous ? Math.round(((value - previous) / previous) * 1000) / 10 : null } : null });
const days = (n: number) => Array.from({ length: n }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, newSales: 100 + i, returningSales: i % 3 === 0 ? null : 50 + i }));
const summary = (over: Record<string, unknown> = {}) => ({
  customers: fig(375, 300), newCustomers: fig(256, 200), salesPerCustomer: fig(1328, 1400), ordersPerCustomer: fig(1.1, 1.1), contributionPerCustomer: fig(260, 250), profitPerCustomer: fig(126, 150),
  costPerNewCustomer: fig(655, 600), costRatio: fig(0.4, 0.42), repeatRate: fig(0.38, 0.3),
  repeatSplit: { current: { newCustomers: 256, returningCustomers: 119, unknownCustomers: 0, newShare: 0.683, returningShare: 0.317 }, previous: null },
  newSales: fig(330686, 380000), returningSales: fig(167231, 150000), series: { current: days(5), previous: days(5) }, ...over,
});
const withBoard = (over: Record<string, unknown> = {}) => body({ summary: summary(over), cohorts: { maxMonths: 12, firstCohort: "2026-07", customersLeftOut: 0, items: [{ cohort: "2026-07", customers: 123, months: [month(0)], boughtAgain: { customers: 40, share: 0.325 } }, { cohort: "2026-08", customers: 268, months: [month(0)], boughtAgain: { customers: null, share: null } }] } });

test("the customer board reads the server's summary: the server's cost ratio, change chips, new against returning, and a dash for Unknown", async ({ page }) => {
  await openCustomers(page, () => ({ json: withBoard() }));
  const board = page.getByTestId("customers-board");
  await expect(board.getByTestId("customers-ratio")).toHaveText("0.4×");
  // The ratio is the two numbers beside it: 260 over 655. Net profit is shown apart and is not part of it.
  await expect(board.getByTestId("customers-contribution")).toContainText("260");
  await expect(board.getByTestId("customers-ratio-basis")).toContainText("first number divided by the second");
  await expect(board.getByTestId("customers-profit")).toContainText("Net profit per customer");
  await expect(board.getByTestId("customers-profit")).toContainText("126");
  await expect(board.getByTestId("customers-costed")).toHaveCount(0);
  await expect(board.getByTestId("customers-cac")).toContainText("655");
  await expect(board.getByTestId("customers-nvr-total")).toContainText("first orders");
  await expect(board.getByTestId("customers-first-time")).toContainText("256");
  await board.getByRole("button", { name: "Returning customers" }).click();
  await expect(board.getByTestId("customers-nvr-total")).toContainText("returning orders");
  const bars = board.getByTestId("customers-cohort-bars").locator("li");
  await expect(bars.first()).toContainText("32.5%");
  await expect(bars.nth(1)).toContainText("Unknown");
  await expect(board.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
});

test("an Unknown profit or cost is Unknown, never 0 or a made-up ratio; an older server shows no board", async ({ page }) => {
  await openCustomers(page, () => ({ json: withBoard({ profitPerCustomer: fig(null), contributionPerCustomer: fig(null), costRatio: fig(null), contributionCoverage: { known: 12, total: 40 } }) }));
  const board = page.getByTestId("customers-board");
  await expect(board.getByTestId("customers-ratio")).toHaveText("Unknown");
  await expect(board.getByTestId("customers-profit")).toContainText("Unknown");
  await expect(board.getByTestId("customers-contribution")).toContainText("Unknown");
  await expect(board.getByTestId("customers-costed")).toContainText("12 of 40 orders have all their costs");
});

test("when customers are missing the server's reason and next step show as a callout", async ({ page }) => {
  const b = notCaptured();
  await openCustomers(page, () => ({ json: { ...b, identity: { ...b.identity, why: whyMissing } } }));
  const why = page.getByTestId("customers-live").getByTestId("identity-why");
  await expect(why).toContainText("Shopify has not given Metrico permission to read customers.");
  await expect(why).toContainText("Open Connections and approve the customer permission.");
});

test("no reason from the server means no callout", async ({ page }) => {
  await openCustomers(page, () => ({ json: notCaptured() }));
  await expect(page.getByTestId("identity-why")).toHaveCount(0);
});

const segmentsBody = {
  customers: 120,
  segments: [
    { key: "ONE_TIME", customers: 80, sharePct: 66.7, orders: 80, revenue: 24000, ordersWithUnknownRevenue: 3 },
    { key: "REPEAT", customers: 30, sharePct: 25, orders: 70, revenue: null, ordersWithUnknownRevenue: 0 },
    { key: "LOYAL", customers: 10, sharePct: 8.3, orders: 55, revenue: 30000, ordersWithUnknownRevenue: 0 },
  ],
  winBack: { note: "Customers whose usual gap between orders has passed.", atRisk: 14, lapsed: null },
};

test("Who buys how often shows share, count and revenue, says plus N orders with unknown revenue, and Win back shows counts only", async ({ page }) => {
  const b = body();
  await openCustomers(page, () => ({ json: { ...b, segments: segmentsBody } }));
  const s = page.getByTestId("customer-segments");
  await expect(s.getByRole("heading", { name: "Who buys how often" })).toBeVisible();
  await expect(s.getByTestId("segment-ONE_TIME")).toContainText("80 orders");
  await expect(s).toContainText("66.7% · 80 customers");
  await expect(s.getByTestId("segment-unknown-ONE_TIME")).toContainText("plus 3 orders with unknown revenue");
  await expect(s.getByTestId("segment-REPEAT")).toContainText("Unknown");
  await expect(s.getByTestId("segment-REPEAT")).not.toContainText(/USD 0/);
  await expect(s.getByTestId("segment-unknown-REPEAT")).toHaveCount(0);
  await expect(s.getByTestId("win-back-at-risk")).toContainText("14");
  await expect(s.getByTestId("win-back-lapsed")).toContainText("Unknown");
  await expect(s.getByTestId("win-back")).toContainText("Counts only");
});

test("no segments from the server means no segments cards", async ({ page }) => {
  const b = body();
  await openCustomers(page, () => ({ json: { ...b, segments: null } }));
  await expect(page.getByTestId("customer-segments")).toHaveCount(0);
});

test("with a courier only delivered orders count, and what is left out is said in the server's words", async ({ page }) => {
  const b = body();
  await openCustomers(page, () => ({ json: { ...b, basis: { ...b.basis, revenueTiming: "DELIVERED_BY_ORDER_DATE" }, courier: { connected: true, mode: "COURIER_CONFIRMED", note: "Only delivered orders count." }, dataQuality: [
    { code: "PENDING_DELIVERY", severity: "INFO", message: "These orders are not delivered yet, so they are left out until they arrive.", count: 4 }, { code: "ORDERS_NOT_DELIVERED", severity: "INFO", message: "These orders were refused or returned, so they are not counted as purchases.", count: 2 }] } }));
  await expect(page.getByTestId("courier-note")).toContainText("Courier connected Only delivered orders count.");
  await expect(page.getByTestId("customers-data-quality")).toContainText("left out until they arrive. (4)");
  await expect(page.getByTestId("customers-data-quality")).toContainText("not counted as purchases. (2)");
});
