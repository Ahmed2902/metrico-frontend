import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goDemo } from "./helpers/live";

/* Memory, History, Notifications, Team and Connections on demo data: the demo store's own answers in the real screens, every control there and none usable. */
const scope = "/v1/stores/store_test_1", LOCKED = "Demo data cannot be changed.";
const dataMode = { mode: "DEMO", simulated: true, readOnly: true };
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const note = (id: string, over: Record<string, unknown> = {}) => ({ id, kind: "NOTE", title: `Note ${id}`, body: "Body text", source: "USER", sourceClient: null, related: null, occurredOn: "2026-12-01", followUpOn: null, archived: false, createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z", ...over });
const OWNER = "a0000000-0000-4000-8000-000000000001", ADMIN = "a0000000-0000-4000-8000-000000000002";
const change = (id: string, userId: string | null, label: string | null) => ({ id, at: "2026-12-20T10:30:00.000Z", action: "costs.product_cost", category: "COSTS", summary: `Change ${id}`, actor: { kind: userId ? "USER" : "SYSTEM", userId, label }, target: null, metadata: null });
const source = (provider: string, hours: number, freshness = "FRESH") => ({ provider, connectionStatus: "ACTIVE", freshness, lastSuccessAt: hoursAgo(hours), suppressRecommendations: false, bytesToday: 0, alerts: [] });

async function open(page: Page, to: string, extra: Record<string, unknown> = {}) {
  const sent = { writes: [] as string[], reads: [] as string[] };
  page.on("request", (r) => {
    const path = /\/v1\/stores\/[^/?]+(\/.*)?$/.exec(r.url())?.[1];
    if (path) (["GET", "HEAD"].includes(r.method()) ? sent.reads : sent.writes).push(path);
  });
  await setupApproved(page, {
    [`GET ${scope}/memory`]: (r: { url(): string }) => {
      const kind = new URL(r.url()).searchParams.get("kind"), all = [note("a"), note("d", { kind: "DECISION", title: "Raise the price of Hoodie", followUpOn: "2020-01-01" })];
      const items = all.filter((i) => !kind || i.kind === kind);
      return { json: { items, total: items.length, dataMode } };
    },
    [`GET ${scope}/audit`]: (r: { url(): string }) => {
      const who = new URL(r.url()).searchParams.get("actor"), all = [change("1", OWNER, "owner@example.test"), change("2", ADMIN, "admin@example.test"), change("3", null, "Shopify")];
      return { json: { items: all.filter((i) => !who || i.actor.userId === who), nextCursor: null, dataMode } };
    },
    [`GET ${scope}/audit/catalogue`]: { json: { categories: ["COSTS"], actions: [], dataMode } },
    [`GET ${scope}/members`]: { json: { members: [{ userId: "real", name: "Real person", email: "real@example.org", role: "OWNER" }] } },
    [`GET ${scope}/feature-flags`]: { json: { flags: { "business-alerts": false } } },
    [`GET ${scope}/urgent-alerts`]: { json: { enabled: true, settings: { adsNoOrders: true, adFunds: true, refusals: true, guardrails: false, quietFromHour: 23, quietToHour: 8 }, recentRestricted: false, dataMode,
      recent: (["SENT", "PENDING", "EXPIRED"] as const).map((status, i) => ({ id: `u${i}`, type: "AD_FUNDS", headline: `Alert ${status}`, detail: null, screen: "Ads", status, createdAt: hoursAgo(i + 1), sentAt: status === "SENT" ? hoursAgo(1) : null })) } },
    [`GET ${scope}/sync-health`]: { json: { day: "2026-12-30", integrations: [source("SHOPIFY", 1), source("META", 2), source("TIKTOK", 40, "STALE")], supabase: { status: "UNKNOWN" }, alertCount: 1, dataMode } },
    [`GET ${scope}/integrations/shopify/summary`]: { json: { catalog: { products: 11, variants: 14 }, commerce: { orders: 409 }, dataMode } },
    [`GET ${scope}/integrations/bosta/status`]: { json: { connected: true, status: "ACTIVE", verification: "UNVERIFIED", verifiedAt: null, connectedAt: hoursAgo(900), lastSyncedAt: hoursAgo(2), historyImport: null, webhook: null, dataMode,
      fees: { vat: "INSIDE", vatPercent: 14, codFeeIncluded: false, currencyCode: null, currency: "EGP", currencies: ["EGP"], finishedParcels: 20, withFee: 18, withoutFee: 2 } } },
    [`GET ${scope}/integrations/payment-gateways`]: { json: { gateways: [
      { provider: "PAYMOB", secretLabel: "HMAC secret", status: "ACTIVE", connectedAt: hoursAgo(900), fees: { apiKey: "SAVED", payments: 10, withFee: 10, withVat: 10, paidOut: 8 } },
      { provider: "KASHIER", secretLabel: "Payment API Key", status: "NOT_CONNECTED", connectedAt: null, fees: { apiKey: "NOT_NEEDED", payments: 0, withFee: 0, withVat: 0, paidOut: 0 } }], verification: { state: "UNVERIFIED", label: "x" }, dataMode } },
    ...extra,
  } as never);
  await page.goto(to);
  return sent;
}
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("Memory lists the demo store's own notes, filters them on the server, and locks every change", async ({ page }) => {
  const sent = await open(page, "/app/brain?tab=memory");
  await expect(page.getByTestId("memory-d")).toContainText("Raise the price of Hoodie");
  await expect(page.getByTestId("memory-d")).toContainText("Result due");
  await expect(page.getByTestId("memory-demo-note")).toHaveText(LOCKED);
  for (const name of ["Add memory", "Edit", "Add outcome", "Archive", "Delete"]) for (const b of await page.getByRole("button", { name, exact: true }).all()) await expect(b).toBeDisabled();
  await expect(page.getByTestId("memory-d").getByRole("button")).toHaveCount(4);
  await page.getByRole("group", { name: "Memory kinds" }).getByRole("button", { name: "Decision" }).click();
  await expect(page.getByTestId("memory-a")).toHaveCount(0);
  await expect(page.getByTestId("memory-d")).toBeVisible();
  expect(sent.reads.some((r) => r.includes("kind=DECISION"))).toBe(true);
  expect(sent.writes).toEqual([]);
  await fits(page);
});

test("History lists the demo store's changes, and its people are the ones in it, not the real store's members", async ({ page }) => {
  const sent = await open(page, "/app/settings?tab=history");
  await expect(page.getByTestId("audit-list").locator("li")).toHaveCount(3);
  const who = page.getByLabel("Who");
  await expect(who.locator("option")).toHaveText(["Everyone", "owner@example.test", "admin@example.test"]);
  await who.selectOption({ label: "admin@example.test" });
  await expect(page.getByTestId("audit-list").locator("li")).toHaveCount(1);
  await expect(page.getByTestId("audit-list")).toContainText("Change 2");
  // Choosing one person does not take the others off the list.
  await expect(who.locator("option")).toHaveCount(3);
  expect(sent.reads.filter((r) => r.startsWith("/members"))).toEqual([]);
  await fits(page);
});

test("Notifications takes its switch from the demo store, shows every alert, and cannot be changed", async ({ page }) => {
  const sent = await open(page, "/app/settings");
  const card = page.getByTestId("notifications-card");
  // The real store's flag says off; the demo store says on.
  await expect(card.getByRole("switch", { name: "Business alerts" })).toHaveAttribute("aria-checked", "true");
  for (const s of await card.getByRole("switch").all()) await expect(s).toBeDisabled();
  await expect(card.getByLabel("Quiet from")).toBeDisabled();
  await expect(card.getByTestId("alerts-owner-only")).toHaveText(LOCKED);
  const recent = card.getByTestId("urgent-recent");
  for (const text of ["Emailed", "Waiting to be sent", "Not sent"]) await expect(recent).toContainText(text);
  await expect(card).not.toContainText("Turn on Business alerts");
  expect(sent.writes).toEqual([]);
  await fits(page);
});

test("the sample team shows every control, disabled, with the reason", async ({ page }) => {
  await open(page, "/app/settings?tab=team");
  const team = page.getByTestId("team-tab");
  await expect(team.getByTestId("team-locked")).toHaveText(LOCKED);
  await expect(team.locator("[data-member]")).toHaveCount(4);
  for (const c of [team.getByLabel("Role for admin@example.test"), team.getByRole("button", { name: "Remove admin@example.test" }), team.getByLabel("Invite email"), team.getByLabel("Invite role"), team.getByRole("button", { name: "Send invite" })]) await expect(c).toBeDisabled();
  await fits(page);
});

test("Data sources shows the same cards as real data, with the demo store's state and every button locked", async ({ page }) => {
  const sent = await open(page, "/app/integrations");
  const cards = page.getByTestId("demo-sources");
  await expect(cards.locator(".mx-source-card")).toHaveCount(7);
  await expect(page.getByTestId("source-shopify")).toContainText("409 orders in the last 30 days");
  await expect(page.getByTestId("source-meta").locator(".mx-source-badges")).toHaveText("Connected");
  await expect(page.getByTestId("source-tiktok").locator(".mx-source-badges")).toContainText("Needs attention");
  await expect(page.getByTestId("source-tiktok")).toContainText("more than a day old");
  // Not in the demo store's sync health: not connected, and no sync time is made up.
  await expect(page.getByTestId("source-google").locator(".mx-source-badges")).toHaveText("Not connected");
  await expect(page.getByTestId("source-google")).not.toContainText("Last synced");
  await expect(page.getByTestId("bosta-card")).toContainText("Fee known for 18 of 20 finished parcels.");
  await expect(page.getByTestId("gateway-paymob")).toContainText("Fee known for 10 of 10 payments");
  await expect(page.getByTestId("gateway-kashier").getByLabel("Kashier Payment API Key")).toBeDisabled();
  // Closed steps too: open them all, then every button and field is locked.
  await cards.locator("details").evaluateAll((all) => all.forEach((d) => d.setAttribute("open", "")));
  const usable = await cards.locator("button, input, select").evaluateAll((all) => all.filter((e) => !e.matches(":disabled")).map((e) => e.textContent || e.getAttribute("aria-label")));
  expect(usable).toEqual([]);
  expect(await cards.locator(".mx-source-card").evaluateAll((all, why) => all.map((c) => (c.textContent ?? "").split(why).length - 1), LOCKED)).toEqual(Array(7).fill(1));
  expect(sent.writes).toEqual([]);
  // The real store's connections are never read here.
  expect(sent.reads.filter((r) => /integrations\/(meta|tiktok|google-ads|sync-runs)/.test(r))).toEqual([]);
  await fits(page);
});

test("a demo server without sync health says so, and the courier and gateways still show", async ({ page }) => {
  await open(page, "/app/integrations", { [`GET ${scope}/sync-health`]: { status: 500, json: { message: "x", code: "INTERNAL" } } });
  await expect(page.getByTestId("demo-sources")).toContainText("The demo connections could not be loaded.");
  await expect(page.getByTestId("bosta-card")).toBeVisible();
  await goDemo(page);
  await expect(page.getByTestId("gateway-paymob")).toBeVisible();
});
