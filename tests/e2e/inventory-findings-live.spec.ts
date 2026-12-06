import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const scope = "/v1/stores/store_test_1";
const ID = (n: number) => `fnd_${String(n).padStart(32, "0")}`;
const VARIANT = "11111111-2222-3333-4444-555555555555";
const base = (n: number, over: Record<string, unknown> = {}) => ({
  id: ID(n), area: "PRODUCTS", ruleId: "inventory_stockout_before_restock", category: "STOCK", severity: "CRITICAL", subject: { type: "VARIANT", id: VARIANT, name: "Linen shirt" },
  title: "Linen shirt will run out before a reorder could arrive", why: "Stock covers 2 days of sales, but a reorder takes 14 days.",
  impact: { amount: null, currency: null, state: "UNKNOWN", score: 0.8 },
  confidence: { level: "MEDIUM", score: 0.6, limitations: [{ code: "LEAD_TIME_NOT_CONFIRMED", message: "The lead time is a Metrico starting value." }, { code: "INCOMING_ARRIVAL_UNKNOWN", message: "Incoming units have no arrival date." }] },
  nextCheck: "Check your supplier lead time and reorder.", freshness: { observationStart: "2026-11-08", observationEnd: "2026-12-05", comparisonStart: null, comparisonEnd: null, evaluatedAt: "2026-12-06T02:00:00Z" },
  courierMode: "none", firstSeenAt: "2026-12-01T00:00:00Z", lastSeenAt: "2026-12-06T02:00:00Z", status: "NEW", resolvedAt: null, seasonIds: [], rank: { impactScore: 0.8, boost: 0, score: 0.8, reasons: [] }, ...over,
});
const FINDINGS = [
  base(1),
  base(2, { ruleId: "inventory_reorder_now", severity: "HIGH", title: "Canvas tote is at its reorder point", confidence: { level: "HIGH", score: 0.8, limitations: [] } }),
  base(3, { ruleId: "inventory_ads_on_low_stock", subject: { type: "PRODUCT", id: "p1", name: "Linen shirt" }, title: "Ads are spending on a product about to run out", confidence: { level: "MEDIUM", score: 0.6, limitations: [] } }),
  base(4, { ruleId: "inventory_slow_moving_value", subject: { type: "STORE", id: null, name: null }, severity: "MEDIUM", title: "A fifth of your stock value is slow-moving", confidence: { level: "MEDIUM", score: 0.6, limitations: [{ code: "COST_COVERAGE_PARTIAL", message: "Only the part with a known cost is valued." }] } }),
];
const EVIDENCE: Record<number, unknown[]> = {
  1: [
    { key: "stockAvailable", label: "Available now", value: 6, unit: "COUNT", state: "KNOWN", source: "Shopify inventory" },
    { key: "unitsPerDay", label: "Sells per day", value: 3, unit: "NUMBER", state: "KNOWN", source: "Shopify orders" },
    { key: "daysOfCover", label: "Days of cover", value: 2, unit: "DAYS", state: "KNOWN", source: "Forecast" },
    { key: "stockOutDate", label: "Runs out", value: "2026-12-08", unit: "DATE", state: "KNOWN", source: "Forecast" },
    { key: "leadTimeDays", label: "Lead time", value: 14, unit: "DAYS", state: "KNOWN", source: "Lead time settings" },
    { key: "leadTimeConfirmed", label: "Lead time set by you", value: false, unit: "TEXT", state: "KNOWN", source: "Lead time settings" },
    { key: "forecastConfidence", label: "Forecast confidence", value: "MEDIUM", unit: "TEXT", state: "KNOWN", source: "Forecast" },
  ],
  4: [
    { key: "slowMovingValue", label: "Slow-moving value", value: 1200, unit: "CURRENCY", state: "PARTIAL", source: "Stock value" },
    { key: "slowMovingShareOfValue", label: "Share of stock value", value: 0.2, unit: "RATIO", state: "KNOWN", source: "Stock value" },
    { key: "costCoverage", label: "Cost coverage", value: 0.75, unit: "RATIO", state: "KNOWN", source: "Stock value" },
  ],
};

async function open(page: Page) {
  const routes: Record<string, unknown> = {
    [`GET ${scope}/findings`]: { json: { page: 1, pageSize: 20, total: FINDINGS.length, items: FINDINGS.map((f) => ({ kind: "FINDING", ...f, evidenceCount: 3 })), counts: { NEW: 4, SEEN: 0, DONE: 0, DISMISSED: 0, SNOOZED: 0, RESOLVED: 0 }, courierMode: "none", context: { goals: null, rules: [], seasons: [] } } },
  };
  FINDINGS.forEach((f, i) => { routes[`GET ${scope}/findings/${f.id}`] = { json: { ...f, evidence: EVIDENCE[i + 1] ?? [], history: [], context: { goals: null, rules: [], seasons: [] } } }; });
  await setupApproved(page, routes as never);
  await page.goto("/app/advisor");
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByTestId("advisor-live")).toBeVisible();
}

