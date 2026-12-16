import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";

/* Business overview on real data: month health groups, profit breakdown with memo lines, margin warning, KPI series, RTO by city, top SKUs, month so far, platform claim; and scenarios side by side. */
const scope = "/v1/stores/store_test_1";
const line = (key: string, label: string, kind: string, amount: number | null) => ({ key, label, kind, amount, knownAmount: amount, state: amount === null ? "UNKNOWN" : "KNOWN", note: null });
const overview = {
  currency: "USD",
  profitBreakdown: [line("netRevenue", "Net revenue", "add", 100000), line("cogs", "Product costs", "subtract", 40000), line("adSpend", "Ad spend", "subtract", null), line("netProfit", "Net profit", "total", 12000), line("refunds", "Refunds", "memo", 3000), line("rtoNotCollected", "RTO orders not collected", "memo", 2500)],
  marginWarning: { threshold: 0.15, thresholdSource: "guardrail", actual: 0.12, message: "You are keeping only 12% after costs." },
  kpiSeries: { roas: { basis: "ORDER_PLACED", daily: [{ date: "2026-12-14", value: 3.1 }, { date: "2026-12-15", value: null }, { date: "2026-12-16", value: 3.4 }] }, rtoExposure: { state: "KNOWN", total: 4200, returnedParcels: 12, daily: [] }, cashMissing: { state: "KNOWN", value: 9100, note: null } },
  rtoByCity: { state: "AVAILABLE", storeReturnRate: 0.2, rows: [{ area: "Cairo", parcels: 100, returned: 30, returnRate: 0.3, previousReturnRate: 0.25, vsStore: 0.1 }] },
  monthSoFar: { state: "KNOWN", pace: 31000, cumulative: [{ date: "2026-12-01", netRevenue: 1000 }, { date: "2026-12-02", netRevenue: 2500 }] },
  platformClaim: { state: "KNOWN", storeSales: 1000, claimed: 1040, percentOfStoreSales: 104, overClaim: true, byPlatform: [], unavailable: [], note: "" },
};
const health = { score: 72, basedOn: { parts: 3, of: 5, label: "Based on 3 of 5 parts" }, weakestPart: "margin", parts: [], history: [], currency: "USD", groups: [{ key: "profitability", label: "Profitability", score: 26 }, { key: "ads", label: "Ads", score: 72 }, { key: "operations", label: "Operations", score: null }], label: "Growing strong", delta: 9, deltaNote: "vs previous 30 days", strongest: { key: "adEfficiency", label: "Ad efficiency", score: 80, display: "3.0x" }, mainRisk: { key: "margin", label: "Margin", score: 20, display: "12%" } };

