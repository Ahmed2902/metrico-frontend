import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const scope = "/v1/stores/store_test_1";
const ORDER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const touch = (over: Record<string, unknown> = {}) => ({
  sessionId: "s1", ordinal: 1, eventAt: "2026-12-01T10:00:00Z", source: "PIXEL", channel: "PAID_SOCIAL", provider: "META", paid: true, basis: null,
  utmSource: "facebook", utmMedium: "cpc", utmCampaign: "winter", clickIdKinds: ["META"], campaignExternalId: "c-77", adGroupExternalId: null, adExternalId: "ad-9", ...over,
});
const version = (v: number, over: Record<string, unknown> = {}) => ({
  version: v, reason: v === 1 ? "INITIAL" : "LATE_TOUCH", computedAt: `2026-12-0${v + 1}T09:00:00Z`, supersededAt: null, model: "LAST_NON_DIRECT", modelVersion: 1, lookbackDays: 7,
  orderPlacedAt: "2026-12-02T12:00:00Z", state: "ATTRIBUTED", channel: "PAID_SOCIAL", provider: "META", paid: true, basis: null, winningIndex: 0, touches: [touch()], ...over,
});
const providerReported = { included: false, note: "Ad platforms report their own conversions per ad. Those numbers are separate from this evidence and are never merged into it." };

async function openOrder(page: Page, answer: () => { status?: number; json: unknown }) {
  await setupApproved(page, { [`GET ${scope}/pixel/orders/${ORDER}/attribution`]: answer });
  await page.goto("/app/orders");
  await page.getByLabel("Demo scenario").selectOption("live");
  await page.goto(`/app/orders?orderId=${ORDER}`);
}

test("a recorded order explains who was credited, with the visits, and keeps platform numbers separate", async ({ page }) => {
  await openOrder(page, () => ({ json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "RECORDED", current: version(1), versions: [version(1)], providerReported, notes: [] } }));
  const panel = page.getByTestId("attribution-panel");
  await expect(panel).toBeVisible();
  await expect(panel.getByTestId("attribution-headline")).toHaveText("Paid social · Meta · paid");
  await expect(panel).toContainText("First-party · Metrico Pixel");
  await expect(panel).toContainText("last non-direct touch within 7 days");
  const touches = panel.getByTestId("touches-v1");
  await expect(touches).toContainText("Paid social · facebook · campaign “winter” · Meta click id present");
  await expect(touches).toContainText("Credited");
  await expect(touches).toContainText("campaign c-77");
  await expect(panel.getByTestId("provider-note")).toContainText("never merged into it");
  await expect(panel.getByTestId("attribution-reason")).toHaveCount(0);
  // The preview order detail is not shown for a real order.
  await expect(page.getByTestId("order-drawer-live")).toContainText("Real data from Shopify, your costs and your courier");
  await expect(page.getByTestId("order-drawer")).toHaveCount(0);
});

test("a late touch says why it changed and the superseded version stays viewable", async ({ page }) => {
  const v1 = version(1, { supersededAt: "2026-12-03T09:00:00Z", channel: "PAID_SOCIAL", provider: "META" });
  const v2 = version(2, { channel: "PAID_SEARCH", provider: "GOOGLE", touches: [touch(), touch({ sessionId: "s2", eventAt: "2026-12-02T08:00:00Z", channel: "PAID_SEARCH", provider: "GOOGLE", utmSource: "google", utmCampaign: null, clickIdKinds: ["GOOGLE"], campaignExternalId: null, adExternalId: null })], winningIndex: 1 });
  await openOrder(page, () => ({ json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "RECORDED", current: v2, versions: [v2, v1], providerReported, notes: [] } }));
  const panel = page.getByTestId("attribution-panel");
  await expect(panel.getByTestId("attribution-headline")).toHaveText("Paid search · Google · paid");
  await expect(panel.getByTestId("attribution-reason")).toContainText("Updated because a later touch arrived");
  const winner = panel.getByTestId("touches-v2").locator('[data-winner="true"]');
  await expect(winner).toContainText("Paid search · google");
  const earlier = panel.getByTestId("attribution-versions").locator('[data-version="1"]');
  await expect(earlier).toContainText("Version 1");
  await expect(earlier).toContainText("Paid social · Meta · paid");
  await expect(earlier).toContainText("replaced");
  await earlier.getByText("Version 1").click();
  await expect(earlier.getByTestId("touches-v1")).toContainText("Meta click id present");
});

test("an order with no linked session reads Not recorded, never direct", async ({ page }) => {
  await openOrder(page, () => ({ json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "NOT_RECORDED", current: null, versions: [], providerReported, notes: ["No attribution evidence has been recorded for this order yet."] } }));
  const panel = page.getByTestId("attribution-panel");
  await expect(panel.getByTestId("attribution-headline")).toHaveText("Not recorded");
  await expect(panel).toContainText("does not mean the order was direct");
  await expect(panel).not.toContainText("Direct only");
});

test("direct-only and no-touch evidence do not pretend to credit a source", async ({ page }) => {
  await openOrder(page, () => ({ json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "RECORDED", current: version(1, { state: "NO_TOUCHES", channel: null, provider: null, paid: null, winningIndex: null, touches: [] }), versions: [version(1, { state: "NO_TOUCHES", channel: null, provider: null, paid: null, winningIndex: null, touches: [] })], providerReported, notes: [] } }));
  const panel = page.getByTestId("attribution-panel");
  await expect(panel.getByTestId("attribution-headline")).toHaveText("No visits seen by the Metrico Pixel");
  await expect(panel).toContainText("not a guess that the order was direct");
});

test("a plan without visitor journeys, a missing order and a failed load each get their own message", async ({ page }) => {
  await openOrder(page, () => ({ status: 403, json: { message: "Requires Pro", code: "BILLING_ENTITLEMENT_REQUIRED" } }));
  await expect(page.getByText("Attribution evidence is a Pro feature")).toBeVisible();
});

test("a missing order and a failed load each get their own message, with a retry", async ({ page }) => {
  let mode: "missing" | "fail" | "ok" = "missing";
  await openOrder(page, () => (mode === "missing" ? { status: 404, json: { message: "Order not found", code: "ORDER_NOT_FOUND" } } : mode === "fail" ? { status: 500, json: { message: "Could not read evidence", code: "INTERNAL" } } : { json: { orderId: ORDER, source: "METRICO_FIRST_PARTY", state: "NOT_RECORDED", current: null, versions: [], providerReported, notes: [] } }));
  await expect(page.getByTestId("order-attribution-section").getByText("This order was not found")).toBeVisible();
  mode = "fail";
  await page.reload();
  await expect(page.getByTestId("order-attribution-section").getByText("Could not load the attribution evidence")).toBeVisible();
  mode = "ok";
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("attribution-headline")).toHaveText("Not recorded");
});

test("a demo order still opens the demo detail without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/orders");
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
  await page.goto("/app/orders?orderId=%231050");
  await expect(page.getByTestId("order-drawer")).toBeVisible();
  await expect(page.getByTestId("attribution-panel")).toHaveCount(0);
});
