import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { goDemo, goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const KEY = "bsk_test_SECRET_123";
const webhook = { url: "https://api.example.test/v1/webhooks/bosta/abc", headerName: "x-metrico-signature" };
const status = (over: Record<string, unknown> = {}): Record<string, unknown> => ({ connected: false, status: "NOT_CONNECTED", verification: "UNVERIFIED", verifiedAt: null, connectedAt: null, lastSyncedAt: null, webhook: null, ...over });
const connectedStatus: Record<string, unknown> = status({ connected: true, status: "ACTIVE", connectedAt: new Date().toISOString(), lastSyncedAt: null, webhook });

async function open(page: Page, overrides: Parameters<typeof installSignedInApiMock>[1]) {
  await installSignedInApiMock(page, overrides);
  await page.goto("/app/integrations");
  await goLive(page);
}

test("Bosta is available to every store: no flag state, no 'not available yet' wording, and a failed read says so plainly with a retry", async ({ page }) => {
  let fail = true;
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: () => (fail ? { status: 500, json: { error: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } } : { json: status() }) });
  // On real data the connection cards are the whole page: the preview status table is demo data only.
  await expect(page.getByTestId("demo-sources")).toHaveCount(0);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  await expect(card.getByRole("alert")).toContainText("We couldn’t check your Bosta connection.");
  await expect(card).not.toContainText("INTERNAL_ERROR");
  await expect(card).not.toContainText(/not turned on|not available yet/i);
  fail = false;
  await card.getByRole("button", { name: "Try again" }).click();
  await expect(card.getByLabel("Bosta API key")).toBeVisible();
  await expect(card).not.toContainText(/not turned on|not available yet/i);
});

test("a store with Bosta not connected sees the card with the status, the no-courier explanation and the connect form", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: status() } });
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  await expect(card.getByText("Not connected", { exact: true }).first()).toBeVisible();
  await expect(card.getByTestId("bosta-no-courier")).toContainText("Unknown until a courier is connected");
  await expect(card.getByLabel("Bosta API key")).toBeVisible();
});

test("connecting Bosta: plain instructions, key only in the request body, cleared after, webhook value shown once", async ({ page }) => {
  let current = status();
  let connectBody: { apiKey?: string } | null = null;
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }),
    [`POST ${scope}/integrations/bosta/connect`]: (request) => {
      connectBody = request.postDataJSON();
      current = connectedStatus;
      return { status: 201, json: { connected: true, status: "ACTIVE", verification: "UNVERIFIED", webhook: { ...webhook, headerValue: "whsec_ONLY_ONCE_999" } } };
    },
  });
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  await expect(card).not.toContainText("Unverified");
  await expect(card.getByTestId("bosta-unverified")).toHaveCount(0);
  await expect(card).toContainText("never asks for your Bosta email or password");
  await expect(card).toContainText("Read Only");
  for (const step of ["Request OTP", "Create API key", "API Integration"]) await expect(card.getByText(step).first()).toBeVisible();

  const input = card.getByLabel("Bosta API key");
  await expect(input).toHaveAttribute("type", "password");
  await expect(card.getByRole("button", { name: "Connect", exact: true })).toBeDisabled();
  await input.fill(KEY);
  await card.getByRole("button", { name: "Connect", exact: true }).click();

  // The key went in the body, nowhere else, and the field is empty again.
  await expect.poll(() => connectBody).toEqual({ apiKey: KEY });
  expect(urls.some((u) => u.includes(KEY))).toBe(false);
  const once = card.getByTestId("bosta-webhook-once");
  await expect(once).toBeVisible();
  await expect(once.getByLabel("Header value", { exact: true })).toHaveValue("whsec_ONLY_ONCE_999");
  await expect(once.getByLabel("Webhook URL", { exact: true })).toHaveValue(webhook.url);
  await expect(once.getByLabel("Header name", { exact: true })).toHaveValue(webhook.headerName);
  await expect(card.getByLabel("Bosta API key")).toHaveCount(0);

  // Nothing secret is kept in the browser.
  const stored = await page.evaluate(() => JSON.stringify({ l: { ...window.localStorage }, s: { ...window.sessionStorage } }));
  expect(stored).not.toContain(KEY);
  expect(stored).not.toContain("whsec_ONLY_ONCE_999");

  // After the merchant confirms, the header value is gone for good, even after a reload.
  await card.getByRole("button", { name: "I have added it to Bosta" }).click();
  await expect(card.getByTestId("bosta-webhook-once")).toHaveCount(0);
  await expect(card.getByLabel("Header value", { exact: true })).toHaveCount(0);
  await page.reload();
  const again = page.getByTestId("bosta-card");
  await expect(again.getByText("Connected", { exact: true }).first()).toBeVisible();
  await expect(again.getByLabel("Header value", { exact: true })).toHaveCount(0);
  await expect(again.getByLabel("Header name", { exact: true })).toHaveValue(webhook.headerName);
  await expect(again.getByTestId("bosta-history-none")).toContainText("No past shipments have been imported yet");
});

