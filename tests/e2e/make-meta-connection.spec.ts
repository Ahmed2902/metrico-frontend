import { expect, test } from "@playwright/test";
import {
  installSignedInApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";

const root = "/v1/stores/store_test_1/automation/make-meta";
async function setup(
  page: Parameters<typeof installSignedInApiMock>[0],
  role = "OWNER",
  connected = false,
) {
  let connection: Record<string, unknown> | null = connected
    ? {
        connected: true,
        zone: "eu2",
        teamId: 111,
        verifiedAt: "2026-10-19T09:00:00Z",
        capiTestedAt: null,
        accountId: "act_999",
        pixelId: "888",
        reportingEnabled: false,
        capiEnabled: false,
        funnelEvents: false,
        dailyEventLimit: 100,
        lastSyncAt: null,
        nextSyncAt: "2026-10-20T09:00:00Z",
        lastError: null,
        insightsUrl: "https://eu2.make.com/111/scenarios/301/edit",
        capiUrl: "https://eu2.make.com/111/scenarios/302/edit",
      }
    : null;
  const calls: Array<{ path: string; body: unknown }> = [];
  const state = () => ({
    connection,
    usage: { insightsAttempts: 0, capiAttempts: 0 },
    facts: [],
    deliveries: [],
  });
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": {
      json: { ...testSession, storeId: testStore.id },
    },
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    "GET /v1/stores/store_test_1/integrations/shopify/status": {
      json: {
        store: testStore,
        connection: {
          status: "ACTIVE",
          scopes: ["read_orders"],
          apiVersion: "2026-07",
          installedAt: "2026-09-01",
          lastSyncedAt: null,
        },
        counts: {
          products: 2,
          variants: 2,
          inventoryLevels: 1,
          locations: 1,
          orders: 1,
        },
        orderHistory: { status: "SUCCEEDED" },
        reconciliation: null,
      },
    },
    "GET /v1/stores/store_test_1/pixel/status": {
      json: { status: "NOT_INSTALLED" },
    },
    [`GET ${root}`]: () => ({ json: state() }),
    [`POST ${root}/connect`]: (request) => {
      calls.push({ path: "connect", body: request.postDataJSON() });
      const body = request.postDataJSON();
      connection = {
        connected: true,
        zone: body.zone,
        teamId: body.teamId,
        verifiedAt: null,
        capiTestedAt: null,
        accountId: null,
        pixelId: null,
        reportingEnabled: false,
        capiEnabled: false,
        funnelEvents: false,
        dailyEventLimit: 100,
        lastSyncAt: null,
        nextSyncAt: "2026-10-20",
        insightsUrl: null,
        capiUrl: null,
      };
      return { json: state() };
    },
    [`POST ${root}/scenarios`]: () => {
      connection = {
        ...connection,
        insightsUrl: "https://eu2.make.com/111/scenarios/301/edit",
        capiUrl: "https://eu2.make.com/111/scenarios/302/edit",
      };
      return { json: state() };
    },
    [`POST ${root}/verify`]: () => {
      connection = {
        ...connection,
        verifiedAt: "2026-10-19T09:00:00Z",
        accountId: "act_999",
        pixelId: "888",
      };
      return { json: state() };
    },
    [`POST ${root}/test-capi`]: (request) => {
      calls.push({ path: "test-capi", body: request.postDataJSON() });
      connection = { ...connection, capiTestedAt: "2026-10-19T09:01:00Z" };
      return {
        json: {
          ok: true,
          eventId: "metrico:synthetic:merchant-a",
          notice: "Find this synthetic PageView in Meta Test Events.",
        },
      };
    },
    [`PATCH ${root}/settings`]: (request) => {
      calls.push({ path: "settings", body: request.postDataJSON() });
      connection = { ...connection, ...request.postDataJSON() };
      return { json: state() };
    },
    [`POST ${root}/sync`]: (request) => {
      calls.push({ path: "sync", body: request.postDataJSON() });
      return { json: { savedRows: 0, ...state() } };
    },
  });
  return calls;
}
test("merchant-owned setup, explicit tests and purchase-first limits work on desktop and mobile", async ({
  page,
}, info) => {
  const calls = await setup(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/automation/make-meta"))
      requests.push(r.method() + " " + r.url());
  });
  await page.goto("/app/integrations");
  await expect(
    page.getByRole("button", { name: "Connect Meta through Make" }),
  ).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: "Connect Meta through Make" }).click();
  await page.getByLabel("Make region").selectOption("eu2");
  await page.getByLabel("Make team ID").fill("111");
  await page.getByLabel("Make API token").fill("merchant-owned-private-token");
  await page.getByRole("button", { name: "Connect my Make workspace" }).click();
  await expect(page.getByLabel("Make API token")).toHaveCount(0);
  expect(calls[0]).toEqual({
    path: "connect",
    body: {
      zone: "eu2",
      teamId: 111,
      apiToken: "merchant-owned-private-token",
    },
  });
  await page
    .getByRole("button", { name: "Create my two Make scenarios" })
    .click();
  await expect(
    page.getByRole("link", { name: "Open my Insights scenario" }),
  ).toHaveAttribute("href", "https://eu2.make.com/111/scenarios/301/edit");
  await page
    .getByRole("button", { name: "Verify my Meta connections" })
    .click();
  await expect(
    page.getByText("Ad account: act_999", { exact: true }),
  ).toBeVisible();
  const live = page.getByRole("checkbox", {
    name: "Send permitted purchases through CAPI",
  });
  await expect(live).toBeDisabled();
  await page.getByLabel("Meta test event code").fill("TEST123");
  await page.getByRole("button", { name: "Send synthetic CAPI test" }).click();
  await expect(live).toBeEnabled();
  await expect(page.getByLabel("Meta test event code")).toHaveValue("");
  await live.check();
  const save = page.getByRole("button", { name: "Save automation settings" });
  await expect(save).toBeDisabled();
  await page
    .getByRole("checkbox", {
      name: /I have disabled other browser and server trackers/,
    })
    .check();
  await save.click();
  expect(calls.find((x) => x.path === "settings")?.body).toMatchObject({
    capiEnabled: true,
    funnelEvents: false,
    dailyEventLimit: 100,
    overlapConfirmed: true,
  });
  expect(calls.filter((x) => x.path === "sync")).toHaveLength(0);
  expect(
    await page.evaluate(
      () =>
        !JSON.stringify(localStorage).includes("merchant-owned-private-token"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/browser/make-connection-${info.project.name}.png`,
    fullPage: true,
  });
});
test("members see saved status without authorization or send controls", async ({
  page,
}) => {
  await setup(page, "MEMBER", true);
  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Connect Meta through Make" }).click();
  await expect(
    page.getByText("Ad account: act_999", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send synthetic CAPI test" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Verify my Meta connections" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Disconnect Make" }),
  ).toHaveCount(0);
});
test("an explicit empty report test is successful without invented sales", async ({
  page,
}) => {
  const calls = await setup(page, "OWNER", true);
  await page.goto("/app/integrations");
  await page.getByRole("button", { name: "Connect Meta through Make" }).click();
  await page.getByRole("button", { name: "Test Insights import" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Saved 0 daily rows" }),
  ).toBeVisible();
  expect(calls.find((x) => x.path === "sync")?.body).toEqual({});
});
