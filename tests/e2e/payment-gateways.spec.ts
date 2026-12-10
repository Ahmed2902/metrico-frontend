import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { goLive } from "./helpers/live";

const scope = `/v1/stores/${testStore.id}`;
const list = (over: Record<string, unknown> = {}) => ({
  gateways: [
    { provider: "PAYMOB", secretLabel: "HMAC secret", status: "NOT_CONNECTED", connectedAt: null },
    { provider: "KASHIER", secretLabel: "Payment API Key", status: "NOT_CONNECTED", connectedAt: null },
  ],
  verification: { state: "UNVERIFIED", label: "Unverified: built from the gateway's documentation, not yet tried with a real account." },
  ...over,
});
const SECRET = "hmac_SECRET_value_1";

async function open(page: Page, overrides: Record<string, unknown>) {
  await installSignedInApiMock(page, overrides as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await expect(page.getByTestId("bosta-card")).toBeVisible();
}

test("with the feature off (404) no gateway card is shown", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/payment-gateways`]: { status: 404, json: { error: { code: "NOT_ENABLED", message: "Not found" } } } });
  await expect(page.getByTestId("gateway-paymob")).toHaveCount(0);
  await expect(page.getByTestId("gateway-kashier")).toHaveCount(0);
  await expect(page.getByTestId("payment-gateways-error")).toHaveCount(0);
});

test("with it on, a card for each gateway sits next to Bosta, with the secret's name from the API and the Unverified label", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/payment-gateways`]: { json: list() } });
  const paymob = page.getByTestId("gateway-paymob");
  const kashier = page.getByTestId("gateway-kashier");
  await expect(paymob).toBeVisible();
  await expect(kashier).toBeVisible();
  await expect(paymob.getByRole("heading", { level: 2, name: "Paymob" })).toBeVisible();
  await expect(paymob).toContainText("Not connected");
  await expect(paymob).toContainText("Unverified");
  await expect(paymob.getByTestId("gateway-unverified")).toContainText("built from the gateway's documentation");
  await expect(paymob.getByLabel("Paymob HMAC secret")).toBeVisible();
  await expect(kashier.getByLabel("Kashier Payment API Key")).toBeVisible();
  await expect(paymob).not.toContainText(/EGP|\d,\d{3}/);
});

test("connecting: the secret is a password field, needs 8 characters, goes only in the request body, is cleared, and the webhook address is shown once with a copy button", async ({ page }) => {
  let current = list();
  let body: { secret?: string } | null = null;
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await open(page, {
    [`GET ${scope}/integrations/payment-gateways`]: () => ({ json: current }),
    [`POST ${scope}/integrations/payment-gateways/paymob/connect`]: (request: { postDataJSON(): { secret?: string } }) => {
      body = request.postDataJSON();
      current = list({ gateways: [{ provider: "PAYMOB", secretLabel: "HMAC secret", status: "ACTIVE", connectedAt: new Date().toISOString() }, { provider: "KASHIER", secretLabel: "Payment API Key", status: "NOT_CONNECTED", connectedAt: null }] });
      return { status: 201, json: { provider: "PAYMOB", status: "ACTIVE", webhookUrl: "https://api.example.test/v1/webhooks/paymob/abc123" } };
    },
  });
  const card = page.getByTestId("gateway-paymob");
  const input = card.getByLabel("Paymob HMAC secret");
  await expect(input).toHaveAttribute("type", "password");
  const connect = card.getByRole("button", { name: "Connect", exact: true });
  await input.fill("short");
  await expect(connect).toBeDisabled();
  await input.fill(SECRET);
  await expect(connect).toBeEnabled();
  await connect.click();
  await expect.poll(() => body).toEqual({ secret: SECRET });
  const once = card.getByTestId("gateway-webhook-once");
  await expect(once).toContainText("Add the webhook in Paymob");
  await expect(once.getByLabel("Webhook URL", { exact: true })).toHaveValue("https://api.example.test/v1/webhooks/paymob/abc123");
  await expect(once.getByRole("button", { name: "Copy webhook url" })).toBeVisible();
  await expect(card).toContainText("Connected");
  expect(urls.some((u) => u.includes(SECRET))).toBe(false);
  // The secret is gone from the page, and the webhook address goes once it is dismissed.
  expect(await page.content()).not.toContain(SECRET);
  await once.getByRole("button", { name: "I have added it to Paymob" }).click();
  await expect(once).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("gateway-webhook-once")).toHaveCount(0);
});

test("a refused secret shows the server's plain sentence; a server fault shows a plain fallback with no code", async ({ page }) => {
  let fail = 400;
  await open(page, {
    [`GET ${scope}/integrations/payment-gateways`]: { json: list() },
    [`POST ${scope}/integrations/payment-gateways/kashier/connect`]: () => (fail === 400
      ? { status: 400, json: { error: { code: "VALIDATION_ERROR", message: "That key is not valid." } } }
      : { status: 500, json: { error: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } }),
  });
  const card = page.getByTestId("gateway-kashier");
  await card.getByLabel("Kashier Payment API Key").fill(SECRET);
  await card.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(card.getByRole("alert")).toContainText("That key is not valid.");
  fail = 500;
  await card.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(card.getByRole("alert")).toContainText("Kashier could not be connected.");
  await expect(card.getByRole("alert")).not.toContainText("INTERNAL_ERROR");
});

test("disconnecting asks first, then disconnects", async ({ page }) => {
  let current = list({ gateways: [{ provider: "PAYMOB", secretLabel: "HMAC secret", status: "ACTIVE", connectedAt: new Date().toISOString() }, { provider: "KASHIER", secretLabel: "Payment API Key", status: "NOT_CONNECTED", connectedAt: null }] });
  let disconnected = 0;
  await open(page, {
    [`GET ${scope}/integrations/payment-gateways`]: () => ({ json: current }),
    [`POST ${scope}/integrations/payment-gateways/paymob/disconnect`]: () => { disconnected += 1; current = list(); return { json: { disconnected: true } }; },
  });
  const card = page.getByTestId("gateway-paymob");
  await expect(card).toContainText("Connected");
  await expect(card.getByLabel("Paymob HMAC secret")).toHaveCount(0);
  await card.getByRole("button", { name: "Disconnect", exact: true }).click();
  expect(disconnected).toBe(0);
  await card.getByRole("button", { name: "Cancel" }).click();
  expect(disconnected).toBe(0);
  await card.getByRole("button", { name: "Disconnect", exact: true }).click();
  await card.getByRole("button", { name: "Yes, disconnect" }).click();
  await expect.poll(() => disconnected).toBe(1);
  await expect(card).toContainText("Not connected");
  await expect(card.getByLabel("Paymob HMAC secret")).toBeVisible();
});

test("a member cannot connect or disconnect", async ({ page }) => {
  await open(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } }, [`GET ${scope}/integrations/payment-gateways`]: { json: list() } });
  const card = page.getByTestId("gateway-paymob");
  await expect(card).toContainText("Only a store owner or admin can connect Paymob.");
  await expect(card.getByLabel("Paymob HMAC secret")).toHaveCount(0);
});

test("a read that fails says so plainly and can be retried", async ({ page }) => {
  let ok = false;
  await open(page, { [`GET ${scope}/integrations/payment-gateways`]: () => (ok ? { json: list() } : { status: 500, json: { error: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } }) });
  const err = page.getByTestId("payment-gateways-error");
  await expect(err).toContainText("We couldn’t check your payment gateways.");
  await expect(err).not.toContainText("INTERNAL_ERROR");
  ok = true;
  await err.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("gateway-paymob")).toBeVisible();
});