test("a rejected key shows the server's safe message and stays on the form", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: { json: status() },
    [`POST ${scope}/integrations/bosta/connect`]: { status: 422, json: { error: { code: "BOSTA_KEY_FORBIDDEN", message: "This key needs Read Only permission in Bosta." } } },
  });
  const card = page.getByTestId("bosta-card");
  await card.getByLabel("Bosta API key").fill(KEY);
  await card.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(card.getByRole("alert")).toContainText("needs Read Only permission");
  await expect(card.getByTestId("bosta-webhook-once")).toHaveCount(0);
});

test("connected: sync result, webhook secret change shown once, and disconnect with confirmation", async ({ page }) => {
  let current: Record<string, unknown> = connectedStatus;
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }),
    [`POST ${scope}/integrations/bosta/sync`]: () => { current = { ...connectedStatus, lastSyncedAt: new Date().toISOString() }; return { json: { checked: 12, updated: 3, unchanged: 8, failed: 1 } }; },
    [`POST ${scope}/integrations/bosta/webhook/rotate`]: { json: { webhook: { ...webhook, headerValue: "whsec_ROTATED_777" } } },
    [`POST ${scope}/integrations/bosta/disconnect`]: () => { current = status({ status: "DISCONNECTED" }); return { json: { disconnected: true } }; },
  });
  const card = page.getByTestId("bosta-card");
  await expect(card.getByText("Not synced yet")).toBeVisible();
  await card.getByRole("button", { name: "Sync now" }).click();
  await expect(card.getByTestId("bosta-sync-result")).toContainText("Checked 12 shipments: 3 updated, 8 unchanged, 1 failed");

  await card.getByRole("button", { name: "Change webhook secret" }).click();
  await expect(card.getByText("The old webhook secret stops working at once")).toBeVisible();
  await card.getByRole("button", { name: "Yes, change it" }).click();
  await expect(card.getByLabel("Header value", { exact: true })).toHaveValue("whsec_ROTATED_777");
  await card.getByRole("button", { name: "I have added it to Bosta" }).click();
  await expect(card.getByLabel("Header value", { exact: true })).toHaveCount(0);

  await card.getByRole("button", { name: "Disconnect", exact: true }).click();
  await card.getByRole("button", { name: "Yes, disconnect" }).click();
  await expect(card.getByText("Bosta is disconnected")).toBeVisible();
  await expect(card.getByLabel("Bosta API key")).toBeVisible();
});

test("sync is rate limited: a clear message, no crash", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: { json: connectedStatus },
    [`POST ${scope}/integrations/bosta/sync`]: { status: 429, json: { error: { code: "RATE_LIMITED", message: "Too many requests" } } },
  });
  const card = page.getByTestId("bosta-card");
  await card.getByRole("button", { name: "Sync now" }).click();
  await expect(card.getByRole("alert")).toContainText("limited to 6 per hour");
});

