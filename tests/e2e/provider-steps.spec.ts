import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { goLive } from "./helpers/live";

const scope = `/v1/stores/${testStore.id}`;
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const tiktok = (over: Record<string, unknown> = {}) => ({ json: { status: "DISCONNECTED", selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [], businessCenterId: null, lastSyncedAt: null, ...over } });
const connectedTikTok = (accounts: boolean, synced = true) => tiktok({ status: "ACTIVE", selectedAdvertiserIds: accounts ? ["adv1"] : [], lastSyncedAt: synced ? ago(3) : null });
const google = (over: Record<string, unknown> = {}) => ({ json: { id: "g1", status: "DISCONNECTED", selectedCustomerIds: [], scopes: [], apiVersion: "v25", lastSyncedAt: null, lastSyncStatus: null, lastSyncError: null, ...over } });
const connectedGoogle = (over: Record<string, unknown> = {}) => google({ status: "ACTIVE", selectedCustomerIds: ["1111111111"], lastSyncedAt: ago(4), lastSyncStatus: "SUCCEEDED", ...over });
const destinations = (provider: string, mode: string | null) => ({ json: { items: mode ? [{ id: "d1", provider, externalId: "px1", displayName: "Main pixel", status: "ACTIVE", configJson: { deliveryMode: mode } }] : [] } });
const setupOptions = (provider: string) => ({ json: { provider, automaticSetupAvailable: true, ready: true, needsPermission: false, needsAdAccountSelection: false, options: [{ id: "px1", name: "Main pixel", accountName: "Main ad account" }] } });

