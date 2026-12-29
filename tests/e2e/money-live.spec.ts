import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goDemo, goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const line = (amount: number | null, over: Record<string, unknown> = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? "UNKNOWN" : "KNOWN", coverage: { known: amount === null ? 0 : 5, total: 5 }, sources: [], notes: [], ...over });
const statement = () => ({
  orders: 40,
  revenue: { grossSales: line(10000), discounts: line(500), refunds: line(300), netRevenue: line(9200), shippingCharged: line(600) },
  costs: {
    cogs: line(null, { knownAmount: 3100, state: "PARTIAL", coverage: { known: 36, total: 40 }, notes: ["COST_MISSING"], components: { unit: line(3000), custom: line(100) } }),
    shippingCost: line(700, { sources: ["MERCHANT_RULE"] }), paymentFees: line(null), returnLoss: line(0), otherCosts: line(0, { byCategory: {} }),
  },
  shippingProfitLoss: line(-100), contributionBeforeAds: line(null, { knownAmount: 5000, state: "PARTIAL" }),
  adSpend: { ...line(1200), byChannel: { META: line(800), TIKTOK: line(400), GOOGLE_ADS: line(0) } },
  contributionAfterAds: line(null, { knownAmount: 3800, state: "PARTIAL" }), fixedCosts: line(900), oneOffExpenses: line(0), netProfit: line(null, { knownAmount: 2900, state: "PARTIAL" }),
});
const body = (groupBy: string) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, groupBy, currency: "USD",
  courier: { connected: false, mode: "NO_COURIER", refusedOrderLosses: { state: "UNKNOWN", message: "Connect a courier to see this." } },
  orders: { total: 44, cancelled: 4, otherCurrency: 0, counted: 40 },
  buckets: [{ from: "2026-11-02", to: "2026-11-08", statement: statement() }], total: statement(), comparison: null,
  dataQuality: [{ code: "ORDERS_CANCELLED_EXCLUDED", severity: "INFO", message: "Cancelled orders are left out of every line.", count: 4 }, { code: "AD_SPEND_UNAVAILABLE", severity: "WARNING", message: "Ad spend could not be read for this plan until an ad channel is chosen, so it is Unknown, not zero." }, { code: "COMPARISON_PARTLY_COVERED", severity: "INFO", message: "The first order Metrico knows is of 2026-10-20, inside the period this one is compared with. That period is not complete, so a rise can look bigger than it is.", date: "2026-10-20" }],
});

test("Money can show the store's real statement: Unknown stays Unknown with the known part, no demo badge", async ({ page }) => {
  const requests: string[] = [];
  await setupApproved(page, {
    [`GET ${scope}/business-performance/money`]: (request) => { requests.push(request.url()); return { json: body(new URL(request.url()).searchParams.get("groupBy") ?? "day") }; },
  });
  await page.goto("/app/money");
  const screen = page.getByTestId("money-screen");
  await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);

  // Real data: the Preview data badge goes, the real numbers come in.
  await expect(screen.getByTestId("preview-data-badge")).toHaveCount(0);
  const waterfall = screen.getByTestId("waterfall");
  await expect(waterfall.getByRole("row", { name: /Gross sales/ })).toContainText("10,000");
  await expect(waterfall.getByRole("row", { name: /Net revenue/ })).toContainText("9,200");

  // A line that is only partly known reads Unknown, never 0, and shows the known part and the coverage.
  const cogs = waterfall.locator('tr[data-step="cogs"]');
  await expect(cogs).toContainText("Unknown");
  await expect(cogs.getByTestId("at-least-cogs")).toHaveText("At least USD 3,100");
  await expect(cogs).toContainText("36 of 40 known");
  await expect(waterfall.locator('tr[data-step="fees"]')).toContainText("Unknown");
  await expect(waterfall.locator('tr[data-step="profit"]')).toContainText("Unknown");
  await expect(waterfall.locator('tr[data-step="profit"]').getByTestId("at-least-profit")).toContainText("with what is known");
  await expect(waterfall.locator('tr[data-step="shipping"]')).toContainText("Merchant rule");

  // What the statement could not work out, and the courier empty state, come from the server's own words.
  const quality = screen.getByTestId("money-data-quality");
  await expect(quality.locator('[data-code="COMPARISON_PARTLY_COVERED"]')).toContainText("The first order Metrico knows is of Oct 20");
  await expect(quality).toContainText("Cancelled orders are left out of every line.");
  await expect(quality).toContainText("Ad spend could not be read for this plan");
  await expect(quality).toContainText("Connect a courier to see this.");

  // The by-period table keeps the known part and marks it as such.
  await expect(screen.getByTestId("money-table")).toContainText("≥");
  expect(requests.some((u) => u.includes("groupBy=day"))).toBe(true);
  expect(requests.some((u) => u.includes("groupBy=week"))).toBe(true);

  // Back to a demo store: the demo numbers and the badge return.
  await goDemo(page);
  await expect(screen.getByTestId("preview-data-badge")).toBeVisible();
});

