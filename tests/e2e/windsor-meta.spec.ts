import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

const root = "/v1/stores/store_test_1/automation/windsor-meta";

test("connections omit retired transports and conversion setup without background requests", async ({ page }) => {
  const forbidden: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/\/automation\/make-meta|\/conversion-delivery|\/manual-token|\/manual-capi/.test(path)) forbidden.push(path);
  });
  await installSignedInApiMock(page, {
    [`GET ${root}`]: { json: { configured: true, connection: null, capiSupported: false } },
  });
  await page.goto("/app/integrations");
  await expect(page.getByRole("region", { name: "Meta connection" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Testing", exact: true })).toHaveCount(0);
  await expect(page.getByText("Manual token testing", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Make", { exact: true })).toHaveCount(0);
  expect(forbidden).toEqual([]);
  for (const path of ["/app/testing", "/app/make-meta", "/app/intelligence/scenarios"]) {
    expect((await page.goto(path))?.status()).toBe(404);
  }
});

type Connection = {
  connected: boolean; pending: boolean; accountId: string | null;
  accounts: Array<{id: string; name: string}>;
  lastError: string | null;
};
async function setup(page: Parameters<typeof installSignedInApiMock>[0], role = "OWNER", popupOpens = false, authorizedAccounts = [{ id: "111", name: "Merchant A account" }]) {
  let connection: Connection | null = null;
  const calls: Array<{method: string; path: string; body: unknown}> = [];
  const state = () => ({ configured: true, connection, capiSupported: false });
  await page.addInitScript(opens => {
    window.open = () => opens ? {
      opener: null,
      location: { href: "about:blank" },
      close() {},
    } as unknown as Window : null;
  }, popupOpens);
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${root}`]: () => ({ json: state() }),
    [`POST ${root}/authorize`]: request => {
      calls.push({ method: request.method(), path: "authorize", body: request.postDataJSON() });
      connection = { connected: false, pending: true, accountId: null, accounts: [], lastError: null };
      const attempt = calls.filter(call => call.path === "authorize").length;
      return { json: { ...state(), authorizationUrl: `https://onboard.windsor.ai/merchant-link?access_token=test-session-${attempt}` } };
    },
    [`POST ${root}/complete`]: () => {
      connection = { ...connection!, pending: false, connected: true, accounts: [...authorizedAccounts] };
      return { json: state() };
    },
    [`POST ${root}/account`]: request => {
      calls.push({ method: request.method(), path: "account", body: request.postDataJSON() });
      connection = { ...connection!, accountId: request.postDataJSON().accountId };
      return { json: state() };
    },
  });
  return calls;
}

test("the normal Meta button uses Windsor, selects the only authorized account and has no report-import controls", async ({ page }) => {
  await page.clock.install();
  const calls = await setup(page);
  const forbidden: string[] = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (/\/integrations\/meta\/(status|install|assets|sync)|\/windsor-meta\/(sync|settings)/.test(path)) forbidden.push(path);
  });
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection", exact: true });
  await expect(page.getByRole("heading", { name: "Meta", exact: true })).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Meta via Windsor", exact: true })).toHaveCount(0);
  await card.getByRole("button", { name: "Connect Meta", exact: true }).click();
  await expect(card.getByRole("link", { name: "Open Facebook connection" })).toHaveAttribute("href", /onboard\.windsor\.ai\/merchant-link/);
  await page.reload();
  await expect(card.getByText(/Checking automatically/)).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(card.getByRole("link", { name: "View Meta insights" })).toHaveAttribute("href", "/app/ads?source=windsor");
  await expect(card.getByRole("textbox")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Import insights now" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Check connection" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: /daily imports/ })).toHaveCount(0);
  expect(calls.find(c => c.path === "authorize")?.body).toEqual({});
  expect(calls.find(c => c.path === "account")?.body).toEqual({ accountId: "111" });
  expect(forbidden).toEqual([]);
});

test("a successful popup handoff hides the consumed link and offers a fresh authorization attempt", async ({ page }) => {
  await page.clock.install();
  const calls = await setup(page, "OWNER", true);
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection" });
  await card.getByRole("button", { name: "Connect Meta", exact: true }).click();
  await expect(card.getByRole("button", { name: "Start new connection", exact: true })).toBeEnabled();
  await expect(card.getByRole("link", { name: "Open Facebook connection" })).toHaveCount(0);
  await card.getByRole("button", { name: "Start new connection", exact: true }).click();
  await expect.poll(() => calls.filter(call => call.path === "authorize").length).toBe(2);
  await expect(card.getByRole("link", { name: "Open Facebook connection" })).toHaveCount(0);
});

test("a blocked popup exposes a single-use fallback and retries replace it with a fresh link", async ({ page }) => {
  await page.clock.install();
  const calls = await setup(page);
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection" });
  await card.getByRole("button", { name: "Connect Meta", exact: true }).click();
  const link = card.getByRole("link", { name: "Open Facebook connection" });
  await expect(link).toHaveAttribute("href", /test-session-1$/);
  // Prevent external navigation while exercising the real React click handler.
  await link.evaluate(element => element.addEventListener("click", event => event.preventDefault()));
  await link.click();
  await expect(link).toHaveCount(0);
  await card.getByRole("button", { name: "Start new connection", exact: true }).click();
  await expect(link).toHaveAttribute("href", /test-session-2$/);
  expect(calls.filter(call => call.path === "authorize")).toHaveLength(2);
});

