import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
import { goLive } from "./helpers/live";

const scope = `/v1/stores/${testStore.id}`;
const ago = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const access = (mode: string, status: string | null) => ({ json: { mode, request: status ? { status, facebookId: "100012345678901", message: `Request ${status.toLowerCase()}`, submittedAt: ago(5), updatedAt: ago(1) } : null } });
const meta = (over: Record<string, unknown> = {}) => ({ json: { connected: false, configured: false, status: "DISCONNECTED", connection: null, adAccounts: [], catalogs: [], ...over } });
const connectedMeta = (accounts: boolean, synced = true) => meta({ connected: true, configured: accounts, status: "ACTIVE", connection: { metaBusinessId: null, lastSyncedAt: synced ? ago(3) : null }, adAccounts: accounts ? [{ metaAccountId: "act_1", name: "Main ad account" }] : [] });

async function open(page: Page, routes: Record<string, unknown>) {
  await installSignedInApiMock(page, {
    [`GET ${scope}/integrations/google-ads/status`]: { json: { status: "DISCONNECTED", selectedCustomerIds: [] } },
    [`GET ${scope}/integrations/tiktok/status`]: { json: { status: "DISCONNECTED", selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [] } },
    ...routes,
  } as never);
  await page.goto("/app/integrations");
  await goLive(page);
  await expect(page.getByRole("region", { name: "Meta connection" })).toBeVisible();
}
const card = (page: Page) => page.getByRole("region", { name: "Meta connection" });
const step = (page: Page, id: string) => card(page).locator(`li[data-step="${id}"]`);

test("nothing yet: the request step is the one open, with Connect Meta still available, and the other steps are collapsed", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", null), [`GET ${scope}/integrations/meta/status`]: meta() });
  await expect(card(page).getByRole("heading", { level: 2, name: "Meta" })).toBeVisible();
  await expect(card(page)).toContainText("Not connected");
  await expect(card(page)).toContainText("Beta");
  await expect(step(page, "request")).toHaveAttribute("data-state", "current");
  await expect(step(page, "connect")).toHaveAttribute("data-state", "later");
  await expect(step(page, "choose")).toHaveAttribute("data-state", "later");
  await expect(step(page, "health")).toHaveAttribute("data-state", "later");
  await expect(page.getByLabel("Your Facebook ID")).toBeVisible();
  await expect(page.getByRole("button", { name: "Request Meta Ads beta access" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Meta", exact: true })).toBeVisible();
  // Collapsed steps show their heading only.
  await expect(step(page, "choose").getByText("Connect your Meta account first.")).toBeHidden();
  await expect(step(page, "health").getByText("Choose an ad account and pixel first.")).toBeHidden();
});

test("a collapsed step can be opened from the keyboard", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", null), [`GET ${scope}/integrations/meta/status`]: meta() });
  const summary = step(page, "choose").locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(step(page, "choose").getByText("Connect your Meta account first.")).toBeVisible();
});

test("a pending request stays on the request step and says what was sent", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "PENDING"), [`GET ${scope}/integrations/meta/status`]: meta() });
  await expect(step(page, "request")).toHaveAttribute("data-state", "current");
  await expect(step(page, "request")).toContainText("100012345678901");
  await expect(page.getByRole("button", { name: "Send another request" })).toBeVisible();
});

test("once accepted the connect step is the open one, with what to accept in Meta first", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "ACCEPTED"), [`GET ${scope}/integrations/meta/status`]: meta() });
  await expect(step(page, "request")).toHaveAttribute("data-state", "done");
  await expect(step(page, "request")).toContainText("Accepted");
  await expect(step(page, "connect")).toHaveAttribute("data-state", "current");
  await expect(step(page, "connect")).toContainText("accept Meta's tester invitation");
  await expect(step(page, "connect").getByRole("button", { name: "Connect Meta", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Request Meta Ads beta access" })).toBeHidden();
});

test("connected with no ad account: choosing the ad account is the current step", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "ACCEPTED"), [`GET ${scope}/integrations/meta/status`]: connectedMeta(false) });
  await expect(card(page)).toContainText("Finish setup");
  await expect(step(page, "connect")).toHaveAttribute("data-state", "done");
  await expect(step(page, "choose")).toHaveAttribute("data-state", "current");
  await expect(step(page, "choose").getByRole("button", { name: "Choose ad account" })).toBeVisible();
  await expect(card(page)).toContainText("Last synced");
});

test("ad account chosen and reports read: all four steps are done, the badge says Connected, and the last step says when", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "ACCEPTED"), [`GET ${scope}/integrations/meta/status`]: connectedMeta(true) });
  await expect(card(page).locator('li[data-state="done"]')).toHaveCount(4);
  await expect(card(page)).toContainText("Connected");
  await expect(step(page, "choose")).toContainText("Main ad account");
  await expect(step(page, "health")).toContainText("Reports refreshed");
  // No pixel or event-sharing step: Meta purchase sharing is not part of the product.
  await expect(card(page)).not.toContainText("pixel");
});

test("an ad account chosen but no report read yet leaves the data step as the one to look at", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "ACCEPTED"), [`GET ${scope}/integrations/meta/status`]: connectedMeta(true, false) });
  await expect(step(page, "choose")).toHaveAttribute("data-state", "done");
  await expect(step(page, "health")).toHaveAttribute("data-state", "current");
  await expect(step(page, "health")).toContainText("has not read any campaign reports yet");
});

test("access that Meta stopped accepting asks to reconnect on the connect step", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", "ACCEPTED"), [`GET ${scope}/integrations/meta/status`]: meta({ connected: true, configured: true, status: "REAUTH_REQUIRED", connection: { metaBusinessId: null, lastSyncedAt: ago(30) }, adAccounts: [{ metaAccountId: "act_1", name: "Main ad account" }] }) });
  await expect(card(page)).toContainText("Reconnect needed");
  await expect(step(page, "connect")).toHaveAttribute("data-state", "current");
  await expect(step(page, "connect").getByRole("button", { name: "Reconnect Meta" })).toBeVisible();
});

test("with the tester gate off there is no request step", async ({ page }) => {
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("self_serve", null), [`GET ${scope}/integrations/meta/status`]: meta() });
  await expect(step(page, "request")).toHaveCount(0);
  await expect(step(page, "connect")).toHaveAttribute("data-state", "current");
  await expect(step(page, "connect").getByRole("button", { name: "Connect Meta", exact: true })).toBeVisible();
});

test("a Meta status that cannot be read says so in plain words, with no path or code, and writes nothing", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET" && r.url().includes("/integrations/meta")) writes.push(`${r.method()} ${r.url()}`); });
  await open(page, { [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", null), [`GET ${scope}/integrations/meta/status`]: { status: 500, json: { message: "ECONNRESET /v1/stores/x/integrations/meta/status", code: "INTERNAL" } } });
  await expect(card(page)).toContainText("could not read your Meta connection");
  await expect(card(page)).not.toContainText("ECONNRESET");
  await expect(card(page)).not.toContainText("/v1/");
  await expect(card(page)).not.toContainText("INTERNAL");
  expect(writes).toEqual([]);
});

test("a member who is not an owner or admin sees the steps but no request form or connect button", async ({ page }) => {
  await open(page, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "MEMBER" }] } }, [`GET ${scope}/integrations/meta/beta-access`]: access("manual_beta", null), [`GET ${scope}/integrations/meta/status`]: meta() });
  await expect(step(page, "request")).toContainText("Ask a store Owner or Admin");
  await expect(page.getByRole("button", { name: "Request Meta Ads beta access" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Connect Meta", exact: true })).toHaveCount(0);
});
