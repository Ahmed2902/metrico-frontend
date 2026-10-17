import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore, testSession, testBillingState } from "./helpers/mock-api";

const scope = `/v1/stores/${testStore.id}`;
async function setup(page: Page, role = "OWNER", initiallyConnected = false, rejectToken = false, selectedProvider: "META" | "TIKTOK" | null = null) {
  let connected = initiallyConnected;
  const requests: Array<{ path: string; body: Record<string, unknown> }> = [];
  const destination = { id: "manual-dataset", provider: "META", externalId: "987654321", status: "ACTIVE", configJson: { deliveryMode: "SHADOW" } };
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": { json: { ...testSession, storeId: testStore.id } },
    [`GET ${scope}/billing`]: { json: selectedProvider ? {
      ...testBillingState, essentialsAdProvider: selectedProvider,
      entitlements: { ...testBillingState.entitlements, maxAdChannels: 1, serverSideConversions: "SELECTED_PROVIDER" },
    } : testBillingState },
    [`GET ${scope}/integrations/google-ads/status`]: { json: { status: "DISCONNECTED" } },
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, role, metaConnection: { status: connected ? "ACTIVE" : "DISCONNECTED", lastSyncedAt: null } }] } }),
    [`GET ${scope}/integrations/shopify/status`]: { json: { store: testStore, connection: { status: "ACTIVE", scopes: [] }, counts: { products: 0, variants: 0, orders: 0, locations: 0, inventoryLevels: 0 } } },
    [`GET ${scope}/integrations/meta/status`]: () => ({ json: { connected, configured: false, status: connected ? "ACTIVE" : "DISCONNECTED", adAccounts: [], catalogs: [], connection: connected ? { scopes: ["ads_read"], lastSyncedAt: null } : null } }),
    [`GET ${scope}/integrations/tiktok/status`]: { json: { status: "DISCONNECTED", selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [] } },
    [`GET ${scope}/conversion-delivery/destinations`]: { json: { items: [] } },
    [`POST ${scope}/integrations/meta/manual-token`]: request => {
      requests.push({ path: "manual-token", body: request.postDataJSON() });
      if (rejectToken) return { status: 403, json: { error: { code: "META_PERMISSION_DENIED", message: "The token is missing ads_read." } } };
      connected = true;
      return { json: { connectionMethod: "MANUAL_TOKEN", scopes: ["ads_read"], tokenExpiresAt: null, accessibleAdAccounts: 1 } };
    },
    [`POST ${scope}/integrations/meta/manual-capi`]: request => {
      requests.push({ path: "manual-capi", body: request.postDataJSON() });
      return { json: destination };
    },
    [`POST ${scope}/conversion-delivery/destinations/manual-dataset/test`]: request => {
      requests.push({ path: "test", body: request.postDataJSON() });
      return { json: { provider: "META", status: "TEST_EVENT_ACCEPTED", testId: "metrico-test:example", liveDeliveryVerified: false } };
    },
    [`POST ${scope}/integrations/meta/install`]: () => { throw new Error("Manual setup must not start OAuth"); },
  });
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection", exact: true });
  await expect(card).toBeVisible();
  if (role !== "MEMBER") await card.getByText("Manual token testing", { exact: true }).click();
  return { card, requests };
}

test("manual reporting verifies the issued-app credentials and clears secret fields", async ({ page }, info) => {
  const { card, requests } = await setup(page);
  await card.getByLabel("Meta app ID", { exact: true }).fill("123456789");
  await card.getByLabel("Meta app secret", { exact: true }).fill("a".repeat(32));
  await card.getByLabel("Meta reporting access token", { exact: true }).fill("reporting-token-for-test");
  await card.getByRole("button", { name: "Verify and save reporting token", exact: true }).click();
  await expect(card.getByText("Reporting token verified and saved.", { exact: false })).toBeVisible();
  await expect(card.getByText("1 accessible ad account", { exact: true })).toBeVisible();
  expect(requests).toEqual([{ path: "manual-token", body: { appId: "123456789", appSecret: "a".repeat(32), accessToken: "reporting-token-for-test" } }]);
  await expect(card.getByLabel("Meta app secret", { exact: true })).toHaveValue("");
  await expect(card.getByLabel("Meta reporting access token", { exact: true })).toHaveValue("");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("reporting-token-for-test");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2)).toBe(true);
  await page.screenshot({ path: `artifacts/browser/tracking-pages/manual-meta-${info.project.name}.png`, fullPage: true });
});

test("CAPI-only setup stays in preview and sends a test only after a separate click", async ({ page }) => {
  const { card, requests } = await setup(page);
  await card.getByLabel("Meta dataset or pixel ID", { exact: true }).fill("987654321");
  await card.getByLabel("Meta CAPI access token", { exact: true }).fill("capi-token-for-test");
  await card.getByLabel("Meta test event code", { exact: true }).fill("TEST123");
  await card.getByRole("button", { name: "Save CAPI token in preview", exact: true }).click();
  await expect(card.getByText("Dataset saved in preview mode.", { exact: false })).toBeVisible();
  expect(requests).toEqual([{ path: "manual-capi", body: { datasetId: "987654321", accessToken: "capi-token-for-test", testEventCode: "TEST123" } }]);
  await expect(card.getByLabel("Meta CAPI access token", { exact: true })).toHaveValue("");
  await card.getByRole("button", { name: "Send Meta test event", exact: true }).click();
  await expect(card.getByText("Meta accepted the test event.", { exact: false })).toBeVisible();
  expect(requests.at(-1)).toEqual({ path: "test", body: { testEventCode: "TEST123" } });
  expect(requests).toHaveLength(2);
});

test("failed manual verification preserves the connected account and clears credentials", async ({ page }) => {
  const { card } = await setup(page, "OWNER", true, true);
  await card.getByLabel("Meta app ID", { exact: true }).fill("123456789");
  await card.getByLabel("Meta app secret", { exact: true }).fill("a".repeat(32));
  await card.getByLabel("Meta reporting access token", { exact: true }).fill("invalid-token-for-test");
  await card.getByRole("button", { name: "Verify and replace reporting token", exact: true }).click();
  await expect(card.getByText("The token is missing ads_read.", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Disconnect Meta account", exact: true })).toBeVisible();
  await expect(card.getByLabel("Meta app secret", { exact: true })).toHaveValue("");
});

test("members cannot access manual credential forms", async ({ page }) => {
  const { card } = await setup(page, "MEMBER");
  await expect(card.getByText("Manual token testing", { exact: true })).toHaveCount(0);
});

test("CAPI respects the selected-provider entitlement even when TikTok is disconnected", async ({ page }) => {
  const { card, requests } = await setup(page, "OWNER", false, false, "TIKTOK");
  await expect(card.getByText("Server events require an active plan that includes Meta.", { exact: false })).toBeVisible();
  await expect(card.getByRole("button", { name: "Save CAPI token in preview", exact: true })).toBeDisabled();
  await expect(card.getByRole("button", { name: "Verify and save reporting token", exact: true })).toBeEnabled();
  expect(requests).toEqual([]);
});