test("live Money shows the server's error instead of demo numbers when the statement cannot be read", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: { status: 404, json: { error: { code: "NOT_FOUND", message: "Not found" } } } });
  await page.goto("/app/money");
  await goLive(page);
  await expect(page.getByText("Could not load Money")).toBeVisible();
  await expect(page.getByTestId("waterfall")).toHaveCount(0);
});

test("Money labels fees reported by the gateways as their own source, beside Actual and Estimated", async ({ page }) => {
  const withGateway = () => {
    const b = body("day");
    const fees = line(null, { knownAmount: 150, state: "PARTIAL", sources: ["PAYMENT_GATEWAYS", "MERCHANT_RULE"], components: { actual: line(0), estimated: line(100), gateway: line(50, { sources: ["PAYMENT_GATEWAYS"] }) } });
    b.total.costs.paymentFees = fees; b.buckets[0]!.statement.costs.paymentFees = fees;
    return b;
  };
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: () => ({ json: withGateway() }) });
  await page.goto("/app/money");
  await goLive(page);
  const row = page.getByTestId("money-screen").getByTestId("waterfall").getByRole("row", { name: /Payment fees/ });
  await expect(row).toContainText("Reported by Paymob and Kashier");
  await expect(row).not.toContainText("payment gateways");
});

/* AHM-322 on real data: the Money cost cards are the server's own metrics. The parts add up to totalCosts, returned-parcel fees stay apart, an Unknown total stays Unknown. */
const m = (value: number | null, over: Record<string, unknown> = {}) => ({ value, knownValue: null, state: value === null ? "UNKNOWN" : "MEASURED", previous: value === null ? null : Math.round(value * 0.9), change: value === null ? null : { absolute: Math.round(value * 0.1), percent: 11.1 }, goodWhen: "down", series: null, share: value === null ? null : Math.round((value / 9200) * 1000) / 10, sources: [], coverage: null, ...over });
const costMetrics = (unknownTotal = false) => ({
  totalCosts: m(unknownTotal ? null : 6300), totalCostsShareOfSales: m(unknownTotal ? null : 68), cogs: m(3100), adSpend: m(1200), shippingCost: m(700), paymentFees: m(400), otherCosts: m(0), fixedCosts: m(900), oneOffExpenses: m(0), returnLoss: m(1700),
  costPerOrder: m(unknownTotal ? null : 200), cogsPerOrder: m(77), adSpendPerOrder: m(30), shippingPerOrder: m(17), otherCostsPerOrder: m(22),
});

for (const unknownTotal of [false, true]) {
  test(`Money cost cards on real data: ${unknownTotal ? "an Unknown total stays Unknown" : "parts add up, return losses apart"}`, async ({ page }) => {
    await setupApproved(page, { [`GET ${scope}/business-performance/money`]: (request) => ({ json: { ...body(new URL(request.url()).searchParams.get("groupBy") ?? "day"), metrics: costMetrics(unknownTotal) } }) });
    await page.goto("/app/money");
    await goLive(page);
    const row = page.getByTestId("costs-row");
    await expect(row).toBeVisible();
    await expect(row.getByTestId("costs-parts").locator("li")).toHaveCount(7);
    await expect(row.getByTestId("costs-parts")).toContainText("of sales");
    await expect(row.getByTestId("costs-return-fees")).toContainText("USD 1,700");
    if (unknownTotal) {
      await expect(row.getByTestId("costs-total")).toContainText("Unknown");
      await expect(row.getByTestId("costs-per-order-total")).toContainText("Unknown");
      await expect(row.getByTestId("costs-total")).not.toContainText("6,300");
    } else {
      const parts = await row.getByTestId("costs-parts").locator("li").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-value"))));
      expect(parts.reduce((a, b) => a + b, 0)).toBe(6300);
      await expect(row.getByTestId("costs-total")).toContainText("6,300");
      await expect(row.getByTestId("costs-share")).toContainText("68% of sales");
    }
    await expect(row.getByText(/^(Courier-confirmed|Assumed|Estimated)$/)).toHaveCount(0);
  });
}