test("when Bosta stops accepting the key the card asks to reconnect", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: status({ connected: true, status: "REAUTH_REQUIRED", webhook }) } });
  const card = page.getByTestId("bosta-card");
  await expect(card.getByText("Reconnect needed")).toBeVisible();
  await expect(card).toContainText("Bosta stopped accepting the saved key");
  await expect(card.getByRole("button", { name: "Reconnect", exact: true })).toBeVisible();
});

test("members who are not owner or admin cannot connect or change Bosta", async ({ page }) => {
  await open(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "ANALYST" }] } },
    [`GET ${scope}/integrations/bosta/status`]: { json: status() },
  });
  const card = page.getByTestId("bosta-card");
  await expect(card).toContainText("Only a store owner or admin can connect Bosta");
  await expect(card.getByLabel("Bosta API key")).toHaveCount(0);
});

/* ---- Past shipments (history import, AHM-207) ---- */
const hist = (over: Record<string, unknown> = {}) => ({ kind: "HISTORY", status: "RUNNING", from: "2025-12-01", to: "2026-12-01", imported: 1200, skipped: 0, pages: 5, startedAt: "2026-12-08T08:00:00.000Z", completedAt: null, pausedUntil: null, pauseReason: null, ...over });
const connectedWith = (historyImport: unknown, role?: string) => ({ ...connectedStatus, historyImport, ...(role ? {} : {}) });

test("with no import yet the card says so and an owner can start one for a chosen period; the request carries only the months", async ({ page }) => {
  let current: Record<string, unknown> = connectedWith(null);
  let body: unknown = "not called";
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }),
    [`POST ${scope}/integrations/bosta/history-import`]: (request) => { body = request.postDataJSON(); current = connectedWith(hist()); return { json: { historyImport: hist() } }; },
  });
  const box = page.getByTestId("bosta-history-import");
  await expect(box.getByTestId("bosta-history-none")).toContainText("No past shipments have been imported yet");
  await expect(box).toContainText("has not been checked against a real Bosta account");
  await box.getByLabel("How far back to import").selectOption("6");
  await box.getByRole("button", { name: "Import past shipments" }).click();
  await expect(box.getByTestId("bosta-history-title")).toHaveText("Importing past shipments… 1,200 so far");
  expect(body).toEqual({ months: 6 });
  await expect(box.getByRole("button")).toHaveCount(0);
});

test("each state reads as the server says: paused for the budget, Bosta busy, completed with what was skipped", async ({ page }) => {
  let current: Record<string, unknown> = connectedWith(hist({ status: "PAUSED", pauseReason: "BUDGET", pausedUntil: "2026-12-09T00:00:00.000Z" }));
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }) });
  const box = page.getByTestId("bosta-history-import");
  await expect(box.getByTestId("bosta-history-title")).toHaveText("Waiting for today's Bosta limit to reset");
  await expect(box.getByTestId("bosta-history-detail")).toContainText("It continues after");
  current = connectedWith(hist({ status: "PAUSED", pauseReason: "PROVIDER" }));
  await page.reload();
  await expect(page.getByTestId("bosta-history-title")).toHaveText("Bosta is busy, retrying shortly");
  current = connectedWith(hist({ status: "COMPLETED", imported: 2400, skipped: 5, completedAt: "2026-12-08T09:00:00.000Z" }));
  await page.reload();
  await expect(page.getByTestId("bosta-history-title")).toHaveText("Past shipments imported: 2,400 shipments");
  await expect(page.getByTestId("bosta-history-detail")).toContainText("5 shipments had no readable status and were left out, not guessed");
  await expect(page.getByTestId("bosta-history-import").getByRole("button")).toHaveCount(0);
});

test("unsupported is never shown as complete and offers no button; new shipments still arrive by webhook", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: connectedWith(hist({ status: "UNSUPPORTED", imported: 0 })) } });
  const box = page.getByTestId("bosta-history-import");
  await expect(box).toHaveAttribute("data-status", "UNSUPPORTED");
  await expect(box.getByTestId("bosta-history-title")).toHaveText("Past shipments could not be imported");
  await expect(box.getByTestId("bosta-history-detail")).toHaveText("Bosta did not allow listing past shipments with this key. New shipments still arrive by webhook.");
  await expect(box).not.toContainText(/imported:|complete/i);
  await expect(box.getByRole("button")).toHaveCount(0);
});

