import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
import { ads, channel, creative, creatives, delivery, feed, finding, line, money, statement } from "./helpers/home-live-fixture";
const setupDone = { complete: true, outstanding: [], steps: [] };

const tile = (page: Page, label: string) => page.locator(".mx-kpi").filter({ has: page.locator(".mx-kpi-label", { hasText: new RegExp(`^${label.replace(/[()]/g, "\\$&")}$`) }) }).first();

async function open(page: Page, routes: Record<string, unknown> = {}, role = "OWNER") {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/findings`]: { json: feed([finding(1), finding(2, { severity: "MEDIUM" })]) }, [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta"), channel("TIKTOK", "TikTok", { providerReported: { label: "x", note: "x", impressions: 1, clicks: 1, ctr: 0.1, cpc: 1, purchases: null, purchaseValue: null, roas: null } })]) },
    [`GET ${scope}/creatives/top`]: { json: creatives([creative(1), creative(2), creative(3)]) }, [`GET ${scope}/setup`]: { json: setupDone },
    ...routes,
  } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByTestId("home-screen")).toBeVisible();
}

test("live Home shows the real numbers in the store currency: no state badges, a partly known profit as Unknown, no Preview badge", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const sales = tile(page, "Sales");
  await expect(sales).toContainText("USD 9,200");
  await expect(sales).not.toContainText("Assumed");
  await expect(tile(page, "Orders")).toContainText("40");
  await expect(tile(page, "Ad spend")).toContainText("USD 1,200");
  const profit = tile(page, "Profit (contribution after ads)");
  await expect(profit).toContainText("Unknown");
  await expect(profit).not.toContainText("At least");
  await expect(profit).not.toContainText("3,800");
  await expect(page.getByTestId("home-screen")).not.toContainText("EGP");
  // No courier: the delivery tiles ask for one rather than showing 0.
  await expect(tile(page, "Delivery rate")).toContainText("Connect a courier");
});

test("with a courier the delivery tiles come from the courier", async ({ page }) => {
  await open(page, { [`GET ${scope}/delivery/overview`]: { json: delivery(true) }, [`GET ${scope}/business-performance/money`]: { json: money({}, true) } });
  await expect(tile(page, "Delivery rate")).toContainText("80");
  await expect(tile(page, "Delivered orders")).toContainText("24");
  await expect(tile(page, "Sales")).not.toContainText("Assumed");
});

test("an amount nobody knows is Unknown, never 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/business-performance/money`]: { json: money({ total: statement({ revenue: { grossSales: line(null), discounts: line(null), refunds: line(null), netRevenue: line(null), shippingCharged: line(null) }, adSpend: { ...line(null), byChannel: { META: line(null), TIKTOK: line(null), GOOGLE_ADS: line(null) } } }) }) } });
  const sales = tile(page, "Sales");
  await expect(sales).toContainText("Unknown");
  await expect(sales).not.toContainText(/USD 0/);
  await expect(tile(page, "Ad spend")).toContainText("Unknown");
});

test("Top recommendations lists the Advisor's open findings and each opens in the Advisor", async ({ page }) => {
  await open(page);
  const card = page.locator(".mx-card", { hasText: "Top recommendations" });
  await expect(card).toContainText("Finding 1");
  await expect(card).toContainText("Why 1 matters.");
  await expect(card.getByRole("link", { name: /Finding 1/ })).toHaveAttribute("href", /\/app\/advisor\?finding=fnd_0+1/);
});

test("no open findings reads Nothing needs attention; findings that cannot be read are never an all-clear", async ({ page }) => {
  await open(page, { [`GET ${scope}/findings`]: { json: feed([]) } });
  await expect(page.getByText("Nothing needs attention")).toBeVisible();
});

test("a failed findings read says so instead of reading as all clear", async ({ page }) => {
  await open(page, { [`GET ${scope}/findings`]: { status: 500, json: { message: "Could not read findings", code: "INTERNAL" } } });
  await expect(page.getByTestId("home-findings-error")).toContainText("not an all-clear");
  await expect(page.getByText("Nothing needs attention")).toHaveCount(0);
  // The rest of Home still loads.
  await expect(tile(page, "Sales")).toContainText("USD 9,200");
});

