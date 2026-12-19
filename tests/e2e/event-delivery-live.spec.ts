import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const cell = (over: Record<string, unknown> = {}) => ({ accepted: 0, failed: 0, failedByReason: {}, inFlight: 0, skipped: 0, skippedByReason: {}, late: 0, overdue: 0, finished: 0, acceptanceRate: null, failureRate: null, deduplicated: { state: "UNKNOWN", count: null, reason: "Metrico sends each event once per destination and no platform reports a duplicate count back." }, ...over });
const gap = (over: Record<string, unknown> = {}) => ({ state: "KNOWN", shopifyOrders: 100, accepted: 70, waiting: 5, failed: 8, excluded: 12, notQueued: 5, gapRate: 0.3, unexplainedGapRate: 0.13, basis: "Non-test, non-cancelled Shopify orders from this installation. Acceptance is not ad attribution.", ...over });
const labels = { META: ["Meta", false], TIKTOK: ["TikTok", false], GOOGLE_ADS: ["Google Ads", true] } as const;
const provider = (key: "META" | "TIKTOK" | "GOOGLE_ADS", over: Record<string, unknown> = {}) => ({
  provider: key, label: labels[key][0], displayLabel: key === "GOOGLE_ADS" ? "Google Ads" : labels[key][0], beta: labels[key][1],
  state: "LIVE", activeDestinations: 1, capabilities: { purchaseEvents: true, funnelEvents: [], platformMatchQuality: false, platformDeduplicationCount: false },
  purchases: cell({ accepted: 70, failed: 8, failedByReason: { CONNECTION_REAUTH_REQUIRED: 5, UNSPECIFIED: 3 }, inFlight: 5, skipped: 12, skippedByReason: { CONSENT_DENIED: 12 }, late: 4, overdue: 1, finished: 78, acceptanceRate: 0.8974, failureRate: 0.1026 }),
  purchaseGap: gap(),
  match: { label: "Identifiers sent with delivered events", note: "The share of delivered events that carried each kind of identifier. This is what Metrico sent, not the platform’s own match quality, which Metrico does not read.", state: "KNOWN", measured: 70, coverage: { clickId: 0.4, browserId: 0.9, email: 0.75, phone: null, externalId: 1, userAgent: 1, ip: 1 } },
  events: [{ eventName: "PURCHASE", supported: true, ...cell({ accepted: 70, failed: 8, finished: 78, acceptanceRate: 0.8974 }) }, { eventName: "PAGE_VIEW", supported: false, ...cell() }],
  series: ["2026-12-03", "2026-12-04", "2026-12-05"].map((date, i) => ({ date, eventName: "PURCHASE", ...cell({ accepted: 20 + i, failed: i }) })),
  alerts: ["CREDENTIAL_RECONNECT_REQUIRED", "DELIVERY_FAILURE_RATE"], ...over,
});
const response = (providers: unknown[], over: Record<string, unknown> = {}) => ({
  contractVersion: "1", range: { from: "2026-11-29", to: "2026-12-05", timezone: "America/New_York", days: 7 }, lateAfterHours: 24, providers,
  previous: { range: { from: "2026-11-22", to: "2026-11-28" }, providers: [{ provider: "META", purchases: cell({ accepted: 100 }), purchaseGap: gap() }] },
  notes: ["Counts are Metrico’s delivery records. A platform accepting an event is not proof it matched a person or credited an ad."], ...over,
});

