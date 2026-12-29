import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const stages = (over: Record<string, number> = {}) => ({ sessions: 200, productViewSessions: 120, addToCartSessions: 30, cartViewSessions: 20, checkoutStartedSessions: 12, checkoutCompletedSessions: 8, purchaseSessions: 6, ...over });
const rates = (over: Record<string, number | null> = {}) => ({ viewToCart: 0.25, cartToCheckout: 0.4, checkoutToPurchase: 0.5, sessionToPurchase: 0.03, checkoutDropOff: 0.5, ...over });
const meta = { key: "meta_paid", label: "Meta ads", channel: "meta", provider: "META", paid: true };
const direct = { key: "direct", label: "Direct", channel: "direct", provider: null, paid: false };
const funnel = (over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05", timezone: "America/New_York", days: 7 },
  totals: { ...stages(), rates: rates() },
  byDay: ["2026-12-03", "2026-12-04", "2026-12-05"].map((date, i) => ({ date, ...stages({ sessions: 60 + i }), rates: rates() })),
  bySource: [{ ...meta, ...stages({ sessions: 80, purchaseSessions: 4 }), rates: rates({ sessionToPurchase: 0.05 }) }, { ...direct, ...stages({ sessions: 120, purchaseSessions: 2 }), rates: rates({ sessionToPurchase: null }) }],
  byDevice: { state: "NOT_CAPTURED", reason: "The pixel does not record the device yet." },
  purchases: { shopifyOrders: 10, ordersWithSession: 6, ordersWithoutSession: 4, funnelPurchases: 6, boundaryDifference: 0, coverage: 0.6, explanation: "4 orders had no storefront session: placed by phone, in POS or before the pixel was installed." },
  notes: ["Sessions are what the Metrico Pixel observed."], ...over,
});
const session = (id: string, over: Record<string, unknown> = {}) => ({
  id, startedAt: "2026-12-05T14:00:00.000Z", endedAt: "2026-12-05T14:05:00.000Z", durationSeconds: 300, source: meta, landingPath: "/products/mug", referrerHost: "l.facebook.com",
  device: { state: "NOT_CAPTURED", reason: "The pixel does not record the device yet." },
  counts: { events: 14, pageViews: 6, productViews: 3, collectionViews: 1, searches: 0, addToCart: 1, cartViews: 1, checkoutSteps: 2 },
  stages: { productView: true, addToCart: true, checkoutStarted: true, checkoutCompleted: true }, purchase: { linked: true, orderId: "11111111-2222-3333-4444-555555555555" },
  touchCount: 2, dataQualityFlags: ["MISSING_REFERRER"], ...over,
});
const detail = (id: string) => ({
  ...session(id), contractVersion: "1",
  touches: [{ ordinal: 1, at: "2026-12-05T14:00:00.000Z", source: meta, basis: "CLICK_ID", utm: { source: "facebook", medium: "paid", campaign: "spring" }, landingPath: "/products/mug", referrerHost: null, clickIdKinds: ["META"], campaignExternalId: "c1", adGroupExternalId: null, adExternalId: "a9" }],
  timeline: [{ event: "PRODUCT_VIEWED", at: "2026-12-05T14:00:10.000Z", path: "/products/mug", productExternalId: "p1", collectionExternalId: null, quantity: null }, { event: "ADD_TO_CART", at: "2026-12-05T14:01:00.000Z", path: null, productExternalId: "p1", collectionExternalId: null, quantity: 2 }],
  notes: ["Anonymous."],
});
const sessions = (page: number, total = 45) => ({ contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05" }, items: [session(`aaaaaaaa-0000-0000-0000-00000000000${page}`)], pagination: { page, limit: 20, total }, notes: [] });
const attribution = (paths: unknown) => ({
  contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05", timezone: "America/New_York" }, currency: "EGP",
  firstParty: { label: "First-party attribution (Metrico Pixel)", model: { name: "Last non-direct touch", note: "A visit before the order, within the window." }, orders: 10, ordersWithEvidence: 6, coverage: 0.6, states: { attributed: 4, directOnly: 1, noTouches: 1, noEvidence: 4 }, sources: [{ ...meta, orders: 4, revenue: 8000, share: 0.4 }, { ...direct, orders: 1, revenue: 900, share: 0.1 }], paths },
  platformReported: { label: "Reported by the ad platforms", note: "Each platform counts on its own rules. Not added to your revenue.", channels: [
    { provider: "META", displayLabel: "Meta", connected: true, providerReported: { purchases: 9, purchaseValue: 15000, roas: 3.1, clicks: 400, impressions: 20000, ctr: 0.02, cpc: null, label: "Meta says", note: "Platform number." }, firstPartyCredited: { label: "Credited by Metrico", state: "PARTIAL", orders: 4, revenue: 8000 } },
    { provider: "GOOGLE_ADS", displayLabel: "Google Ads", connected: false, providerReported: { purchases: null, purchaseValue: null, roas: null, clicks: null, impressions: null, ctr: null, cpc: null, label: "Google says", note: "Not connected." }, firstPartyCredited: { label: "Credited by Metrico", state: "UNKNOWN", orders: null, revenue: null } },
  ] },
  notes: ["Platform-reported and first-party numbers are never summed."],
});
const AVAILABLE = { state: "AVAILABLE", items: [{ path: "Meta ads → Direct", steps: ["Meta ads", "Direct"], orders: 2, revenue: 3000 }] };

async function open(page: Page, overrides: Record<string, unknown> = {}, tab = "funnel") {
  await setupApproved(page, {
    [`GET ${scope}/tracking/funnel`]: { json: funnel() },
    [`GET ${scope}/tracking/sessions`]: (r: { url(): string }) => ({ json: sessions(Number(new URL(r.url()).searchParams.get("page") ?? 1)) }),
    [`GET ${scope}/tracking/attribution`]: { json: attribution(AVAILABLE) },
    ...overrides,
  } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto(`/app/tracking?tab=${tab}`);
}

test("the funnel shows steps, rates, the Shopify reconciliation and a device that is not captured", async ({ page }) => {
  await open(page);
  const live = page.getByTestId("storefront-live");
  await expect(live).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(live.getByRole("list", { name: /Storefront funnel/ })).toContainText("Started checkout");
  await expect(page.getByTestId("funnel-rates")).toContainText("25%");
  await expect(page.getByTestId("orders-without-session")).toHaveText("4");
  await expect(page.getByTestId("funnel-explanation")).toContainText("placed by phone");
  await expect(page.getByTestId("device-not-captured")).toContainText("Not captured");
  await expect(page.getByTestId("device-not-captured")).toContainText("does not record the device");
  // A null rate is Unknown, never 0%.
  const direct = live.getByRole("table", { name: "Storefront funnel by source" }).getByRole("row", { name: /Direct/ });
  await expect(direct).toContainText("Unknown");
});

test("sessions page through the server and a session opens in a drawer with every field", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/tracking/sessions`]: (r: { url(): string }) => { urls.push(r.url()); return { json: sessions(Number(new URL(r.url()).searchParams.get("page") ?? 1)) }; }, [`GET ${scope}/tracking/sessions/aaaaaaaa-0000-0000-0000-000000000001`]: { json: detail("aaaaaaaa-0000-0000-0000-000000000001") } });
  await expect(page.getByTestId("sessions-pager")).toContainText("45 sessions · page 1 of 3");
  await page.getByTestId("sessions-pager").getByRole("button", { name: "Next" }).click();
  await expect.poll(() => urls.some((u) => u.includes("page=2"))).toBe(true);
  await page.getByTestId("sessions-pager").getByRole("button", { name: "Previous" }).click();
  await page.getByLabel("Session source").selectOption("meta");
  await expect.poll(() => urls.some((u) => u.includes("channel=meta"))).toBe(true);
  await page.getByLabel("Linked to an order").check();
  await expect.poll(() => urls.some((u) => u.includes("purchased=true"))).toBe(true);
  await page.getByRole("button", { name: "aaaaaaaa" }).click();
  const drawer = page.getByTestId("session-drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("aaaaaaaa-0000-0000-0000-000000000001");
  await expect(drawer).toContainText("Time on site");
  await expect(drawer).toContainText("5 min");
  await expect(drawer).toContainText("Collection views");
  await expect(drawer).toContainText("Missing referrer");
  const touches = drawer.getByTestId("session-touches");
  await expect(touches.getByRole("list", { name: "Ad match" }).locator("li", { hasText: "Click ids seen" })).toContainText("META");
  await expect(touches).toContainText("Click id kinds only, never the value");
  await expect(touches.getByRole("list", { name: "Ad match" }).locator("li", { hasText: /^Ad\s*a9/ })).toBeVisible();
  // The journey says how far the session got as steps.
  await expect(drawer.getByRole("list", { name: "How far this session got" }).locator("li")).toHaveCount(5);
  await expect(drawer.getByTestId("session-hero")).toBeVisible();
  await expect(drawer.getByTestId("session-timeline")).toContainText("quantity 2");
  await expect(drawer.getByRole("link", { name: "Open the order" })).toHaveAttribute("href", /orderId=11111111/);
  await expect(drawer).toContainText("Not captured");
  await expect(page).toHaveURL(/sessionId=aaaaaaaa/);
});

test("the attribution tab keeps first-party and platform-reported apart and never fills a gap with 0", async ({ page }) => {
  await open(page, {}, "attribution");
  await expect(page.getByTestId("attribution-live")).toBeVisible();
  await expect(page.getByTestId("attribution-coverage")).toHaveText("60%");
  await expect(page.getByTestId("attribution-states").locator("li", { hasText: "Direct only" })).toContainText("1");
  await expect(page.getByTestId("attribution-live")).toContainText("Meta ads → Direct");
  const metaCard = page.getByTestId("platform-META");
  await expect(metaCard).toContainText("Meta says");
  await expect(metaCard).toContainText("At least 4");
  await expect(metaCard.locator("div", { has: page.getByText("CPC", { exact: true }) }).first()).toContainText("Unknown");
  const google = page.getByTestId("platform-GOOGLE_ADS");
  await expect(google).toContainText("Connect it to see what it reports.");
  await expect(page.getByTestId("platform-reported")).toContainText("Google Ads");
  await expect(page.getByTestId("platform-reported")).toContainText("Not connected");
});

test("paths that need a plan show an upgrade state, not an empty table", async ({ page }) => {
  await open(page, { [`GET ${scope}/tracking/attribution`]: { json: attribution({ state: "PLAN_REQUIRED", entitlement: "attribution.paths", requiredPlan: "Pro", items: null }) } }, "attribution");
  await expect(page.getByTestId("paths-plan-required")).toContainText("need the Pro plan");
  await expect(page.getByTestId("attribution-live")).toContainText("Meta ads");
});

test("a failed funnel load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/tracking/funnel`]: () => (fail ? { status: 500, json: { message: "Could not read the funnel", code: "INTERNAL" } } : { json: funnel() }) });
  await expect(page.getByText("Could not load the storefront funnel")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("funnel-reconciliation")).toBeVisible();
});

