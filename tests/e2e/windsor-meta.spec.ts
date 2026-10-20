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
  await expect(page.getByRole("region", { name: "Meta via Windsor connection" })).toBeVisible();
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
  accounts: Array<{id: string; name: string}>; reportingEnabled: boolean;
  lastSyncAt: string | null; nextSyncAt: string; lastError: string | null;
};
async function setup(page: Parameters<typeof installSignedInApiMock>[0], role = "OWNER") {
  let connection: Connection | null = null;
  const calls: Array<{method: string; path: string; body: unknown}> = [];
  const state = () => ({ configured: true, connection, capiSupported: false });
  await page.addInitScript(() => { window.open = () => null; });
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${root}`]: () => ({ json: state() }),
    [`POST ${root}/authorize`]: request => {
      calls.push({ method: request.method(), path: "authorize", body: request.postDataJSON() });
      connection = { connected: false, pending: true, accountId: null, accounts: [], reportingEnabled: false, lastSyncAt: null, nextSyncAt: "2026-10-20", lastError: null };
      return { json: { ...state(), authorizationUrl: "https://onboard.windsor.ai/merchant-link?access_token=test-session-only" } };
    },
    [`POST ${root}/complete`]: () => {
      connection = { ...connection!, pending: false, connected: true, accounts: [{ id: "111", name: "Merchant A account" }] };
      return { json: state() };
    },
    [`POST ${root}/account`]: request => {
      calls.push({ method: request.method(), path: "account", body: request.postDataJSON() });
      connection = { ...connection!, accountId: request.postDataJSON().accountId, reportingEnabled: true };
      return { json: state() };
    },
    [`POST ${root}/sync`]: request => {
      calls.push({ method: request.method(), path: "sync", body: request.postDataJSON() });
      return { json: { ...state(), savedRows: 0 } };
    },
  });
  return calls;
}

test("merchant connects without credentials, completion is checked automatically and empty reports stay unverified", async ({ page }) => {
  await page.clock.install();
  const calls = await setup(page);
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta via Windsor connection" });
  await card.getByRole("button", { name: "Connect Meta", exact: true }).click();
  await expect(card.getByRole("link", { name: "Open Facebook connection" })).toHaveAttribute("href", /onboard\.windsor\.ai\/merchant-link/);
  await page.clock.runFor(15_000);
  await expect(card.getByLabel("Ad account for this store")).toBeVisible();
  await expect(card.getByRole("textbox")).toHaveCount(0);
  await card.getByLabel("Ad account for this store").selectOption("111");
  await card.getByRole("button", { name: "Use selected account" }).click();
  await expect(card.getByRole("link", { name: "View saved insights" })).toHaveAttribute("href", "/app/ads?source=windsor");
  await card.getByRole("button", { name: "Import insights now" }).click();
  await expect(card.getByText(/does not verify advertising activity or metric coverage/)).toBeVisible();
  expect(calls.find(c => c.path === "authorize")?.body).toEqual({});
  expect(calls.find(c => c.path === "account")?.body).toEqual({ accountId: "111" });
  expect(calls.filter(c => c.path === "sync")).toHaveLength(1);
});

test("members can inspect the connection but cannot start authorization", async ({ page }) => {
  const calls = await setup(page, "MEMBER");
  await page.goto("/app/integrations");
  const card = page.getByRole("region", { name: "Meta via Windsor connection" });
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
        window: { from: "2026-09-22", to: "2026-10-19", days: 28 }, lastSyncAt: "2026-10-20T08:00:00Z", lastError: null, reportingEnabled: true,
        coverage: { accountDays: 1, requestedDays: 28, adObservations: 1 }, summary: metrics,
        items: [{ id: level === "ad" ? "33" : level === "adset" ? "22" : "11", name: `${level} report`, currency: "EGP", campaignId: "11", campaignName: "Campaign A", adsetId: "22", adsetName: "Ad set A", daysObserved: 1, metrics }],
        pagination: { page: 1, pageSize: 25, total: 1 }, series: [{ date: "2026-10-19", metrics, reach: "80" }], observations: [], limitations: ["Saved Windsor reports only."],
      } };
    },
  });
  await page.goto("/app/ads?accountId=111&days=28");
  await expect(page).toHaveURL(/source=windsor/);
  await expect(page.getByRole("heading", { name: "Meta via Windsor", exact: true })).toBeVisible();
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