async function openTracking(page: Page, answer: (url: URL) => { status?: number; json: unknown }, urls: string[] = []) {
  await setupApproved(page, { [`GET ${scope}/event-delivery`]: (request) => { urls.push(request.url()); return answer(new URL(request.url())); } });
  await page.goto("/app/tracking");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("event-delivery-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("delivery health says delivery is not attribution and shows counts, rates, reasons and the comparison", async ({ page }) => {
  const urls: string[] = [];
  await openTracking(page, () => ({ json: response([provider("META")]) }), urls);
  expect(urls[0]).toContain("compare=true");
  await expect(page.getByTestId("delivery-not-attribution")).toContainText("Delivery is not attribution.");
  const meta = page.getByTestId("delivery-META");
  await expect(meta.getByTestId("purchases-META")).toContainText("70");
  await expect(meta.getByTestId("acceptance-META")).toHaveText("89.7%");
  await expect(meta.getByTestId("failure-META")).toHaveText("10.3%");
  await expect(meta.getByTestId("failed-reasons-META")).toContainText("Connection reauth required 5");
  await expect(meta.getByTestId("failed-reasons-META")).toContainText("Unspecified 3");
  await expect(meta.getByTestId("skipped-reasons-META")).toContainText("Consent denied 12");
  await expect(meta).toContainText("Accepted purchases 30% vs previous period (100)");
  // Duplicates are Unknown, never 0, and the reason is stated.
  await expect(meta.getByRole("list", { name: "Timing and duplicates" }).locator("li", { hasText: "Duplicates removed" })).toContainText("Unknown");
  await expect(meta).toContainText("no platform reports a duplicate count back");
  await expect(meta.getByTestId("alerts-META")).toContainText("Reconnect this platform");
  await expect(meta.getByTestId("alerts-META").getByRole("link", { name: "Open Connections" })).toBeVisible();
});

test("the gap check adds up to the orders and says what to investigate", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("META")]) }));
  const text = page.getByTestId("gap-text-META");
  await expect(text).toContainText("70 of 100 Shopify orders were accepted");
  await expect(text).toContainText("13 to investigate");
  await expect(text).toContainText("failed or never queued");
  await expect(text).toContainText("not sent on purpose are not a problem");
});

test("identifier share is not the platform's match quality, and a null share reads Unknown", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("META")]) }));
  const match = page.getByTestId("match-META");
  await expect(match).toContainText("not the platform’s own match quality");
  await expect(match.getByRole("list", { name: /carried each identifier/ })).toContainText("Phone");
  await expect(match.getByRole("listitem").filter({ hasText: "Phone" })).toContainText("Unknown");
  await expect(match.getByRole("listitem").filter({ hasText: "Email" })).toContainText("75%");
});

test("rates with nothing finished read Unknown, and a platform that does not take an event says so", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("GOOGLE_ADS", { purchases: cell(), purchaseGap: gap({ state: "UNKNOWN", shopifyOrders: 0, accepted: 0, waiting: 0, failed: 0, excluded: 0, notQueued: 0, gapRate: null, unexplainedGapRate: null }), alerts: [], match: { label: "Identifiers sent with delivered events", note: "n", state: "UNKNOWN", measured: 0, coverage: { clickId: null, browserId: null, email: null, phone: null, externalId: null, userAgent: null, ip: null } }, series: [] })], { previous: null }) }));
  const g = page.getByTestId("delivery-GOOGLE_ADS");
  await expect(g.getByTestId("acceptance-GOOGLE_ADS")).toHaveText("Unknown");
  await expect(g.getByTestId("failure-GOOGLE_ADS")).toHaveText("Unknown");
  await expect(g.getByTestId("gap-GOOGLE_ADS")).toContainText("No Shopify orders in this period");
  await expect(g).toContainText("no delivered purchase has been measured yet");
  await expect(g.getByRole("table", { name: /events/ })).toContainText("Not supported by this platform");
  await expect(page.locator(".mx-channel-chip", { hasText: "Google Ads" })).toBeVisible();
});

test("shadow, paused and not-set-up platforms read as not live, with no alarm", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("META", { state: "SHADOW", alerts: ["NO_PURCHASES_RECEIVED"] }), provider("TIKTOK", { state: "NO_DESTINATION", alerts: [] })]) }));
  await expect(page.getByTestId("state-META")).toHaveText("Testing: recorded, not sent");
  await expect(page.getByTestId("delivery-META")).toContainText("does not send it yet");
  await expect(page.getByTestId("alerts-META")).toHaveCount(0);
  const tt = page.getByRole("region", { name: "TikTok", exact: true });
  await expect(tt).toHaveAttribute("data-set-up", "false");
  await expect(tt).toContainText("Not set up");
  await expect(tt.getByRole("link", { name: "Set up in Connections" })).toBeVisible();
  await expect(page.getByTestId("event-delivery-live").getByRole("alert")).toHaveCount(0);
});