async function open(page: Page, name: string, routes: Record<string, unknown>, role?: string) {
  await installSignedInApiMock(page, {
    [`GET ${scope}/integrations/meta/status`]: { json: { connected: false, configured: false, status: "DISCONNECTED", connection: null, adAccounts: [], catalogs: [] } },
    [`GET ${scope}/integrations/google-ads/status`]: google(),
    [`GET ${scope}/integrations/tiktok/status`]: tiktok(),
    [`GET ${scope}/conversion-delivery/setup-options`]: setupOptions("TIKTOK"),
    [`GET ${scope}/conversion-delivery/destinations`]: destinations("TIKTOK", null),
    ...(role ? { "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } } } : {}),
    ...routes,
  } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await expect(page.getByRole("region", { name })).toBeVisible();
}
const card = (page: Page, name: string) => page.getByRole("region", { name });
const step = (page: Page, name: string, id: string) => card(page, name).locator(`li[data-step="${id}"]`);

/* TikTok */
const T = "TikTok connection";

test("TikTok, nothing yet: connecting is the open step and the others are collapsed", async ({ page }) => {
  await open(page, T, {});
  await expect(card(page, T).getByRole("heading", { level: 2, name: "TikTok" })).toBeVisible();
  await expect(card(page, T)).toContainText("Not connected");
  await expect(step(page, T, "connect")).toHaveAttribute("data-state", "current");
  await expect(step(page, T, "choose")).toHaveAttribute("data-state", "later");
  await expect(step(page, T, "health")).toHaveAttribute("data-state", "later");
  await expect(step(page, T, "connect").getByRole("button", { name: "Connect TikTok", exact: true })).toBeVisible();
  await expect(step(page, T, "choose").getByText("Connect your TikTok account first.")).toBeHidden();
});

test("TikTok, a collapsed step opens from the keyboard", async ({ page }) => {
  await open(page, T, {});
  const summary = step(page, T, "choose").locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(step(page, T, "choose").getByText("Connect your TikTok account first.")).toBeVisible();
});

test("TikTok, connected with no ad account: choosing the ad account is the current step", async ({ page }) => {
  await open(page, T, { [`GET ${scope}/integrations/tiktok/status`]: connectedTikTok(false) });
  await expect(card(page, T)).toContainText("Finish setup");
  await expect(step(page, T, "connect")).toHaveAttribute("data-state", "done");
  await expect(step(page, T, "choose")).toHaveAttribute("data-state", "current");
  await expect(step(page, T, "choose").getByRole("button", { name: "Choose ad account" })).toBeVisible();
});

test("TikTok, ad account saved and no pixel yet: the pixel is the step to do, from the server's options", async ({ page }) => {
  await open(page, T, { [`GET ${scope}/integrations/tiktok/status`]: connectedTikTok(true, false) });
  await expect(step(page, T, "choose")).toHaveAttribute("data-state", "current");
  const picker = step(page, T, "choose").getByLabel("TikTok pixel");
  await expect(picker).toBeVisible();
  await expect(picker.locator("option")).toContainText(["Choose the pixel used by this store", "Main pixel"]);
  await expect(step(page, T, "health")).toHaveAttribute("data-state", "later");
});

test("TikTok, ad account, live pixel and reports read: all steps done, Connected, and the last step links to delivery results", async ({ page }) => {
  await open(page, T, { [`GET ${scope}/integrations/tiktok/status`]: connectedTikTok(true), [`GET ${scope}/conversion-delivery/destinations`]: destinations("TIKTOK", "LIVE") });
  await expect(card(page, T).locator('li[data-state="done"]')).toHaveCount(3);
  await expect(card(page, T)).toContainText("Connected");
  await expect(step(page, T, "health")).toContainText("Reports refreshed");
  await step(page, T, "health").locator("summary").click();
  await expect(step(page, T, "health").getByRole("link", { name: "View delivery results" })).toHaveAttribute("href", "/app/events");
  await expect(step(page, T, "health")).toContainText("Live event sharing is on.");
});

test("TikTok, a failed save shows a plain sentence, never a code or a provider number", async ({ page }) => {
  await open(page, T, {
    [`GET ${scope}/integrations/tiktok/status`]: connectedTikTok(false),
    [`GET ${scope}/integrations/tiktok/assets`]: { json: { businessCenters: [], advertisers: [{ advertiserId: "adv1", name: "Main ad account", currency: "USD" }], catalogs: [] } },
    [`POST ${scope}/integrations/tiktok/configure`]: { status: 502, json: { error: { code: "TIKTOK_PROVIDER_ERROR", message: "TIKTOK_PROVIDER_ERROR", details: { providerCode: 40105 } } } },
  });
  await step(page, T, "choose").getByRole("button", { name: "Choose ad account" }).click();
  await card(page, T).getByRole("checkbox", { name: /Main ad account/ }).check();
  await card(page, T).getByRole("button", { name: "Save ad account selection" }).click();
  await expect(card(page, T)).toContainText("TikTok could not complete that.");
  await expect(card(page, T)).not.toContainText("TIKTOK_PROVIDER_ERROR");
  await expect(card(page, T)).not.toContainText("40105");
});

test("TikTok, a member sees no connect, change or disconnect buttons", async ({ page }) => {
  await open(page, T, { [`GET ${scope}/integrations/tiktok/status`]: connectedTikTok(true) }, "MEMBER");
  await expect(card(page, T).getByRole("button", { name: /Disconnect|Choose ad account|Change ad account|Connect TikTok/ })).toHaveCount(0);
});

/* Google Ads (Beta) */
const G = "Google Ads (Beta)";
const gcard = (page: Page) => page.locator("#google-ads-integration");
const gstep = (page: Page, id: string) => gcard(page).locator(`li[data-step="${id}"]`);

async function openGoogle(page: Page, routes: Record<string, unknown>, role?: string) {
  await installSignedInApiMock(page, {
    [`GET ${scope}/integrations/meta/status`]: { json: { connected: false, configured: false, status: "DISCONNECTED", connection: null, adAccounts: [], catalogs: [] } },
    [`GET ${scope}/integrations/tiktok/status`]: tiktok(),
    ...(role ? { "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } } } : {}),
    ...routes,
  } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await expect(gcard(page)).toBeVisible();
}

test("Google Ads, nothing yet: keeps its Beta name, connecting is the open step", async ({ page }) => {
  await openGoogle(page, { [`GET ${scope}/integrations/google-ads/status`]: google() });
  await expect(gcard(page).getByRole("heading", { level: 2, name: G })).toBeVisible();
  await expect(gcard(page)).toContainText("Beta");
  await expect(gcard(page)).toContainText("Not connected");
  await expect(gstep(page, "connect")).toHaveAttribute("data-state", "current");
  for (const id of ["choose", "sync", "health"]) await expect(gstep(page, id)).toHaveAttribute("data-state", "later");
  await expect(gstep(page, "connect").getByRole("button", { name: "Connect Google Ads" })).toBeVisible();
  await expect(gcard(page)).toContainText("Not Shopify orders or revenue");
});

test("Google Ads, connected with no accounts chosen: choosing accounts is the current step", async ({ page }) => {
  await openGoogle(page, { [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle({ selectedCustomerIds: [], lastSyncedAt: null, lastSyncStatus: null }) });
  await expect(gcard(page)).toContainText("Finish setup");
  await expect(gstep(page, "connect")).toHaveAttribute("data-state", "done");
  await expect(gstep(page, "choose")).toHaveAttribute("data-state", "current");
  await expect(gstep(page, "choose").getByRole("button", { name: "Choose accounts" })).toBeVisible();
  await expect(gstep(page, "sync")).toHaveAttribute("data-state", "later");
});

test("Google Ads, accounts chosen and never refreshed: refreshing is the current step and sends the mode it names", async ({ page }) => {
  let body: unknown = null;
  await openGoogle(page, {
    [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle({ lastSyncedAt: null, lastSyncStatus: null }),
    [`POST ${scope}/integrations/google-ads/sync`]: (r: { postData(): string | null }) => { body = JSON.parse(r.postData() ?? "{}"); return { json: { status: "QUEUED" } }; },
  });
  await expect(gstep(page, "sync")).toHaveAttribute("data-state", "current");
  await gstep(page, "sync").getByRole("button", { name: "Sync recent 35 days" }).click();
  await expect.poll(() => body).toEqual({ mode: "INCREMENTAL" });
});

test("Google Ads, everything done: the last step is open and says Google's numbers are not Shopify revenue", async ({ page }) => {
  await openGoogle(page, { [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle() });
  await expect(gstep(page, "connect")).toHaveAttribute("data-state", "done");
  await expect(gstep(page, "choose")).toHaveAttribute("data-state", "done");
  await expect(gstep(page, "sync")).toHaveAttribute("data-state", "done");
  await expect(gstep(page, "health")).toHaveAttribute("data-state", "current");
  await expect(gstep(page, "health")).toContainText("Google’s numbers stay Google’s.");
  await expect(gstep(page, "health")).toContainText("never shows them as Shopify orders or revenue");
  await expect(gcard(page)).not.toContainText("API version");
  await expect(gcard(page)).not.toContainText("v25");
});

test("Google Ads, a failed refresh and a failed latest sync read as plain sentences, with no codes", async ({ page }) => {
  await openGoogle(page, {
    [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle({ lastSyncStatus: "FAILED", lastSyncError: "GOOGLE_ADS_QUOTA_EXCEEDED" }),
    [`POST ${scope}/integrations/google-ads/sync`]: { status: 500, json: { error: { code: "GOOGLE_ADS_INTERNAL", message: "GOOGLE_ADS_INTERNAL" } } },
  });
  await expect(gstep(page, "sync")).toContainText("Google Ads sync failed.");
  await expect(gstep(page, "sync")).not.toContainText("GOOGLE_ADS_QUOTA_EXCEEDED");
  await gstep(page, "sync").getByRole("button", { name: "Sync recent 35 days" }).click();
  await expect(gcard(page)).toContainText("Google Ads data could not be refreshed.");
  await expect(gcard(page)).not.toContainText("GOOGLE_ADS_INTERNAL");
});

test("Google Ads, access to renew: reauthorizing is offered in the connect step", async ({ page }) => {
  await openGoogle(page, { [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle({ status: "REAUTH_REQUIRED" }) });
  await expect(gcard(page)).toContainText("Reconnect needed");
  await expect(gstep(page, "connect")).toHaveAttribute("data-state", "current");
  await expect(gstep(page, "connect").getByRole("button", { name: "Reauthorize Google Ads" })).toBeVisible();
});

test("Google Ads, a member sees no buttons that change the connection", async ({ page }) => {
  await openGoogle(page, { [`GET ${scope}/integrations/google-ads/status`]: connectedGoogle() }, "MEMBER");
  await gstep(page, "sync").locator("summary").click();
  await expect(gcard(page).getByRole("button", { name: /Disconnect|Choose accounts|Sync recent|Historical|Reauthorize|Connect Google Ads/ })).toHaveCount(0);
});