test("a failed import offers Continue, which calls the endpoint with no body period and refreshes the progress", async ({ page }) => {
  let current: Record<string, unknown> = connectedWith(hist({ status: "FAILED", imported: 40 }));
  let body: unknown = "not called";
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }),
    [`POST ${scope}/integrations/bosta/history-import`]: (request) => { body = request.postDataJSON(); current = connectedWith(hist({ imported: 40 })); return { json: { historyImport: hist({ imported: 40 }) } }; },
  });
  const box = page.getByTestId("bosta-history-import");
  await expect(box.getByTestId("bosta-history-title")).toContainText("stopped after 40 shipments");
  await box.getByRole("button", { name: "Continue" }).click();
  await expect(box.getByTestId("bosta-history-title")).toHaveText("Importing past shipments… 40 so far");
  expect(body).toEqual({});
});

test("a refusal or the hourly limit is shown in words and the progress stays", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: { json: connectedWith(hist({ status: "STOPPED", imported: 7 })) },
    [`POST ${scope}/integrations/bosta/history-import`]: { status: 429, json: { message: "Too many", code: "RATE_LIMITED" } },
  });
  const box = page.getByTestId("bosta-history-import");
  await box.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("bosta-card").getByRole("alert")).toContainText("limited to 6 per hour");
  await expect(box.getByTestId("bosta-history-title")).toContainText("after 7 shipments");
});

test("an analyst sees the progress but no button to start or continue", async ({ page }) => {
  await open(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role: "ANALYST" }] } },
    [`GET ${scope}/integrations/bosta/status`]: { json: connectedWith(hist({ status: "FAILED", imported: 40 })) },
  });
  const box = page.getByTestId("bosta-history-import");
  await expect(box.getByTestId("bosta-history-title")).toContainText("stopped after 40 shipments");
  await expect(box.getByRole("button")).toHaveCount(0);
});

test("a server without the field at all behaves like no import yet", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: connectedStatus } });
  await expect(page.getByTestId("bosta-history-none")).toBeVisible();
});

test("Bosta is a source card in the same list as Shopify: what it reads, its status, when it last synced, and its details collapsed", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: connectedStatus } });
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  // Same grid as the other sources, not a block under them.
  await expect(page.locator('section[aria-label="Shopify connection"]').locator("xpath=..").getByTestId("bosta-card")).toHaveCount(1);
  await expect(card.getByRole("heading", { level: 2, name: "Bosta" })).toBeVisible();
  await expect(card).toContainText("Shipment status, courier fees and returns.");
  await expect(card).toContainText("Last synced: Not synced yet");
  await expect(card.getByText("Connected", { exact: true }).first()).toBeVisible();
  await expect(card).not.toContainText("Unverified");
  const details = card.locator("details.mx-source-details");
  await expect(details.locator("summary")).toHaveText("Webhook details");
  await expect(details).not.toHaveAttribute("open", "");
  await details.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(details.getByLabel("Webhook URL", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Bosta" })).toHaveCount(0);
});

test("a Bosta card that is not connected shows no last-synced line and no fake connected state", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: status() } });
  const card = page.getByTestId("bosta-card");
  await expect(card.getByText("Not connected", { exact: true }).first()).toBeVisible();
  await expect(card).not.toContainText("Last synced");
  await expect(card.getByText("Connected", { exact: true })).toHaveCount(0);
  await expect(card.locator("details.mx-source-details")).toHaveCount(0);
});

const fees = (over: Record<string, unknown> = {}) => ({ vat: null, vatPercent: null, codFeeIncluded: null, currencyCode: null, currency: "EGP", currencies: ["EGP", "SAR"], finishedParcels: 120, withFee: 117, withoutFee: 3, ...over });
const setting = (source: string) => ({ confirmed: true, needsSetup: false, current: { source }, available: { COURIER: true, SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true }, recommended: "COURIER", history: [] });