test("live looks like the demo: one card per platform with Sent, Accepted and Failed, a score ring and a daily chart with platform tabs", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("META"), provider("TIKTOK", { state: "NO_DESTINATION", alerts: [] })]) }));
  const meta = page.getByRole("region", { name: "Meta", exact: true });
  await expect(meta.getByRole("heading", { name: "Meta" })).toBeVisible();
  for (const t of ["Sent", "Accepted", "Failed", "Shopify orders", "Orders without an event"]) await expect(meta.getByText(t, { exact: true })).toBeVisible();
  await expect(meta.getByRole("img", { name: /accepted: / })).toBeVisible();
  // A platform that is not set up keeps the same card, with Unknown instead of zeros.
  const tt = page.getByRole("region", { name: "TikTok", exact: true });
  await expect(tt.locator("dl").first()).toContainText("Unknown");
  await expect(tt.locator("dl").first()).not.toContainText("0");
  await expect(page.getByRole("heading", { name: "Purchase events sent per day" })).toBeVisible();
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await openTracking(page, () => (fail ? { status: 500, json: { message: "Could not read delivery", code: "INTERNAL" } } : { json: response([provider("META")]) }));
  await expect(page.getByText("Could not load event delivery")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("delivery-META")).toBeVisible();
});

test("the demo Tracking screen is unchanged without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  await expect(page.getByTestId("tracking-screen")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await expect(page.getByTestId("event-delivery-live")).toHaveCount(0);
});

test("the daily purchase chart draws every day of the period, so a platform that has a destination but has sent nothing still shows a quiet chart", async ({ page }) => {
  await openTracking(page, () => ({ json: response([provider("META", { series: [], alerts: [] })]) }));
  await expect(page.getByRole("heading", { name: "Purchase events sent per day" })).toBeVisible();
  await expect(page.getByText("Nothing is being sent to an ad platform yet")).toHaveCount(0);
  await expect(page.getByText("Not enough days in this period")).toHaveCount(0);
});

test("a merchant with another event app can pause Metrico's sending to a platform, and turn it back on", async ({ page }) => {
  const patches: { url: string; body: Record<string, unknown> }[] = [];
  let mode = "LIVE";
  const destination = () => ({ id: "d-meta", provider: "META", externalId: "px1", displayName: "Main pixel", status: "ACTIVE", configJson: { deliveryMode: mode, enhancedMatching: false, funnelEvents: true } });
  await setupApproved(page, {
    [`GET ${scope}/event-delivery`]: { json: response([provider("META")]) },
    [`GET ${scope}/conversion-delivery/destinations`]: () => ({ json: { items: [destination()] } }),
    [`PATCH ${scope}/conversion-delivery/destinations/d-meta/signals`]: (r: { url(): string; postDataJSON(): Record<string, unknown> }) => { const body = r.postDataJSON(); patches.push({ url: r.url(), body }); mode = String(body.deliveryMode); return { json: destination() }; },
  } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  const sw = page.getByRole("switch", { name: "Metrico sends purchase events to Meta" });
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(sw).not.toBeChecked();
  await expect(page.getByTestId("sharing-paused-note")).toBeVisible();
  expect(patches[0]!.body).toMatchObject({ deliveryMode: "PAUSED" });
  await sw.click();
  await expect(sw).toBeChecked();
  expect(patches[1]!.body).toMatchObject({ deliveryMode: "LIVE" });
});

test("sample data shows the same switches and changes nothing", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  const sw = page.getByRole("switch", { name: "Metrico sends purchase events to TikTok" });
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(sw).not.toBeChecked();
});
