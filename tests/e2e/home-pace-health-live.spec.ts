import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";

/* AHM-295 month pace and AHM-297 health score on Home, on real data. */
const scope = "/v1/stores/store_test_1";
const fig = (actual: number | null, projected: number | null) => ({ actual, projected });
const pace = (over: Record<string, unknown> = {}) => ({ state: "PROJECTED", month: "2026-12", daysElapsed: 10, daysLeft: 21, daysInMonth: 31, weekdayAdjusted: true, currency: "USD", sales: fig(10000, 31000), adSpend: fig(3000, 9300), contributionAfterAds: fig(2000, null), netProfit: fig(1500, 4650), target: { status: "BEHIND", gap: 5000, target: 40000 }, margin: { projected: 15, target: 20, gapPoints: -5 }, ...over });
const health = (over: Record<string, unknown> = {}) => ({
  score: 72, basedOn: { parts: 3, of: 5, label: "Based on 3 of 5 parts" }, weakestPart: "margin",
  parts: [
    { key: "margin", label: "Margin", weight: 30, score: 55, value: 0.2, valueLabel: "20% net margin", leftOut: null, fixAt: "COSTS" },
    { key: "adEfficiency", label: "Ad efficiency", weight: 25, score: 80, value: 3, valueLabel: "3.0x", leftOut: null, fixAt: "ADS" },
    { key: "cash", label: "Cash", weight: 20, score: 85, value: null, valueLabel: "Collected", leftOut: null, fixAt: "MONEY" },
    { key: "delivery", label: "Delivery", weight: 15, score: null, value: null, valueLabel: null, leftOut: "Connect a courier to include this.", fixAt: "DELIVERY" },
    { key: "dataCoverage", label: "Data coverage", weight: 10, score: null, value: null, valueLabel: null, leftOut: "Not enough days of data yet.", fixAt: "COSTS" },
  ], history: [], currency: "USD", ...over,
});

async function open(page: Page, p: unknown, h: unknown) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-performance/month-pace`]: { json: p }, [`GET ${scope}/business-performance/health-score`]: { json: h },
  } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByTestId("home-screen")).toBeVisible();
}

test("month pace says projected, shows Unknown for a figure it cannot project, and the target gap", async ({ page }) => {
  await open(page, pace(), health());
  const card = page.getByTestId("month-pace");
  await expect(card).toContainText("This is a projection, not a result");
  await expect(card.locator("li[data-pace='sales']")).toContainText("USD 31,000 projected");
  await expect(card.locator("li[data-pace='sales']")).toContainText("USD 10,000 so far");
  await expect(card.locator("li[data-pace='contributionAfterAds']")).toContainText("Unknown");
  await expect(card.getByTestId("pace-target")).toContainText("Behind your target of USD 40,000, USD 5,000 short");
});

test("VAT on ad bills stands beside ad spend when it is a cost, and is left out when it is 0 or does not apply", async ({ page }) => {
  await open(page, pace({ adVat: { actual: 420 } }), health());
  await expect(page.getByTestId("month-pace").locator("li[data-pace='adVat']")).toContainText("USD 420 so far");
  for (const over of [{ adVat: { actual: 0 } }, {}]) {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await open(page, pace(over), health());
    await expect(page.getByTestId("month-pace").locator("li[data-pace='adSpend']")).toBeVisible();
    await expect(page.getByTestId("month-pace").locator("li[data-pace='adVat']")).toHaveCount(0);
  }
});

test("with no target only the projection shows; too early says why", async ({ page }) => {
  await open(page, pace({ target: null }), health());
  await expect(page.getByTestId("pace-no-target")).toContainText("only the projection is shown");
  await open(page, { state: "TOO_EARLY", reason: "Pace needs at least 5 days of the month." }, health());
  await expect(page.getByTestId("pace-too-early")).toContainText("at least 5 days");
});

test("the health score shows its basis, greys out parts left out with their reason and never as 0, and links the weakest part", async ({ page }) => {
  await open(page, pace(), health());
  const card = page.getByTestId("health-score");
  await expect(card.getByTestId("health-number")).toHaveText("72");
  await expect(card.getByTestId("health-basis")).toHaveText("Based on 3 of 5 parts");
  await expect(card.getByTestId("left-out-delivery")).toContainText("Connect a courier to include this.");
  await expect(card.locator("li[data-part='delivery']")).toHaveAttribute("data-left-out", "true");
  await expect(card.locator("li[data-part='delivery']")).not.toContainText(/\b0\b/);
  await expect(card.locator("li[data-part='margin']").getByRole("link", { name: "Add costs" })).toHaveAttribute("href", /settings\?tab=costs/);
});

test("not enough data is said, not a score of 0", async ({ page }) => {
  await open(page, pace(), health({ score: null, basedOn: { parts: 1, of: 5, label: "Based on 1 of 5 parts" }, weakestPart: null }));
  await expect(page.getByTestId("health-number")).toHaveText("Not enough data");
});

/* AHM-314 orders that need attention. */
const attention = (over: Record<string, unknown> = {}) => ({ items: [], count: 1, empty: false, checks: [
  { key: "UNFULFILLED_ORDERS", state: "OK", count: 12, hours: 24, oldestHoursOpen: 52.4, orderNumbers: ["#1001", "#1002", "#1003"], title: "Unfulfilled orders", adminUrl: "https://admin.shopify.com/store/x/orders" },
  { key: "RISKY_ORDERS", state: "NOT_AVAILABLE", reason: "Risk checks need your courier history." },
], ...over });
test("needs attention lists the unfulfilled orders with a Shopify link, and risky orders are Not available yet, never 0", async ({ page }) => {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/orders/needs-attention`]: { json: attention() },
  } as never);
  await page.goto("/app");
  await goLive(page);
  const card = page.getByTestId("needs-attention");
  await expect(card.locator("li[data-check='UNFULFILLED_ORDERS']")).toContainText("12 open for more than 24 hours, the oldest for 52 hours: #1001, #1002, #1003 and 9 more.");
  await expect(card.getByRole("link", { name: "Open in Shopify" })).toHaveAttribute("href", /admin\.shopify\.com/);
  await expect(card.getByTestId("risky-not-available")).toContainText("Not available yet");
  await expect(card.locator("li[data-check='RISKY_ORDERS']")).not.toContainText(/\b0\b/);
});