test("the fee form says nothing for the merchant, needs the percent with VAT, and counts the parcels", async ({ page }) => {
  let current = { ...connectedStatus, fees: fees() };
  const sent: unknown[] = [];
  await open(page, {
    [`GET ${scope}/integrations/bosta/status`]: () => ({ json: current }),
    [`GET ${scope}/costs/shipping/setting`]: { json: setting("MERCHANT_RULE") },
    [`PUT ${scope}/integrations/bosta/fees`]: (r) => { sent.push(r.postDataJSON()); current = { ...current, fees: fees({ vat: "ON_TOP", vatPercent: 14, codFeeIncluded: false }) }; return { json: current }; },
  });
  const box = page.getByTestId("bosta-fees");
  await expect(box.getByTestId("bosta-fees-count")).toHaveText("Fee known for 117 of 120 finished parcels.");
  await expect(box.getByTestId("bosta-fees-source")).toContainText("do not count in profit yet");
  await expect(box.getByRole("link", { name: "Change the shipping cost source" })).toHaveAttribute("href", "/app/settings?tab=shipping");
  await expect(box.getByLabel("VAT on the fee")).toHaveValue("");
  await expect(box.getByLabel("Is the cash collection fee part of the shipping fee?")).toHaveValue("");
  await expect(box.getByLabel("Currency of the fees")).toHaveCount(0);
  await box.getByLabel("VAT on the fee").selectOption("ON_TOP");
  await box.getByRole("button", { name: "Save fees" }).click();
  await expect(box.getByRole("alert")).toHaveText("Enter the VAT percent written on the invoice.");
  expect(sent).toEqual([]);
  await box.getByLabel("VAT percent").fill("14");
  await box.getByLabel("Is the cash collection fee part of the shipping fee?").selectOption("no");
  await box.getByRole("button", { name: "Save fees" }).click();
  await expect(box.getByRole("status")).toHaveText("Saved.");
  expect(sent).toEqual([{ vat: "ON_TOP", vatPercent: 14, codFeeIncluded: false, currencyCode: null }]);
});

test("an unknown currency is asked for, and an older server shows no fee form", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: { ...connectedStatus, fees: fees({ currency: null }) } }, [`GET ${scope}/costs/shipping/setting`]: { json: setting("COURIER") } });
  await expect(page.getByTestId("bosta-fees").getByLabel("Currency of the fees")).toHaveValue("");
  await expect(page.getByTestId("bosta-fees-source")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { json: connectedStatus } });
  await expect(page.getByTestId("bosta-card")).toContainText("Past shipments");
  await expect(page.getByTestId("bosta-fees")).toHaveCount(0);
});

test("sample data shows the fees read only, and nothing where the server has no sample of them", async ({ page }) => {
  let allowed = true;
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() === "PUT") sent.push(r.url()); });
  await installSignedInApiMock(page, { [`GET ${scope}/integrations/bosta/status`]: () => (allowed ? { json: { ...connectedStatus, fees: fees({ vat: "INSIDE", vatPercent: 14 }), dataMode: { mode: "DEMO", simulated: true, readOnly: true } } } : { status: 409, json: { error: { code: "DEMO_UNSUPPORTED_SURFACE", message: "This page uses live account settings." } } }) });
  await page.goto("/app/integrations");
  await goDemo(page);
  const box = page.getByTestId("bosta-fees");
  await expect(box.getByLabel("VAT on the fee")).toHaveValue("INSIDE");
  await expect(box.getByRole("button", { name: "Save fees" })).toBeDisabled();
  await expect(page.getByTestId("bosta-card").getByTestId("source-locked")).toContainText("Demo data cannot be changed.");
  allowed = false;
  await page.reload();
  await expect(page.getByTestId("connections-demo-note")).toBeVisible();
  await expect(page.getByTestId("bosta-fees")).toHaveCount(0);
  expect(sent).toEqual([]);
});
