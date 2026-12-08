import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { goLive } from "./helpers/live";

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

test("the Bosta card is always shown: before the feature is on for the store it says so, and the no-courier state is explained", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/bosta/status`]: { status: 404, json: { error: { code: "NOT_ENABLED", message: "Not found" } } } });
  await expect(page.getByTestId("source-status")).toBeVisible();
  const card = page.getByTestId("bosta-card");
  await expect(card).toBeVisible();
  await expect(card.getByTestId("bosta-not-enabled")).toContainText("Bosta is not turned on for this store yet.");
  await expect(card).toContainText("Without a courier, delivery numbers stay Assumed");
  await expect(card.getByLabel("Bosta API key")).toHaveCount(0);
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
  await expect(card.getByText("Unverified", { exact: true }).first()).toBeVisible();
  await expect(card.getByTestId("bosta-unverified")).toContainText("mock data only");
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
  await expect(again).toContainText("no history import yet");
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
