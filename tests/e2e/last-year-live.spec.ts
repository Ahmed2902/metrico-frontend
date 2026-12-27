import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { delivery, money, scope } from "./helpers/home-live-fixture";
import { testStore } from "./helpers/mock-api";

/* "Same period last year" on real data: Money, Home, Customers and cost per delivered order ask for it and show the server's own changes. When Metrico has no orders that far back, the
   server says why and no change is shown at all. Pages whose reads compare only with the period before leave changes out and say so. */
const MESSAGE = "Metrico does not have all the orders of the same dates last year, so there is nothing to compare with. It is not shown as a rise from zero.";
const NOT_COVERED = [{ code: "COMPARISON_NOT_COVERED", severity: "INFO", message: MESSAGE }];
const WHY = ["Net profit rose by 580 USD against the same dates last year."];
type Req = { url(): string };
const yearBefore = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`;
const back = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** What the server does: the dates it compared with, or null when it has no orders for them. */
function comparedRange(url: string, covered: boolean) {
  const q = new URL(url).searchParams, from = q.get("from")!, to = q.get("to")!;
  if (q.get("compare") !== "true") return null;
  if (q.get("compareWith") === "year") return covered ? { from: yearBefore(from), to: yearBefore(to) } : null;
  const length = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  return { from: back(from, length), to: back(from, 1) };
}
const figure = (value: number, on: boolean, percent: number) => ({ value, previous: on ? value / (1 + percent / 100) : null, change: on ? { absolute: value - value / (1 + percent / 100), percent } : null });
const metric = (value: number, on: boolean, percent: number) => ({ knownValue: value, state: "MEASURED", ...figure(value, on, percent), goodWhen: "up", series: null, share: null, sources: ["SHOPIFY"], coverage: null });
const sum = (amount: number) => ({ amount, knownAmount: amount, state: "KNOWN", coverage: { known: 10, total: 10 } });

function answers(covered: boolean) {
  const asked: string[] = [];
  /** 37 against last year and 25 against the period before, so a test can tell which one is on the page. */
  const pct = (url: string) => (url.includes("compareWith=year") ? 37 : 25);
  const quality = (url: string, range: unknown) => (url.includes("compare=true") && !range ? NOT_COVERED : []);
  const period = (range: unknown, newCustomers: number) => ({ range, orders: 40, guestOrders: 0, newOrders: 25, returningOrders: 12, unknownOrders: 3, customers: 30, newCustomers, returningCustomers: 9, unknownCustomers: 1, repeatRate: 0.3, ordersPerCustomer: 1.33, netRevenue: { total: sum(7000), new: sum(4000), returning: sum(3000), unknown: sum(0) }, aov: { new: 160, returning: 250 }, daysToSecondOrder: { average: 21.5, customers: 6 } });
  const routes = {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: (r: Req) => {
      asked.push(r.url());
      const range = comparedRange(r.url(), covered), answer = money(), m = (v: number) => metric(v, !!range, pct(r.url()));
      return { json: { ...answer, metrics: { netRevenue: m(9200), adSpend: m(1200), netProfit: m(2900), orders: m(40) }, comparison: range && { range, total: answer.total, changes: {}, why: WHY }, dataQuality: quality(r.url(), range) } };
    },
    [`GET ${scope}/customers`]: (r: Req) => {
      asked.push(r.url());
      const range = comparedRange(r.url(), covered), f = (v: number) => figure(v, !!range, pct(r.url()));
      return { json: {
        contractVersion: 1, range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", identity: { state: "CAPTURED", orders: 40, ordersWithCustomer: 40, guestOrders: 0, customersSeen: 30 },
        basis: { newOrReturning: "n", revenue: "r", contribution: "c", revenueTiming: "ASSUMED_AT_ORDER_CREATION" }, courier: { connected: false, mode: "NO_COURIER", note: "x" },
        period: period({ from: "2026-11-06", to: "2026-12-05" }, 20), previous: range && period(range, 10),
        summary: { customers: f(30), newCustomers: f(20), salesPerCustomer: f(233), ordersPerCustomer: f(1.3), contributionPerCustomer: f(90), profitPerCustomer: f(60), costPerNewCustomer: f(30), costRatio: f(3), repeatRate: f(0.3), contributionCoverage: { known: 40, total: 40 }, repeatSplit: { current: { newCustomers: 20, returningCustomers: 9, unknownCustomers: 1, newShare: 0.69, returningShare: 0.31 }, previous: null }, newSales: f(4000), returningSales: f(3000), series: { current: [{ date: "2026-12-04", newSales: 100, returningSales: 80 }, { date: "2026-12-05", newSales: 120, returningSales: 90 }], previous: range ? [{ date: "2025-12-04", newSales: 70, returningSales: 60 }, { date: "2025-12-05", newSales: 80, returningSales: 65 }] : [] } },
        cohorts: { maxMonths: 12, firstCohort: "2025-12", customersLeftOut: 0, items: [] }, breakdowns: { channel: { groups: [], otherGroups: 0 }, firstProduct: { groups: [], otherGroups: 0 } }, dataQuality: quality(r.url(), range),
      } };
    },
    [`GET ${scope}/business-performance/cost-per-order`]: (r: Req) => {
      asked.push(r.url());
      const range = comparedRange(r.url(), covered), part = { knownAmount: 800, unknownOrders: 0, perDeliveredOrder: 10, state: "KNOWN" };
      const total = { orders: 100, deliveredOrders: 80, components: { shipping: part, codFee: part, packaging: part, returnLoss: part }, knownTotal: 3200, value: 40, knownValue: 40, state: "KNOWN", missing: [] };
      return { json: { range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", courier: { connected: false }, basis: { formula: "f", delivered: "d", deliveredBasis: "ASSUMED", packaging: "p", returnLoss: "r", unknown: "u" }, total, byRegion: [], byProduct: [], comparison: range && { range, total, change: { absolute: -6.5, percent: -14 } }, dataQuality: quality(r.url(), range) } };
    },
    [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/shipments/right-now`]: { json: { courierConnected: false, checkedAt: "2026-12-05T09:00:00.000Z", basis: "SHOPIFY_FULFILMENT", note: "Connect a courier.", shopify: { unfulfilled: 0, partiallyFulfilled: 0, fulfilled: 40 } } },
    [`GET ${scope}/shipments/returns`]: { json: { courierConnected: false, note: "Connect a courier." } },
    [`GET ${scope}/costs/payment-fees/gateways`]: { json: { gateways: [] } },
  };
  /** What the reads that ask for a comparison compare with, each once. Other cards on a page read the same path with no comparison. */
  const compared = (path: string) => [...new Set(asked.map((u) => new URL(u)).filter((u) => u.pathname.endsWith(path) && u.searchParams.get("compare") === "true").map((u) => u.searchParams.get("compareWith")))];
  return { routes, compared, forget: () => { asked.length = 0; } };
}
async function open(page: Page, to: string, covered: boolean) {
  const server = answers(covered);
  await setupApproved(page, server.routes as never);
  await page.goto(to);
  await goLive(page);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  return server;
}