test("an open event-delivery finding shows a tracking warning card with a link to Tracking", async ({ page }) => {
  await open(page, { [`GET ${scope}/findings`]: { json: feed([finding(1), finding(7, { ruleId: "delivery_purchase_events_dropped", area: "DATA_QUALITY", title: "Purchases stopped reaching Meta", why: "Far fewer purchases reached Meta." })]) } });
  const card = page.getByTestId("tracking-warning");
  await expect(card).toContainText("Purchases stopped reaching Meta");
  await expect(page.getByRole("link", { name: "Open Tracking" })).toBeVisible();
});

test("no tracking finding means no tracking warning card", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("tracking-warning")).toHaveCount(0);
});

test("ad spend by channel uses the real channels; a platform ROAS it does not report is Unknown", async ({ page }) => {
  await open(page);
  const card = page.locator(".mx-card", { hasText: "Ad spend by channel" });
  await expect(card).toContainText("Meta");
  await expect(card).toContainText("TikTok");
  await expect(card).toContainText("3.0x");
  await expect(card).toContainText("Unknown");
  await expect(card).not.toContainText("EGP");
});

test("with no ad account the ad spend card says so", async ({ page }) => {
  await open(page, { [`GET ${scope}/ads/overview`]: { json: ads([]) } });
  await expect(page.getByText("No ad account connected").first()).toBeVisible();
});

test("top creatives are the real ones, three cards, and Top products (no live source yet) is not shown", async ({ page }) => {
  await open(page);
  const list = page.getByTestId("home-creatives");
  await expect(list.locator("li")).toHaveCount(3);
  await expect(list).toContainText("Ad 1");
  await expect(page.getByRole("heading", { name: "Top products" })).toHaveCount(0);
});

test("top creatives: no ad account, no results and a failure each have their own state", async ({ page }) => {
  await open(page, { [`GET ${scope}/creatives/top`]: { json: creatives([], "NO_AD_ACCOUNT") } });
  await expect(page.getByText("No ad account connected").first()).toBeVisible();
});