async function open(page: import("@playwright/test").Page, path: string, extra: Record<string, unknown> = {}) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-performance/health-score`]: { json: health }, [`GET ${scope}/business-performance/overview`]: { json: overview },
    [`GET ${scope}/analytics/products/leaderboard`]: { json: { currency: "USD", items: [{ rank: 1, product: { title: "Linen Shirt" }, current: { netProductRevenue: 5000, netUnits: 40 } }] } },
    ...extra,
  } as never);
  await page.goto(path);
  await goLive(page);
}

test("the overview cards show what the server sent: memo lines are not subtracted, unknown is a dash, a thin-margin note, and no 0 for a missing day", async ({ page }) => {
  await open(page, "/app/business");
  const b = page.getByTestId("profit-breakdown");
  await expect(b.locator("li[data-line='refunds']")).toContainText("already counted, not subtracted");
  await expect(b.locator("li[data-line='adSpend']")).toContainText("—");
  await expect(b.locator("li[data-line='netProfit']")).toContainText("USD 12,000");
  await expect(page.getByTestId("margin-warning")).toContainText("12% after costs");
  await expect(page.getByTestId("kpi-roas")).toContainText("3.40x");
  await expect(page.getByTestId("kpi-roas")).toContainText("ROAS on orders placed");
  await expect(page.getByTestId("kpi-cash")).toContainText("USD 9,100");
  await expect(page.getByTestId("rto-by-city")).toContainText("Cairo");
  await expect(page.getByTestId("rto-by-city")).toContainText("30%");
  await expect(page.getByTestId("top-skus")).toContainText("Linen Shirt");
  await expect(page.getByTestId("month-so-far")).toContainText("On pace for USD 31,000");
  await expect(page.getByTestId("platform-claim")).toContainText("104%");
  await expect(page.getByTestId("platform-claim")).toContainText("platform-reported");
});

test("month health shows the three groups, the label and change, strongest and main risk", async ({ page }) => {
  await open(page, "/app/business");
  await expect(page.getByTestId("health-label")).toContainText("Growing strong");
  await expect(page.getByTestId("health-label")).toContainText("+9");
  await expect(page.getByTestId("health-groups").locator("li[data-group='operations']")).toContainText("—");
  await expect(page.getByTestId("health-groups").locator("li[data-group='profitability']")).toContainText("26");
  await expect(page.getByTestId("health-strongest")).toContainText("Ad efficiency");
  await expect(page.getByTestId("health-main-risk")).toContainText("Margin");
});

test("scenarios side by side are worked out by the server in one call", async ({ page }) => {
  let posted: unknown = null;
  const result = (profit: number | null) => ({ price: 1000, profitPerOrder: profit, contributionMargin: profit === null ? null : 0.2, breakEvenRoas: 4.2, breakEvenCpa: 150, neverBreaksEven: false, roasHeadroom: null, unknownInputs: [] });
  await open(page, "/app/finance?tab=economics", {
    [`POST ${scope}/business-performance/what-if/scenarios`]: (request: { postDataJSON(): unknown }) => { posted = request.postDataJSON(); return { json: { today: result(100), currentRoas: 3, scenarios: Array.from({ length: 6 }, (_, i) => ({ label: `Scenario ${i + 1}`, scenario: result(i === 0 ? 250 : null), inputs: {}, adPlan: { roas: i === 0 ? 4.1 : null, adSpend: 800, adCostPerOrder: 12, netProfit: null, netMargin: null }, adPlanBasis: "TODAYS_AD_SPEND" })) } }; },
  });
  const t = page.getByTestId("scenarios-table");
  await expect(t.getByTestId("scenario-0-profitPerOrder")).toContainText("USD 250");
  await expect(t.getByTestId("scenario-1-profitPerOrder")).toContainText("—");
  await expect(t.getByTestId("scenario-0-roas")).toHaveAttribute("placeholder", "4.10x");
  await expect(t.getByTestId("scenario-0-netProfit")).toHaveAttribute("placeholder", "—");
  await t.getByLabel("Price per order, scenario 1").fill("1200");
  await expect.poll(() => JSON.stringify(posted)).toContain('"price":1200');
  expect((posted as { scenarios: unknown[] }).scenarios).toHaveLength(6);
  await t.getByLabel("ROAS, scenario 2").fill("5");
  await expect.poll(() => JSON.stringify(posted)).toContain('"adTarget":{"kind":"roas","value":5}');
  await t.getByLabel("Ad spend, scenario 2").fill("900");
  await expect.poll(() => JSON.stringify(posted)).toContain('"adTarget":{"kind":"adSpend","value":900}');
  expect(JSON.stringify(posted)).not.toContain('"kind":"roas"');
});

test("Finance Entries lists the fixed costs and one-off expenses beside the money statement", async ({ page }) => {
  const costs = `${scope}/costs`;
  await open(page, "/app/finance", {
    [`GET ${costs}/fixed`]: { json: { costs: [{ costKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Rent", category: "OPERATIONS", amount: 9000, currencyCode: "USD", startMonth: "2026-01", endMonth: null }] } },
    [`GET ${costs}/one-offs`]: { json: { expenses: [{ id: "oo1", name: "Photo shoot", category: "MARKETING", amount: 1200, currencyCode: "USD", incurredOn: "2026-12-02", voidedAt: null }] } },
  });
  const entries = page.getByTestId("finance-entries-live");
  await expect(entries).toContainText("Rent");
  await expect(entries).toContainText("Photo shoot");
});