const devices = (over: Record<string, unknown> = {}) => ({
  window: {}, devices: [
    { deviceClass: "MOBILE", sessions: 120, linkedPurchaseSessions: 4 }, { deviceClass: "TABLET", sessions: 10, linkedPurchaseSessions: 0 },
    { deviceClass: "DESKTOP", sessions: 60, linkedPurchaseSessions: 2 }, { deviceClass: "UNKNOWN", sessions: 0, linkedPurchaseSessions: 0 },
  ], notCaptured: { sessions: 0, linkedPurchaseSessions: 0 }, totalSessions: 190, methodology: { source: "x", deviceClass: "x", linkedPurchaseSessions: "x" }, ...over,
});

test("with the device route, sessions by device are shown with the server's numbers, and no rate is invented", async ({ page }) => {
  await open(page, { [`GET ${scope}/pixel/analytics/devices`]: { json: devices() } });
  const card = page.getByTestId("device-breakdown");
  await expect(card).toBeVisible();
  await expect(page.getByTestId("device-not-captured")).toHaveCount(0);
  const table = card.getByRole("table", { name: "Sessions by device" });
  await expect(table.getByRole("row", { name: /Mobile/ })).toContainText("120");
  await expect(table.getByRole("row", { name: /Desktop/ })).toContainText("60");
  await expect(table).not.toContainText("Unknown device");
  await expect(table).not.toContainText("Not captured");
  await expect(table).not.toContainText("%");
});