test("merchants choose between authorized accounts and changing Facebook login clears the previous choice", async ({ page }) => {
  await page.clock.install();
  const allowed = [{ id: "111", name: "First account" }, { id: "222", name: "Second account" }];
  const calls = await setup(page, "OWNER", false, allowed);
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection", exact: true });
  await card.getByRole("button", { name: "Connect Meta", exact: true }).click();
  await expect(card.getByText(/Checking automatically/)).toBeVisible();
  await page.clock.runFor(15_000);
  const select = card.getByLabel("Ad account for this store");
  await expect(select).toBeVisible();
  expect(calls.filter(call => call.path === "account")).toHaveLength(0);
  await select.selectOption("222");
  await card.getByRole("button", { name: "Use selected account", exact: true }).click();
  await expect(card.getByRole("link", { name: "View Meta insights" })).toBeVisible();
  allowed.splice(0, allowed.length, { id: "333", name: "New login first" }, { id: "444", name: "New login second" });
  await card.getByRole("button", { name: "Connect another Facebook account", exact: true }).click();
  await expect(card.getByRole("button", { name: "Start new connection", exact: true })).toBeEnabled();
  await expect(card.getByText(/Checking automatically/)).toBeVisible();
  await page.clock.runFor(15_000);
  await expect(select).toHaveValue("");
  await expect(select.getByRole("option", { name: "Second account · 222", exact: true })).toHaveCount(0);
  await select.selectOption("444");
  await card.getByRole("button", { name: "Use selected account", exact: true }).click();
  await expect.poll(() => calls.filter(call => call.path === "account").at(-1)?.body).toEqual({ accountId: "444" });
});

test("members can inspect the connection but cannot start authorization", async ({ page }) => {
  const calls = await setup(page, "MEMBER");
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta connection" });
  await expect(card.getByText("Only store owners and admins can change this connection.")).toBeVisible();
  await expect(card.getByRole("button", { name: "Connect Meta" })).toHaveCount(0);
  expect(calls).toEqual([]);
});

test("Windsor hierarchy navigation preserves source and account and only reads saved reports", async ({ page }) => {
  const calls: string[] = [];
  const metrics = { spend: "20", impressions: "100", clicks: "4", ctr: "4", cpc: "5", websitePurchases: null, websitePurchaseValue: null, websiteRoas: null };
  await installSignedInApiMock(page, {
    [`GET ${root}/insights`]: request => {
      calls.push(request.method());
      const query = new URL(request.url()).searchParams;
      expect(query.get("accountId")).toBe("111");
      expect(query.get("days")).toBe("28");
      const level = query.get("level") ?? "campaign";
      return { json: {
        source: "META_VIA_WINDSOR", accountId: "111", accounts: [{ accountId: "111", currency: "EGP" }], currency: "EGP",
        window: { from: "2026-09-22", to: "2026-10-19", days: 28 }, lastSyncAt: "2026-10-20T08:00:00Z", lastError: null, deliveryMode: "WINDSOR_DESTINATION",
        coverage: { accountDays: 1, requestedDays: 28, adObservations: 1 }, summary: metrics,
        items: [{ id: level === "ad" ? "33" : level === "adset" ? "22" : "11", name: `${level} report`, currency: "EGP", campaignId: "11", campaignName: "Campaign A", adsetId: "22", adsetName: "Ad set A", daysObserved: 1, metrics }],
        pagination: { page: 1, pageSize: 25, total: 1 }, series: [{ date: "2026-10-19", metrics, reach: "80" }], observations: [], limitations: ["Saved Windsor reports only."],
      } };
    },
  });
  await page.goto("/app/ads?accountId=111&days=28");
  await expect(page).toHaveURL(/source=windsor/);
  await expect(page.getByRole("heading", { name: "Meta", exact: true })).toBeVisible();
  for (const [name, path, level] of [["Campaigns", "campaigns", "campaign"], ["Groups", "groups", "adset"], ["Ads", "ads", "ad"]]) {
    await page.getByRole("navigation", { name: "Marketing views" }).getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/app/ads/${path}\\?`));
    await expect(page).toHaveURL(/source=windsor/);
    await expect(page).toHaveURL(/accountId=111/);
    await expect(page.getByRole("link", { name: `${level} report`, exact: true })).toBeVisible();
  }
  await page.getByRole("link", { name: "ad report", exact: true }).click();
  await expect(page).toHaveURL(/\/ads\/33\?source=windsor/);
  await page.getByRole("button", { name: "Refresh saved reports" }).click();
  expect(calls.length).toBeGreaterThan(3);
  expect(calls.every(method => method === "GET")).toBe(true);
});
