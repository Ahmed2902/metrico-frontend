import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, delivery, feed, line, money, statement } from "./helpers/home-live-fixture";

/* A store that has just been connected: nothing has been imported yet, so every money line is Unknown. No screen may show NaN, undefined, Infinity or a money 0 in its place. */
const scope = "/v1/stores/store_test_1";
const unknown = (over: Record<string, unknown> = {}) => line(null, over);
const emptyStatement = statement({
  orders: 0,
  revenue: { grossSales: unknown(), discounts: unknown(), refunds: unknown(), netRevenue: unknown(), shippingCharged: unknown() },
  costs: { cogs: unknown(), shippingCost: unknown(), paymentFees: unknown(), returnLoss: unknown(), otherCosts: unknown({ byCategory: {} }) },
  shippingProfitLoss: unknown(), contributionBeforeAds: unknown(),
  adSpend: { ...unknown(), byChannel: { META: unknown(), TIKTOK: unknown(), GOOGLE_ADS: unknown() } },
  contributionAfterAds: unknown(), fixedCosts: unknown(), oneOffExpenses: unknown(), netProfit: unknown(),
});
const emptyMoney = money({ orders: { total: 0, cancelled: 0, otherCurrency: 0, counted: 0 }, buckets: [], total: emptyStatement });

for (const path of ["/app/business", "/app/finance", "/app/finance?tab=entries", "/app/business?tab=delivery"]) {
  test(`a store with nothing imported yet shows Unknown, never a made-up number (${path})`, async ({ page }) => {
    await setupApproved(page, {
      "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
      [`GET ${scope}/business-performance/money`]: { json: emptyMoney }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
      [`GET ${scope}/findings`]: { json: feed([]) }, [`GET ${scope}/ads/overview`]: { json: ads([]) },
      [`GET ${scope}/setup`]: { json: { complete: false, outstanding: [], steps: [] } },
    } as never);
    await page.goto(path);
    await goLive(page);
    await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
    await page.waitForTimeout(2500);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/NaN|undefined|Infinity|\[object/);
    const rows = text.split("\n"); const hit = rows.flatMap((l, i) => (/\b(USD|EGP) 0(\.00)?\b/.test(l) ? [`${rows.slice(Math.max(0, i - 3), i).join(" | ")} => ${l}`] : []));
    expect(hit, hit.join(" // ")).toEqual([]);
  });
}