test("sessions from before capture began are their own Not captured row, outside the chart and never an Unknown device", async ({ page }) => {
  await open(page, { [`GET ${scope}/pixel/analytics/devices`]: { json: devices({ notCaptured: { sessions: 40, linkedPurchaseSessions: 5 }, totalSessions: 230 }) } });
  const card = page.getByTestId("device-breakdown");
  await expect(card.getByRole("table", { name: "Sessions by device" }).getByRole("row", { name: /Not captured/ })).toContainText("40");
  await expect(card.getByTestId("device-not-captured-note")).toContainText("before device capture began");
  await expect(card.getByRole("img", { name: /Sessions by device: Mobile 120, Tablet 10, Desktop 60$/ })).toBeVisible();
});

test("right after capture starts, every session is Not captured: it says so and shows no zero devices", async ({ page }) => {
  await open(page, { [`GET ${scope}/pixel/analytics/devices`]: { json: devices({ devices: ["MOBILE", "TABLET", "DESKTOP", "UNKNOWN"].map((deviceClass) => ({ deviceClass, sessions: 0, linkedPurchaseSessions: 0 })), notCaptured: { sessions: 190, linkedPurchaseSessions: 6 }, totalSessions: 190 }) } });
  const card = page.getByTestId("device-breakdown");
  await expect(card).toContainText("Not captured yet. Device data starts with new visits.");
  await expect(card).toContainText("190 sessions in this period are from before it began.");
  await expect(card.getByRole("table")).toHaveCount(0);
});

