import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* Money > ad spend by channel with a status row per platform. Spend is the server's; Not connected is never 0. */
const scope = "/v1/stores/store_test_1";
const line = (amount: number | null, over: Record<string, unknown> = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? "UNKNOWN" : "KNOWN", coverage: null, sources: [], notes: [], ...over });
type Channels = Record<"META" | "TIKTOK" | "GOOGLE_ADS", ReturnType<typeof line>>;
const statement = (ch: Channels, total: ReturnType<typeof line>) => ({
  orders: 40,
  revenue: { grossSales: line(10000), discounts: line(500), refunds: line(300), netRevenue: line(9200), shippingCharged: line(600) },
  costs: { cogs: line(3000), shippingCost: line(700), paymentFees: line(200), returnLoss: line(0), otherCosts: line(0, { byCategory: {} }) },
  shippingProfitLoss: line(-100), contributionBeforeAds: line(4000), adSpend: { ...total, byChannel: ch }, contributionAfterAds: line(2800), fixedCosts: line(900), oneOffExpenses: line(0), netProfit: line(1900),
});
const body = (ch: Channels, total: ReturnType<typeof line>, quality: unknown[] = []) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "America/New_York" }, groupBy: "week", currency: "USD",
  courier: { connected: false, mode: "NO_COURIER", refusedOrderLosses: { state: "UNKNOWN", message: "Connect a courier to see this." } },
  orders: { total: 40, cancelled: 0, otherCurrency: 0, counted: 40 },
  buckets: [{ from: "2026-11-02", to: "2026-11-08", statement: statement(ch, total) }, { from: "2026-11-09", to: "2026-11-15", statement: statement({ ...ch, META: line(ch.META.amount === null ? null : 100, { knownAmount: ch.META.amount === null ? 0 : 100 }) }, total) }],
  total: statement(ch, total), comparison: null, dataQuality: quality,
});
const integ = (provider: string, over: Record<string, unknown> = {}) => ({ provider, connectionStatus: "ACTIVE", freshness: "FRESH", lastSuccessAt: "2026-12-05T08:00:00Z", suppressRecommendations: false, bytesToday: 0, alerts: [], ...over });
const health = (integrations: unknown[]) => ({ day: "2026-12-05", integrations, supabase: { status: "UNKNOWN", databaseBytes: null, storageBytes: null, egressBytes: null, reason: "x" }, alertCount: 0 });

async function open(page: Page, res: unknown, syncHealth: unknown | (() => { status: number; json: unknown })) {
  await setupApproved(page, {
    [`GET ${scope}/business-performance/money`]: { json: res },
    [`GET ${scope}/sync-health`]: typeof syncHealth === "function" ? (syncHealth as never) : { json: syncHealth },
  } as never);
  await page.goto("/app/money");
  await goLive(page);
  await expect(page.getByTestId("money-channels")).toBeVisible();
  return page.getByTestId("money-channels");
}

test("each channel shows its spend and a status; the total is the statement's own", async ({ page }) => {
  const box = await open(page, body({ META: line(800), TIKTOK: line(400), GOOGLE_ADS: line(150) }, line(1350)), health([integ("SHOPIFY"), integ("META"), integ("TIKTOK"), integ("GOOGLE_ADS")]));
  for (const p of ["META", "TIKTOK", "GOOGLE_ADS"]) await expect(box.locator(`[data-provider="${p}"][data-state]`)).toHaveAttribute("data-state", "CONNECTED");
  await expect(box.getByTestId("channel-amount-META")).toHaveText("USD 800");
  await expect(box.getByTestId("channel-amount-TIKTOK")).toHaveText("USD 400");
  await expect(box.getByTestId("channel-amount-GOOGLE_ADS")).toHaveText("USD 150");
  await expect(box.locator(".mx-kpi", { hasText: "Ad spend" })).toContainText("USD 1,350");
  await expect(box.getByTestId("platform-status").locator("[data-provider='GOOGLE_ADS']")).toContainText("Google Ads");
  await expect(box.getByTestId("platform-status").locator("[data-provider='META']")).toContainText("Meta data can be limited");
  // Next to revenue, by period.
  const period = box.getByTestId("channel-periods").locator('tr[data-period="2026-11-09"]');
  await expect(period).toContainText("Week of 2026-11-09");
  await expect(period).toContainText("USD 9,200");
  await expect(period.locator('[data-provider="META"]')).toHaveText("USD 100");
  // No return on ad spend anywhere in this block.
  await expect(box).not.toContainText(/roas|return on ad spend/i);
});