/* AHM-292 guardrail alerts. */
const guard = (items: unknown[], anySet = true) => ({ currency: "USD", courierConnected: false, items, crossed: [], anySet });
async function openGuard(page: Page, g: unknown) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: { complete: true, outstanding: [], steps: [] } },
    [`GET ${scope}/business-performance/guardrails`]: { json: g },
  } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByTestId("home-screen")).toBeVisible();
}
test("a crossed guardrail is an alert; Unknown is not fine; a courier limit asks for a courier; OK ones stay quiet", async ({ page }) => {
  await openGuard(page, guard([
    { key: "MAX_DAILY_AD_SPEND", title: "Daily ad spend", state: "CROSSED", limit: 1000, actual: 1500, amountAtStake: 500, daysOver: 3, message: null },
    { key: "MIN_CONTRIBUTION_MARGIN", title: "Contribution margin", state: "UNKNOWN", limit: 20, actual: null, amountAtStake: null, message: "Some costs are missing." },
    { key: "MAX_REFUSAL_RATE", title: "Refusal rate", state: "NEEDS_COURIER", limit: 10, actual: null, amountAtStake: null },
  ]));
  const alerts = page.getByTestId("guardrail-alerts");
  await expect(alerts.locator("[data-guardrail='MAX_DAILY_AD_SPEND']")).toHaveAttribute("role", "alert");
  await expect(alerts.locator("[data-guardrail='MAX_DAILY_AD_SPEND']")).toContainText("Limit USD 1,000, now USD 1,500, over on 3 days. About USD 500 at stake.");
  await expect(alerts.getByTestId("guardrail-unknown")).toContainText("cannot tell yet");
  await expect(alerts.locator("[data-guardrail='MAX_REFUSAL_RATE']")).toContainText("Connect a courier to use this limit.");
});
test("with no guardrail set, or every one fine, nothing is shown", async ({ page }) => {
  await openGuard(page, guard([], false));
  await expect(page.getByTestId("guardrail-alerts")).toHaveCount(0);
  await openGuard(page, guard([{ key: "MAX_DAILY_AD_SPEND", title: "Daily ad spend", state: "OK", limit: 1000, actual: 600, amountAtStake: null }]));
  await expect(page.getByTestId("guardrail-alerts")).toHaveCount(0);
});