const PAGES = [
  ["Money", "/app/finance?tab=money", "money-kpis", "/business-performance/money"],
  ["Home", "/app?days=30", "home-kpis", "/business-performance/money"],
  ["Customers", "/app/customers?days=30", "customers-board", "/customers"],
] as const;
for (const [name, to, box, path] of PAGES) {
  test(`${name} shows the server's changes against the same dates last year`, async ({ page }) => {
    const server = await open(page, to, true);
    await expect(page.getByTestId(box)).toContainText("25%");
    // The period before is asked for as it always was.
    expect(server.compared(path)).toEqual([null]);
    server.forget();
    await page.goto(`${to}&compare=year`);
    await expect(page.getByTestId(box)).toContainText("37%");
    await expect(page.getByTestId(box)).not.toContainText("25%");
    // What is compared is named, and Home says which of its figures are not.
    await expect(page.getByTestId(box)).not.toContainText("No previous data");
    await expect(page.getByRole("button", { name: /vs .*, 20\d\d/ })).toBeVisible();
    if (name === "Home") await expect(page.getByTestId("last-year-note")).toHaveText("MER and orders have no change against last year here yet.");
    else await expect(page.getByTestId("last-year-note")).toHaveCount(0);
    if (name === "Customers") await expect(page.locator("li", { hasText: /^Same dates last year$/ })).toBeVisible();
    else await expect(page.getByLabel(/37% compared with the same dates last year/).first()).toBeAttached();
    expect(server.compared(path)).toEqual(["year"]);
    await page.goto(`${to}&compare=none`);
    await expect(page.getByTestId(box)).toBeVisible();
    await expect(page.getByTestId(box)).not.toContainText(/25%|37%/);
    await expect(page.getByTestId("last-year-note")).toHaveCount(0);
  });

  test(`${name} with no orders that far back says so in the server's words, with no change and no zero`, async ({ page }) => {
    await open(page, to, false);
    await page.goto(`${to}&compare=year`);
    await expect(page.getByTestId("last-year-note")).toHaveText(MESSAGE);
    await expect(page.getByTestId(box)).toBeVisible();
    await expect(page.getByTestId(box)).not.toContainText(/25%|37%|100%/);
    await expect(page.getByTestId("why-moved")).toHaveCount(0);
    // Said once, at the top, not again in the list of what is missing.
    await expect(page.getByText(MESSAGE)).toHaveCount(1);
  });
}

test("why profit moved is about the same dates last year", async ({ page }) => {
  await open(page, "/app/finance?tab=money&compare=year", true);
  await page.goto("/app/finance?tab=money&compare=year");
  await expect(page.getByTestId("why-moved").getByRole("listitem")).toHaveText(WHY);
});

test("Delivery: cost per delivered order compares with last year, and the page says the rest does not", async ({ page }) => {
  const server = await open(page, "/app/orders", true);
  await page.goto("/app/orders?tab=delivery&compare=year");
  await expect(page.getByTestId("cpo-change")).toHaveText("Down USD 6.50 (14%) from the same dates last year.");
  await expect(page.getByTestId("last-year-note")).toContainText("Only cost per delivered order compares with last year here.");
  expect(server.compared("/cost-per-order")).toContain("year");
});

test("Delivery with no orders that far back: the cost stays, its change goes, and the reason is there", async ({ page }) => {
  await open(page, "/app/orders", false);
  await page.goto("/app/orders?tab=delivery&compare=year");
  await expect(page.getByTestId("cpo-figure")).toHaveText("USD 40.00");
  await expect(page.getByTestId("cpo-change")).toHaveCount(0);
  await expect(page.locator("[data-quality='COMPARISON_NOT_COVERED']")).toHaveText(MESSAGE);
});

for (const theme of ["light", "dark"] as const) for (const width of [1280, 375]) {
  test(`the note reads well at ${width}px, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((t) => localStorage.setItem("stride-workspace-theme-v2", t), theme);
    await open(page, "/app/customers?days=30", false);
    await page.goto("/app/customers?days=30&compare=year");
    await expect(page.getByTestId("last-year-note")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
}