test("a platform that is not connected says Not connected and is never 0; with none connected there is no spend to total", async ({ page }) => {
  const box = await open(page, body({ META: line(0), TIKTOK: line(0), GOOGLE_ADS: line(0) }, line(0, { notes: ["NO_AD_CHANNEL_CONNECTED"] })), health([integ("SHOPIFY")]));
  for (const p of ["META", "TIKTOK", "GOOGLE_ADS"]) {
    const li = box.locator(`li[data-provider="${p}"]`);
    await expect(li).toHaveAttribute("data-state", "NOT_CONNECTED");
    await expect(li.getByTestId(`channel-amount-${p}`)).toHaveText("Not connected");
    await expect(li.getByRole("link", { name: "Open Integrations" })).toHaveAttribute("href", "/app/integrations");
  }
  await expect(box.locator(".mx-kpi", { hasText: "Ad spend" })).toContainText("Unknown");
  await expect(box.locator(".mx-kpi", { hasText: "Ad spend" })).toContainText("No ad channel is connected");
  await expect(box.getByTestId("channel-periods").locator("tbody tr").first()).toContainText("Not connected");
  await expect(box.getByText("USD 0")).toHaveCount(0);
});

test("stale, partial, never-synced and a connection that needs renewing each read differently", async ({ page }) => {
  const box = await open(page, body({ META: line(800), TIKTOK: line(null, { state: "PARTIAL", knownAmount: 250, notes: ["1 ad account could not be converted to the store currency"] }), GOOGLE_ADS: line(null) }, line(null, { state: "PARTIAL", knownAmount: 1050 })),
    health([integ("SHOPIFY"), integ("META", { freshness: "STALE", alerts: ["STALE"] }), integ("TIKTOK"), integ("GOOGLE_ADS", { freshness: "NEVER_SYNCED", lastSuccessAt: null, alerts: ["NEVER_SYNCED"] })]));
  const status = box.getByTestId("platform-status");
  await expect(status.locator("[data-provider='META']")).toHaveAttribute("data-state", "STALE");
  await expect(status.locator("[data-provider='META']")).toContainText("more than 26 hours old");
  await expect(status.locator("[data-provider='META']").getByTestId("channel-amount-META")).toHaveText("USD 800");
  await expect(status.locator("[data-provider='TIKTOK']")).toHaveAttribute("data-state", "PARTIAL");
  await expect(status.locator("[data-provider='TIKTOK']").getByTestId("channel-amount-TIKTOK")).toHaveText("At least USD 250");
  await expect(status.locator("[data-provider='TIKTOK']")).toContainText("could not be converted to the store currency");
  await expect(status.locator("[data-provider='GOOGLE_ADS']")).toHaveAttribute("data-state", "UNKNOWN");
  await expect(status.locator("[data-provider='GOOGLE_ADS']").getByTestId("channel-amount-GOOGLE_ADS")).toHaveText("Unknown");
  await expect(status.locator("[data-provider='GOOGLE_ADS']")).toContainText("has not been read yet");
  await expect(box.locator(".mx-kpi", { hasText: "Ad spend" })).toContainText("At least USD 1,050");
});