test("a stock-out finding shows its numbers, a readable date, limitations as chips and a link to set the lead time", async ({ page }) => {
  await open(page);
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const d = page.getByTestId("evidence-drawer");
  await expect(d.getByRole("list", { name: "Numbers behind this finding" })).toContainText("Dec 8, 2026");
  await expect(d.getByRole("list", { name: "Numbers behind this finding" })).toContainText("2 days");
  await expect(d.getByRole("list", { name: "Numbers behind this finding" })).toContainText("14 days");
  const chips = d.getByTestId("limitations");
  await expect(chips.locator("[data-code='LEAD_TIME_NOT_CONFIRMED'] .mx-badge")).toContainText("The lead time is a Metrico starting value.");
  await expect(chips.locator("[data-code='INCOMING_ARRIVAL_UNKNOWN']")).toContainText("Incoming units have no arrival date.");
  await expect(d.getByRole("link", { name: "Set your supplier lead time for a sharper date" })).toHaveAttribute("href", /\/app\/products\?tab=inventory#planning-settings/);
  await expect(d.getByRole("link", { name: "Open the forecast" })).toHaveAttribute("href", new RegExp(`tab=inventory&forecast=${VARIANT}`));
});

test("each finding links to the right place and a confirmed lead time has no lead-time link", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId(`finding-${ID(1)}`).getByRole("link", { name: "Open the forecast" })).toBeVisible();
  await expect(page.getByTestId(`finding-${ID(2)}`).getByRole("link", { name: "Open the forecast" })).toBeVisible();
  await expect(page.getByTestId(`finding-${ID(2)}`).getByRole("link", { name: /Set your supplier lead time/ })).toHaveCount(0);
  await expect(page.getByTestId(`finding-${ID(3)}`).getByRole("link", { name: "See Product × Ads" })).toHaveAttribute("href", /tab=ads/);
  await expect(page.getByTestId(`finding-${ID(4)}`).getByRole("link", { name: "Open stock value" })).toHaveAttribute("href", /#stock-value/);
});

test("a partial slow-moving value says only the known-cost part is valued, with the coverage", async ({ page }) => {
  await open(page);
  await page.getByTestId(`finding-${ID(4)}`).getByRole("button", { name: "View evidence" }).click();
  const d = page.getByTestId("evidence-drawer");
  await expect(d).toContainText("Partly known");
  await expect(d.getByTestId("evidence-hint-slowMovingValue")).toContainText("Only units with a known cost are valued (75% of units have a cost)");
  await expect(d.getByRole("list", { name: "Numbers behind this finding" })).toContainText("20%");
});

test("a finding link opens the forecast for that variant and scrolls to a section", async ({ page }) => {
  const inventory = { contractVersion: "1", summary: { variants: 0, byState: { KNOWN: 0, UNTRACKED: 0, NO_COUNTED_LOCATION: 0 }, known: { variants: 0, available: 0, onHand: 0, committed: 0, incoming: 0, oversoldVariants: 0 }, locationsNeedingReview: 0 }, locations: [], items: [], pagination: { page: 1, limit: 25, total: 0 }, notes: [] };
  const envelope = { contractVersion: "1", asOf: { date: "2026-12-06", timezone: "UTC", demandWindow: { from: "2026-11-08", to: "2026-12-05", days: 28 } }, thresholds: { minHistoryDays: 14, reorderSoonDays: 7, velocityWindows: [7, 28, 90] }, seasonality: { label: "l", items: [] }, notes: [] };
  const fc = { state: "FORECAST", reason: null, status: "REORDER_NOW", stock: { available: 6, incoming: 0, position: 6 }, unitsPerDay: 3, daysOfCover: 2, daysOfCoverWithIncoming: null, stockOutDate: "2026-12-08", stockOutDateWithIncoming: null, reorderPoint: 63, daysUntilReorder: 0, reorderDate: "2026-12-06", stockOutBeforeRestock: true, planning: { leadTimeDays: 14, safetyBufferDays: 7, coverDays: 21, merchantConfirmed: false }, confidence: { level: "MEDIUM", reasons: ["x"] }, variability: { weeks: 4, weeklyCv: 0.2 }, velocityState: "KNOWN" };
  const item = { variantId: VARIANT, product: { id: "p1", title: "Linen shirt", status: "ACTIVE" }, variant: { title: "Default Title", displayName: "Linen shirt", sku: "S1" }, supplier: null, planningSources: { leadTimeDays: "STORE", safetyBufferDays: "STORE", supplierName: "NONE" }, unitsLast28: 84, forecast: fc };
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventory }, [`GET ${scope}/inventory/forecast`]: { json: { ...envelope, counts: { total: 1, byState: { FORECAST: 1 }, byStatus: { REORDER_NOW: 1 } }, items: [item], pagination: { page: 1, limit: 25, total: 1 }, stored: null } }, [`GET ${scope}/inventory/forecast/${VARIANT}`]: { json: { ...envelope, item, history: { note: "n", days: [] } } } });
  await page.goto(`/app/products?tab=inventory&forecast=${VARIANT}`);
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByTestId("forecast-drawer")).toBeVisible();
  await expect(page.getByTestId("forecast-drawer")).toContainText("Linen shirt");
  await expect(page.getByTestId("before-restock-alert")).toBeVisible();
});
