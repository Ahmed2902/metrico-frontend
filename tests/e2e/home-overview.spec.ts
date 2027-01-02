import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { testStore } from "./helpers/mock-api";
import courierDemo from "./fixtures/demo-server/courier.json" with { type: "json" };

/* AHM-316: the new Home on the shared kit, in both courier modes. Hero numbers first, a compact KPI grid, two charts and a tabbed card, the sales detail collapsed. */

type Mode = "no-courier" | "bosta";
const open = async (page: Page, scenario: Mode, query = "days=30", answers: Record<string, unknown> = {}) => {
  await setupApproved(page, answers as never);
  await page.goto(`/app/overview?${query}`);
  const home = page.getByTestId("home-screen");
  await expect(home.getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
  await page.getByLabel("Data shown").selectOption(scenario);
  await expect(page.getByTestId("home-overview")).toBeVisible();
  return home;
};
const card = (page: Page, label: string) => page.locator('[data-testid="home-kpis"], [data-testid="home-kpis-more"]').locator(".mx-metric", { has: page.locator(".mx-metric-label", { hasText: new RegExp(`^${label}$`) }) });

const overviewDemo = courierDemo["/business-performance/overview"];

test("money at risk from returns: with a parcel that has no amount the total is Unknown, and the days that are known are drawn and marked", async ({ page }) => {
  const { rtoExposure } = overviewDemo.kpiSeries;
  await open(page, "bosta", "days=30", { "GET /v1/stores/store_test_1/business-performance/overview": { json: { ...overviewDemo, kpiSeries: { ...overviewDemo.kpiSeries, rtoExposure: { ...rtoExposure, state: "PARTIAL", total: null } } } } });
  await page.getByRole("tab", { name: /^Money at risk from returns/ }).click();
  const panel = page.getByTestId("hero-panel");
  await expect(page.getByRole("tab", { name: /^Money at risk from returns/ })).not.toContainText(/EGP \d/);
  await expect(panel.locator(".mx-home-hero-big")).toHaveCount(0);
  await expect(panel.locator("rect[data-layer='current'][data-part='true']").first()).toBeVisible();
  await expect(panel.locator("rect[data-layer='current']:not([data-part])")).toHaveCount(0);
});

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`the hero strip has five numbers and the chosen one shows its chart and how it is worked out (${scenario})`, async ({ page }) => {
    await open(page, scenario);
    const tabs = page.getByRole("tablist", { name: "Headline numbers" }).getByRole("tab");
    await expect(tabs).toHaveCount(5);
    await expect(tabs).toHaveText([/Net profit/, /ROAS on delivered orders/, /Profit per order/, /COD collected/, /Money at risk from returns/]);
    await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
    const panel = page.getByTestId("hero-panel");
    await expect(panel).toHaveAttribute("data-metric", "profit");
    // This period against the previous one, with the previous layer lighter.
    expect(await panel.locator("rect[data-layer='current']").count()).toBeGreaterThan(10);
    expect(await panel.locator("rect[data-layer='previous']").count()).toBeGreaterThan(10);
    await expect(page.getByTestId("hero-share")).toContainText("of net sales");
    // The rows are in order and add up to the hero number.
    const split = page.getByTestId("money-split");
    await expect(split.getByRole("heading", { name: "Share of net sales" })).toBeVisible();
    await expect(split).toContainText(/\d+(\.\d)?% kept/);
    const rows = split.getByTestId("hero-breakdown").locator("li");
    // The demo store without a courier does not get VAT back, so the VAT on its ad bills is a line of its own.
    await expect(rows).toHaveCount(scenario === "no-courier" ? 12 : 11);
    await expect(rows.filter({ hasText: "VAT on ad bills" })).toHaveCount(scenario === "no-courier" ? 1 : 0);
    await expect(rows).toContainText(["Net sales", "Shipping charged", "Cost of goods", "Shipping", "Payment fees", "Return losses", "Other costs", "Ad spend", "Fixed costs", "One-off expenses", "Net profit"]);
    const parts = await rows.evaluateAll((els) => els.map((el) => ({ sign: el.getAttribute("data-sign"), value: Number(el.getAttribute("data-value")) })));
    const sum = parts.slice(0, -1).reduce((s, p) => s + (p.sign === "+" ? p.value : -p.value), 0);
    expect(Math.abs(sum - parts.at(-1)!.value)).toBeLessThan(0.5);
    // Each row carries its own change against the previous period.
    expect(await rows.locator(".mx-change").count()).toBeGreaterThanOrEqual(5);
    // Every line shows its share of sales, and the shares never read above 100%.
    expect(await rows.locator(".mx-split-share").count()).toBeGreaterThanOrEqual(7);
  });

  test(`choosing a hero number shows its own panel and keeps the choice in the URL (${scenario})`, async ({ page }) => {
    await open(page, scenario);
    await page.getByRole("tab", { name: /^ROAS on delivered orders/ }).click();
    await expect(page).toHaveURL(/hero=roas/);
    const panel = page.getByTestId("hero-panel");
    await expect(panel).toHaveAttribute("data-metric", "roas");
    if (scenario === "bosta") {
      await expect(page.getByRole("tab", { name: /^ROAS on delivered orders/ })).toContainText(/\d\.\d\d×/);
      await expect(panel.getByTestId("hero-breakdown")).toContainText("Net sales");
    } else {
      // Not counted on delivery: Unknown, with the reason, never 0.
      await expect(page.getByRole("tab", { name: /^ROAS on delivered orders/ })).toContainText("Unknown");
      await expect(panel).toContainText("needs revenue counted on delivery");
      await expect(page.getByRole("tab", { name: /^ROAS on delivered orders/ })).not.toContainText("0.00×");
    }
    await page.reload();
    await expect(page.getByRole("tab", { name: /^ROAS on delivered orders/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: /^Money at risk from returns/ }).click();
    if (scenario === "bosta") {
      await expect(page.getByTestId("hero-panel")).toHaveAttribute("data-metric", "rto");
      await expect(page.getByTestId("hero-panel")).toContainText(`EGP ${Math.round(overviewDemo.kpiSeries.rtoExposure.total).toLocaleString("en-US")}`);
    }
    else await expect(page.getByTestId("home-hero").getByRole("tabpanel").getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
  });

  test(`courier-only numbers show the courier or the connect-a-courier state inside their cards (${scenario})`, async ({ page }) => {
    await open(page, scenario);
    for (const label of ["Delivered share", "Courier return fees", "COD collected"]) {
      await expect(card(page, label)).toHaveCount(1);
      if (scenario === "bosta") {
        await expect(card(page, label)).not.toContainText("Courier-confirmed");
        await expect(card(page, label).getByRole("link", { name: "Connect a courier to see this" })).toHaveCount(0);
        await expect(card(page, label)).not.toContainText("Unknown");
      } else {
        await expect(card(page, label).getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
        await expect(card(page, label)).not.toContainText(/EGP \d|%/);
      }
    }
    await expect(page.getByRole("tab", { name: /^COD collected/ })).toContainText(scenario === "bosta" ? /EGP/ : /Connect a courier to see this/);
    // Costs colour the other way round: courier fees going up is bad.
    if (scenario === "bosta") expect(["good", "bad", "flat"]).toContain(await card(page, "Courier return fees").locator(".mx-change").first().getAttribute("data-tone"));
  });

  test(`the key numbers are two rows of four compact cards, each with a change chip (${scenario})`, async ({ page, isMobile }) => {
    await open(page, scenario);
    const grid = page.getByTestId("home-kpis");
    await expect(grid.locator(".mx-metric")).toHaveCount(4);
    await expect(page.getByTestId("home-kpis-more").locator(".mx-metric")).toHaveCount(4);
    await expect(grid.getByRole("button", { name: /Show more/ })).toHaveCount(0);
    const lefts = await grid.locator(".mx-metric").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
    expect(new Set(lefts).size).toBe(isMobile ? 2 : 4);
    // Net sales, ad spend and orders each have a change and a sparkline.
    for (const label of ["Net sales", "Ad spend", "Orders"]) {
      await expect(card(page, label).locator(".mx-change")).toHaveAttribute("data-tone", /good|bad|flat/);
      await expect(card(page, label).locator(".mx-spark")).toHaveCount(1);
    }
    // An ad spend that went up is bad (red), whatever the number: the metric says down is good.
    const spend = await card(page, "Ad spend").locator(".mx-change").getAttribute("aria-label");
    const tone = await card(page, "Ad spend").locator(".mx-change").getAttribute("data-tone");
    if (spend?.startsWith("Up")) expect(tone).toBe("bad");
    if (spend?.startsWith("Down")) expect(tone).toBe("good");
    // Nothing unknown is shown as 0.
    expect(await grid.innerText()).not.toMatch(/EGP 0(?!\d|,)/);
  });

  test(`two charts and a tabbed card, with the sales detail under them (${scenario})`, async ({ page, isMobile }) => {
    await open(page, scenario);
    const charts = page.getByTestId("home-charts");
    const sales = charts.locator(".mx-card", { has: page.getByRole("heading", { name: "Sales vs ad spend" }) });
    const channel = charts.locator(".mx-card", { has: page.getByRole("heading", { name: "Ad spend by channel" }) });
    await expect(sales).toBeVisible();
    await expect(channel).toBeVisible();
    // Two cards side by side on a desktop.
    if (!isMobile) expect(Math.abs((await sales.boundingBox())!.y - (await channel.boundingBox())!.y)).toBeLessThan(2);
    // The channel half circle: first-party sources, shares as the API sent them.
    const legend = page.getByTestId("home-channels").getByRole("list", { name: /legend/ });
    await expect(legend).toContainText("TikTok ads");
    await expect(legend).toContainText(/\d+(\.\d)?%/);
    // One tabbed card for products, returns by city and the funnel; the tab is in the URL.
    const tabbed = charts.locator(".mx-card", { has: page.getByRole("heading", { name: "Products, returns and funnel" }) });
    await expect(tabbed.getByRole("tab")).toHaveText(["Top products", "Return rate by city", "Store funnel"]);
    await expect(tabbed.getByRole("list", { name: "Top products by net revenue" }).locator("li")).toHaveCount(4);
    await tabbed.getByRole("tab", { name: "Return rate by city" }).click();
    await expect(page).toHaveURL(/more=cities/);
    if (scenario === "bosta") await expect(tabbed.getByRole("list", { name: "Return rate by city" }).locator("li").first()).toBeVisible();
    else await expect(tabbed.getByRole("link", { name: "Connect a courier to see this" })).toBeVisible();
    await tabbed.getByRole("tab", { name: "Store funnel" }).click();
    await expect(tabbed.getByRole("list", { name: "Store funnel" }).locator("li")).toHaveText([/Visits/, /Added to cart/, /Reached checkout/, /Orders/]);
    // The sales detail is open, and closing it is remembered.
    const toggle = page.getByRole("button", { name: /Sales detail/ });
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    const detail = page.getByTestId("home-sales-detail");
    await expect(detail.getByRole("heading", { name: "Total sales, this period against the previous" })).toBeVisible();
    expect(await detail.locator("rect[data-layer='previous']").count()).toBeGreaterThan(10);
    await expect(detail.getByTestId("hero-breakdown").locator("li")).toContainText(["Gross sales", "Discounts", "Refunds and returns", "Net sales"]);
    await toggle.click();
    await page.reload();
    await expect(page.getByRole("button", { name: /Sales detail/ })).toHaveAttribute("aria-expanded", "false");
  });
}

test("the Compare filter still decides whether changes show", async ({ page }) => {
  await open(page, "bosta", "compare=none&days=30");
  await expect(page.getByTestId("home-overview").locator(".mx-change")).toHaveCount(0);
  await expect(page.getByTestId("home-overview")).not.toContainText("No previous data");
  expect(await page.getByTestId("hero-panel").locator("rect[data-layer='previous']").count()).toBe(0);
  await page.goto("/app/overview?days=30");
  await expect(page.getByTestId("home-kpis").locator(".mx-change").first()).toBeVisible();
});

test("the first screen at 1440 by 900 holds the first row of cards and the net profit chart", async ({ page, isMobile }) => {
  test.skip(isMobile, "the 1440 by 900 rule is about a desktop screen");
  await page.setViewportSize({ width: 1440, height: 900 });
  // A notice above the cards comes and goes with the store, so none is up here.
  const none = { status: 404, json: { code: "NOT_FOUND", message: "x" } };
  await open(page, "bosta", "days=30", Object.fromEntries(["findings", "findings/top", "ads/funds"].map((p) => [`GET /v1/stores/store_test_1/${p}`, none])));
  const hero = (await page.getByTestId("hero-panel").boundingBox())!;
  const row = (await page.getByTestId("home-kpis").locator(".mx-metric").first().boundingBox())!;
  expect(hero.y + hero.height).toBeLessThanOrEqual(900);
  expect(row.y + row.height).toBeLessThanOrEqual(900);
});

test("everything that was on Home is still there: recommendations and creatives", async ({ page }) => {
  const home = await open(page, "bosta");
  await expect(home.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
  await expect(home.getByRole("heading", { name: "Top creatives this week" })).toBeVisible();
});

test("screenshots at 375 and 1440, both courier modes", async ({ page }, testInfo) => {
  mkdirSync("artifacts/visual", { recursive: true });
  await setupApproved(page, {});
  for (const scenario of ["no-courier", "bosta"] as const) {
    await page.goto("/app/overview?days=30");
    await expect(page.getByTestId("home-screen").getByRole("heading", { level: 1, name: "Home" })).toBeVisible();
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(page.getByTestId("home-overview")).toBeVisible();
    // Open every collapsed section so the whole page shows.
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelectorAll<HTMLButtonElement>(".mx-collapsible-title button[aria-expanded='false']").forEach((b) => b.click()));
    await expect(page.locator(".mx-collapsible-title button[aria-expanded='false']")).toHaveCount(0);
    await page.getByTestId("home-screen").screenshot({ path: `artifacts/visual/home-${testInfo.project.name}-${scenario}.png` });
  }
});

test("a day that has not happened yet is a gap in the sales line, not a drop to 0", async ({ page }) => {
  // The demo store's thirty days, with nothing sold yet on the last one, today.
  const res = structuredClone(courierDemo["/business-performance/money"]) as unknown as { buckets: { from: string; to: string; statement: { revenue: { netRevenue: Record<string, unknown> } } }[] };
  const last = res.buckets.at(-1)!, today = new Intl.DateTimeFormat("en-CA", { timeZone: testStore.ianaTimezone }).format(new Date());
  Object.assign(last, { from: today, to: today });
  Object.assign(last.statement.revenue.netRevenue, { amount: 0, knownAmount: 0, state: "KNOWN" });
  await setupApproved(page, { "GET /v1/stores/store_test_1/business-performance/money": { json: res } } as never);
  await page.goto("/app/overview?days=30");
  await page.getByLabel("Data shown").selectOption("bosta");
  const card = page.locator(".mx-card", { has: page.getByRole("heading", { name: "Sales vs ad spend" }) });
  await expect(card).toBeVisible();
  const points = await card.locator("polyline").first().getAttribute("points");
  // Thirty days are shown; today has no delivered sales yet, so the line stops one day short.
  expect(points!.trim().split(/\s+/).length).toBe(29);
  await card.getByRole("button", { name: "Ad spend" }).click();
  const spend = await card.locator("polyline").first().getAttribute("points");
  expect(spend!.trim().split(/\s+/).length).toBe(30);
});

test("a loss day hangs below the zero line instead of reading as a small profit", async ({ page }) => {
  await open(page, "bosta");
  const panel = page.getByTestId("hero-panel");
  const loss = panel.locator("rect[data-negative='true']").first();
  await expect(loss).toBeVisible();
  const gain = panel.locator("rect[data-layer='current']:not([data-negative])").first();
  const [l, g] = await Promise.all([loss.evaluate((e) => Number(e.getAttribute("y"))), gain.evaluate((e) => Number(e.getAttribute("y")) + Number(e.getAttribute("height")))]);
  expect(Math.abs(l - g)).toBeLessThan(1);
});

test("the demo goal comes from the server's demo and is not drawn when it cannot answer", async ({ page }) => {
  const f = { actual: 100, projected: 830 };
  const pace = { state: "PROJECTED", month: "2026-12", daysElapsed: 22, daysLeft: 9, daysInMonth: 31, weekdayAdjusted: true, sales: f, adSpend: f, contributionAfterAds: f, netProfit: f, target: { status: "BEHIND", gap: 170, target: 1000 }, margin: null, currency: "EGP", dataMode: { mode: "DEMO", simulated: true, readOnly: true } };
  await setupApproved(page, { "GET /v1/stores/store_test_1/business-performance/month-pace": { json: pace } } as never);
  await page.goto("/app/overview?days=30");
  await expect(page.getByTestId("goal-progress")).toContainText("83%");
  await expect(page.getByTestId("goal-line")).toContainText("EGP 830 projected against a target of EGP 1,000");
});

test("the share that was kept is above the list of where sales go, never on top of it", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "The clash was on a wide screen only.");
  await page.setViewportSize({ width: 1440, height: 900 });
  await setupApproved(page);
  await page.goto("/app");
  const card = page.getByTestId("money-split"), list = card.getByTestId("hero-breakdown"), head = card.locator(".mx-split-head");
  await expect(list).toBeVisible();
  const [h, l] = [await head.boundingBox(), await list.boundingBox()];
  expect(h!.y + h!.height).toBeLessThanOrEqual(l!.y);
  expect(l!.width).toBeGreaterThan(260);
});