test("a paused sync is Partial, a renewed-needed connection is Not connected, and a plan that reads one channel is Unsupported", async ({ page }) => {
  const box = await open(page, body({ META: line(800), TIKTOK: line(null), GOOGLE_ADS: line(0) }, line(null, { state: "PARTIAL", knownAmount: 800 }), [{ code: "AD_SPEND_UNAVAILABLE", severity: "WARNING", message: "choose a channel" }]),
    health([integ("SHOPIFY"), integ("META", { alerts: ["BUDGET_PAUSED"] }), integ("TIKTOK"), integ("GOOGLE_ADS", { connectionStatus: "REAUTH_REQUIRED", alerts: ["NOT_ACTIVE"] })]));
  const status = box.getByTestId("platform-status");
  await expect(status.locator("[data-provider='META']")).toHaveAttribute("data-state", "PARTIAL");
  await expect(status.locator("[data-provider='META']")).toContainText("data budget");
  await expect(status.locator("[data-provider='TIKTOK']")).toHaveAttribute("data-state", "UNSUPPORTED");
  await expect(status.locator("[data-provider='TIKTOK']").getByTestId("channel-amount-TIKTOK")).toHaveText("Unknown");
  await expect(status.locator("[data-provider='GOOGLE_ADS']")).toHaveAttribute("data-state", "NOT_CONNECTED");
  await expect(status.locator("[data-provider='GOOGLE_ADS']")).toContainText("needs to be renewed");
});

test("when sync health cannot be read the spend still shows and every platform is Unknown, never Connected", async ({ page }) => {
  const box = await open(page, body({ META: line(800), TIKTOK: line(400), GOOGLE_ADS: line(0) }, line(1200)), () => ({ status: 500, json: { message: "no", code: "INTERNAL" } }));
  for (const p of ["META", "TIKTOK", "GOOGLE_ADS"]) await expect(box.locator(`li[data-provider="${p}"]`)).toHaveAttribute("data-state", "UNKNOWN");
  await expect(box.getByTestId("channel-amount-META")).toHaveText("USD 800");
  await expect(box.locator("li[data-provider='META']")).toContainText("Sync health could not be read");
});

test("the statement's own connection field decides Not connected from no spend, even when sync health cannot be read", async ({ page }) => {
  const withConn = (c: Record<string, string>, ch: Channels) => Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, { ...v, connection: c[k] }])) as unknown as Channels;
  const ch = withConn({ META: "CONNECTED", TIKTOK: "NOT_CONNECTED", GOOGLE_ADS: "UNKNOWN" }, { META: line(0, { notes: ["No spend rows in this period"] }), TIKTOK: line(0, { notes: ["No spend rows in this period"] }), GOOGLE_ADS: line(null) });
  const box = await open(page, body(ch, line(0)), () => ({ status: 500, json: { message: "no", code: "INTERNAL" } }));
  const status = box.getByTestId("platform-status");
  // Connected and nothing spent is a real zero with its note; not connected is never a zero.
  await expect(status.locator("[data-provider='META']")).toHaveAttribute("data-state", "UNKNOWN");
  await expect(status.locator("[data-provider='TIKTOK']")).toHaveAttribute("data-state", "NOT_CONNECTED");
  await expect(status.locator("[data-provider='TIKTOK']").getByTestId("channel-amount-TIKTOK")).toHaveText("Not connected");
  await expect(status.locator("[data-provider='GOOGLE_ADS']")).toHaveAttribute("data-state", "UNKNOWN");
});

test("a connected channel with no spend reads as no spend, next to a channel that is not connected", async ({ page }) => {
  const ch = { META: { ...line(0, { notes: ["No spend rows in this period"] }), connection: "CONNECTED" }, TIKTOK: { ...line(0, { notes: ["No spend rows in this period"] }), connection: "NOT_CONNECTED" }, GOOGLE_ADS: { ...line(0), connection: "NOT_CONNECTED" } } as unknown as Channels;
  const box = await open(page, body(ch, line(0)), health([integ("SHOPIFY"), integ("META")]));
  const status = box.getByTestId("platform-status");
  await expect(status.locator("[data-provider='META']").getByTestId("channel-amount-META")).toHaveText("USD 0");
  await expect(status.locator("[data-provider='META']")).toContainText("No spend rows in this period");
  await expect(status.locator("[data-provider='TIKTOK']").getByTestId("channel-amount-TIKTOK")).toHaveText("Not connected");
});