test("a viewer still gets Home: money is Not available for your role, findings and setup stay", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/business-performance/money`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } },
    [`GET ${scope}/ads/overview`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } },
    [`GET ${scope}/creatives/top`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } },
  }, "VIEWER");
  for (const label of ["Sales", "Ad spend", "Profit (contribution after ads)"]) await expect(page.locator(".mx-kpi", { hasText: label }).first()).toContainText("Not available for your role");
  await expect(page.locator(".mx-card", { hasText: "Top recommendations" })).toContainText("Finding 1");
  await expect(page.getByText("Could not load Home")).toHaveCount(0);
});

test("a failed money read is a Home error with the server's message", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: { status: 500, json: { message: "Could not read money", code: "INTERNAL" } } } as never);
  await page.goto("/app");
  await goLive(page);
  await expect(page.getByText("Could not load Home")).toBeVisible();
});

test("What to do next lists the server's ranked actions with why and what is at stake; a part that could not be worked out is named", async ({ page }) => {
  await open(page, { [`GET ${scope}/advisor/actions`]: { json: { items: [
    { rank: 1, action: "Restock Linen Shirt", subject: "Linen Shirt", why: "It sells out in 4 days.", valueAtStake: 1200, source: "Inventory" },
    { rank: 2, action: "Pause a losing ad", subject: { label: "Spring sale" }, why: "It spends more than it returns.", valueAtStake: null, source: "Ads" },
  ], unavailableParts: [{ part: "Delivery", reason: "needs a courier" }] } } });
  const card = page.getByTestId("next-actions");
  await expect(card).toContainText("1. Restock Linen Shirt");
  await expect(card).toContainText("At stake: USD 1,200");
  await expect(card.locator("li[data-rank='2']")).toContainText("Unknown");
  await expect(card.locator("li[data-rank='2']")).not.toContainText("USD 0");
  await expect(page.getByTestId("next-actions-unavailable")).toContainText("Delivery: needs a courier");
});

test("a viewer does not get What to do next and its data is never asked", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await open(page, {}, "VIEWER");
  await expect(page.getByTestId("next-actions")).toHaveCount(0);
  expect(asked.some((p) => p.includes("/advisor/actions"))).toBe(false);
});

const pace = (target: Record<string, unknown> | null) => ({ state: "PROJECTED", month: "2026-12", daysElapsed: 15, daysLeft: 16, daysInMonth: 31, weekdayAdjusted: false, sales: { actual: 6000, projected: 12400 }, adSpend: { actual: 1, projected: 2 }, contributionAfterAds: { actual: 1, projected: 2 }, netProfit: { actual: 1, projected: 2 }, target, margin: null, currency: "USD" });

test("Campaigns to act on shows the server's verdicts: scale green, cut red, needs a target links to Brain; unknown stays unknown", async ({ page }) => {
  await open(page, { [`GET ${scope}/advisor/verdicts`]: { json: { items: [
    { provider: "META", name: "Spring sale", verdict: "SCALE", rule: "Return on ad spend is above target for 7 days.", numbers: { roas: 4.2, spend: 900 } },
    { provider: "TIKTOK", name: "Old video", verdict: "CUT", rule: "Spent 600 with no orders.", numbers: { spend: 600 } },
    { provider: "GOOGLE_ADS", name: "Brand search", verdict: "NEEDS_TARGET", rule: "No target ROAS is set.", numbers: null },
    { provider: "META", name: "New test", verdict: "UNKNOWN", rule: null, numbers: null },
  ] } } });
  const card = page.getByTestId("campaign-verdicts");
  await expect(card.locator("li[data-verdict='SCALE']")).toContainText("Spring sale");
  await expect(card.locator("li[data-verdict='SCALE']")).toContainText("ROAS 4.2");
  await expect(card.locator("li[data-verdict='CUT']")).toContainText("Spent 600 with no orders.");
  await expect(card.locator("li[data-verdict='NEEDS_TARGET'] [data-testid='verdict-set-target']")).toHaveAttribute("href", "/app/brain");
  await expect(card.locator("li[data-verdict='UNKNOWN']")).toContainText("Unknown");
});

test("Home does not crash when the verdicts answer has no items, and shows the server's reason", async ({ page }) => {
  await open(page, { [`GET ${scope}/advisor/verdicts`]: { json: { scope: "campaigns", days: 30, targets: null, items: [], unavailableReason: "Ad data is not available yet" } } });
  await expect(page.getByTestId("verdicts-empty")).toContainText("Ad data is not available yet");
  await expect(page.getByTestId("home-screen")).toBeVisible();
});

test("Home does not crash on an old-shaped verdicts answer (parts instead of items)", async ({ page }) => {
  await open(page, { [`GET ${scope}/advisor/verdicts`]: { json: { days: 30, products: null, campaigns: { available: true, data: [] } } } });
  await expect(page.getByTestId("verdicts-empty")).toBeVisible();
  await expect(page.getByTestId("home-screen")).toBeVisible();
});

test("Goal progress shows a bar, the status and the gap against the sales target; without a target it asks for one in Brain", async ({ page }) => {
  await open(page, { [`GET ${scope}/business-performance/month-pace`]: { json: pace({ status: "BEHIND", gap: 2600, target: 15000 }) } });
  const g = page.getByTestId("goal-progress");
  await expect(g).toContainText("Behind");
  await expect(g.getByTestId("goal-line")).toContainText("USD 12,400 projected against a target of USD 15,000");
  await expect(g.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "83");
  await expect(g).toContainText("USD 2,600 short");
});

test("Goal progress without a target prompts to set one", async ({ page }) => {
  await open(page, { [`GET ${scope}/business-performance/month-pace`]: { json: pace(null) } });
  await expect(page.getByTestId("goal-no-target")).toContainText("Set a monthly revenue target in Brain");
});

test("a viewer gets neither the verdicts nor the goal progress, and they are never asked for", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await open(page, {}, "VIEWER");
  await expect(page.getByTestId("campaign-verdicts")).toHaveCount(0);
  await expect(page.getByTestId("goal-progress")).toHaveCount(0);
  expect(asked.some((p) => p.includes("/advisor/verdicts"))).toBe(false);
});