/* AHM-296 What if on real data: typed figures go to the server, which works the scenario out. */
const wi = (over: Record<string, unknown> = {}) => ({
  currency: "USD", courierConnected: false,
  inputs: ["price", "productCost", "shippingCost", "paymentFees", "otherCosts", "shippingCharged", "deliveryRate"].map((key) => ({ key, today: key === "deliveryRate" ? null : key === "price" ? 200 : 50, scenario: key === "deliveryRate" ? null : key === "price" ? 200 : 50, changed: false, state: key === "deliveryRate" ? "UNKNOWN" : "KNOWN" })),
  today: { price: 200, profitPerOrder: 40, contributionMargin: 0.2, breakEvenRoas: 5, breakEvenCpa: 40, neverBreaksEven: false, roasHeadroom: -2, unknownInputs: ["deliveryRate"] },
  scenario: { price: 200, profitPerOrder: 40, contributionMargin: 0.2, breakEvenRoas: 5, breakEvenCpa: 40, neverBreaksEven: false, roasHeadroom: -2, unknownInputs: ["deliveryRate"] }, currentRoas: 3, ...over,
});
test("what if: typed figures are sent, the server's scenario is shown against today, Unknown asks to be typed, and scenarios save locally up to 5", async ({ page }) => {
  const asked: string[] = [];
  await setupApproved(page, {
    [`GET ${scope}/business-performance/money`]: (request) => ({ json: { ...body(new URL(request.url()).searchParams.get("groupBy") ?? "day"), metrics: costMetrics() } }),
    [`GET ${scope}/business-performance/what-if`]: (request) => {
      const u = new URL(request.url()); asked.push(u.search);
      const price = Number(u.searchParams.get("price") ?? 200);
      const dr = u.searchParams.get("deliveryRate");
      const scenario = { price, profitPerOrder: price - 160, contributionMargin: (price - 160) / price, breakEvenRoas: price / (price - 160), breakEvenCpa: price - 160, neverBreaksEven: price <= 160, roasHeadroom: 1, unknownInputs: dr ? [] : ["deliveryRate"] };
      return { json: wi({ scenario, inputs: wi().inputs.map((i) => (i.key === "deliveryRate" && dr ? { ...i, scenario: Number(dr) / 100, changed: true, state: "ASSUMED" } : i)) }) };
    },
  });
  await page.goto("/app/money");
  await goLive(page);
  await page.getByRole("button", { name: /What if/ }).click();
  const panel = page.getByTestId("what-if-live");
  await expect(panel.getByTestId("unknown-deliveryRate")).toContainText("Not known today. Type it to include it.");
  await expect(panel.getByTestId("unknown-inputs")).toContainText("deliveryRate");
  await panel.getByLabel("Price per order").fill("260");
  await expect(panel.getByTestId("scenario-profitPerOrder")).toHaveText("USD 100");
  expect(asked.some((q) => q.includes("price=260"))).toBe(true);
  await panel.getByLabel("Delivery rate (%)").fill("70");
  await expect(panel.getByTestId("assumed-deliveryRate")).toContainText("no courier is connected");
  await expect(panel.getByTestId("unknown-inputs")).toHaveCount(0);
  await panel.getByLabel("Price per order").fill("150");
  await expect(panel.getByTestId("never-breaks-even")).toBeVisible();
  await panel.getByRole("button", { name: "Save this scenario" }).click();
  await expect(panel.getByTestId("saved-scenarios").locator("tbody tr")).toHaveCount(1);
  for (let i = 0; i < 4; i++) await panel.getByRole("button", { name: "Save this scenario" }).click();
  await expect(panel.getByTestId("saved-scenarios").locator("tbody tr")).toHaveCount(5);
  await expect(panel.getByRole("button", { name: "Save this scenario" })).toBeDisabled();
  await panel.getByRole("button", { name: "Remove" }).first().click();
  await expect(panel.getByTestId("saved-scenarios").locator("tbody tr")).toHaveCount(4);
});