test("an Unknown device row appears only when there are sessions the browser did not identify", async ({ page }) => {
  await open(page, { [`GET ${scope}/pixel/analytics/devices`]: { json: devices({ devices: [{ deviceClass: "MOBILE", sessions: 100, linkedPurchaseSessions: 1 }, { deviceClass: "TABLET", sessions: 0, linkedPurchaseSessions: 0 }, { deviceClass: "DESKTOP", sessions: 50, linkedPurchaseSessions: 1 }, { deviceClass: "UNKNOWN", sessions: 7, linkedPurchaseSessions: 0 }] }) } });
  await expect(page.getByTestId("device-breakdown").getByRole("table", { name: "Sessions by device" }).getByRole("row", { name: /Unknown device/ })).toContainText("7");
});

test("a server that answers the device route with an error keeps the funnel and the Not captured card", async ({ page }) => {
  await open(page, { [`GET ${scope}/pixel/analytics/devices`]: { status: 500, json: { error: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } } });
  await expect(page.getByTestId("storefront-live")).toBeVisible();
  await expect(page.getByTestId("device-not-captured")).toContainText("Not captured");
  await expect(page.getByTestId("device-breakdown")).toHaveCount(0);
});

test("the real funnel tab opens with the same Visit to order board as the sample data", async ({ page }) => {
  const cell = { count: 10, shareOfVisits: 0.1 };
  await open(page, {
    [`GET ${scope}/tracking/funnel/leaks`]: { json: { leaks: [], hiddenForTooFewVisits: 0, unfinishedCheckouts: { count: 4, previousCount: null, aov: null, estimatedRevenue: null }, channels: [{ label: "Meta", sessions: 100, addToCart: cell, checkout: cell, ordered: cell }] } },
    [`GET ${scope}/delivery/overview`]: { json: { range: { from: "2026-11-29", to: "2026-12-05", timezone: "UTC" }, courierMode: "none", shopify: {}, courier: { outcomes: null } } },
  });
  await expect(page.getByTestId("funnel-board")).toBeVisible();
  await expect(page.getByTestId("funnel-hero")).toContainText("of visits end in an order");
  // The server's channel percentages are shares of all visits, and the card says so.
  await expect(page.getByTestId("funnel-board")).toContainText("Each step is a share of all visits.");
  await expect(page.getByTestId("funnel-board")).not.toContainText("share of the step before it");
  await expect(page.getByTestId("funnel-steps")).toBeVisible();
});

test("when the server records the device, the funnel has a By device table and each session shows its device", async ({ page }) => {
  const mobile = { key: "MOBILE", label: "Mobile", ...stages({ sessions: 80 }), rates: rates() };
  const tablet = { key: "TABLET", label: "Tablet", ...stages({ sessions: 5 }), rates: { viewToCart: null, cartToCheckout: null, checkoutToPurchase: null, sessionToPurchase: null, checkoutDropOff: null } };
  await open(page, {
    [`GET ${scope}/tracking/funnel`]: { json: funnel({ byDevice: { state: "CAPTURED", items: [mobile, tablet], notCaptured: 3, minSessions: 20 } }) },
    [`GET ${scope}/tracking/sessions`]: { json: { ...sessions(1), items: [session("aaaaaaaa-0000-0000-0000-000000000001", { device: { state: "CAPTURED", class: "MOBILE" } })] } },
  });
  const card = page.getByRole("table", { name: "Storefront funnel by device" });
  await expect(card).toContainText("Mobile");
  await expect(card).toContainText("Tablet");
  await expect(page.getByText("A device with fewer than 20 sessions has no rates.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Sessions" })).toContainText("Mobile");
});
