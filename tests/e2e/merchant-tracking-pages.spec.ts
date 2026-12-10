import { expect, test, type Page } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";

/* Real data is the app default, and the e2e mock starts every test on demo data. These specs are about the real connections and Testing, so they start on real data. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript((id) => { try { window.sessionStorage.setItem(`metrico:data-source:${id}`, "live"); } catch { /* storage blocked */ } }, testStore.id);
});

const scope = "/v1/stores/store_test_1";
const timestamp = "2026-10-14T12:00:00.000Z";
const coverage = {
  denominator: 0,
  clickId: 0,
  browserId: 0,
  email: 0,
  phone: 0,
  externalId: 0,
  userAgent: 0,
  ip: 0,
};
async function setup(page: Page, role = "OWNER") {
  let mode = "SHADOW";
  const writes: Array<{ path: string; body: Record<string, unknown> }> = [];
  const destination = () => ({
    id: "dest-tiktok",
    provider: "TIKTOK",
    externalId: "123",
    displayName: "Store website pixel",
    status: "ACTIVE",
    configJson: {
      deliveryMode: mode,
      enhancedMatching: false,
      funnelEvents: true,
    },
  });
  await installSignedInApiMock(page, {
    [`GET /v1/stores`]: {
      json: {
        stores: [
          {
            ...testStore,
            role,
            pixelInstallation: {
              status: "ACTIVE",
              lastEventAt: timestamp,
              lastError: null,
            },
          },
        ],
      },
    },
    [`GET ${scope}/integrations/shopify/status`]: {
      json: {
        store: testStore,
        connection: { status: "ACTIVE", lastSyncedAt: timestamp, scopes: [] },
        counts: {
          products: 2,
          variants: 2,
          inventoryLevels: 2,
          locations: 1,
          orders: 3,
        },
      },
    },
    [`GET ${scope}/pixel/status`]: {
      json: {
        status: "ACTIVE",
        lastEventAt: timestamp,
        installedAt: timestamp,
        collectorUrl: "https://api.example.test/v1/pixel/events",
        requiredShopifyScopes: [],
      },
    },
    [`GET ${scope}/integrations/meta/status`]: {
      json: {
        connected: true,
        configured: true,
        status: "ACTIVE",
        adAccounts: [
          { metaAccountId: "account-a", name: "Store advertising account" },
        ],
        catalogs: [],
        connection: { scopes: [], lastSyncedAt: timestamp },
      },
    },
    [`GET ${scope}/integrations/tiktok/status`]: {
      json: {
        status: "ACTIVE",
        selectedAdvertiserIds: ["advertiser-a"],
        selectedCatalogIds: [],
        scopes: ["65", "900", "200"],
      },
    },
    [`GET ${scope}/conversion-delivery/destinations`]: () => ({
      json: { items: [destination()] },
    }),
    [`GET ${scope}/conversion-delivery/setup-options`]: {
      json: {
        provider: "TIKTOK",
        automaticSetupAvailable: true,
        needsPermission: false,
        needsAdAccountSelection: false,
        options: [
          {
            id: "option-a",
            name: "Store website pixel",
            accountName: "Store advertising account",
          },
        ],
      },
    },
    [`PATCH ${scope}/conversion-delivery/destinations/dest-tiktok/signals`]: (
      request,
    ) => {
      const body = request.postDataJSON();
      writes.push({ path: new URL(request.url()).pathname, body });
      mode = body.deliveryMode;
      return { json: { updated: true } };
    },
    [`GET ${scope}/conversion-delivery/delivery-health`]: {
      json: { items: [{ provider: "TIKTOK", alerts: [] }] },
    },
    [`GET ${scope}/conversion-delivery/signal-health`]: () => ({
      json: {
        commercePurchases: 3,
        enhancedMatchingApproved: false,
        providers: [
          {
            provider: "TIKTOK",
            connection: { status: "ACTIVE", permissionAvailable: true },
            destinations: [
              {
                id: "dest-tiktok",
                name: "Store website pixel",
                active: true,
                deliveryMode: mode,
                enhancedMatching: false,
                funnelEvents: true,
              },
            ],
            facts: [
              {
                eventName: "PURCHASE",
                status: "DELIVERED",
                reasonCode: null,
                total: 1,
                lastDelivery: timestamp,
                coverage,
              },
              {
                eventName: "PRODUCT_VIEW",
                status: "DELIVERED",
                reasonCode: null,
                total: 8,
                lastDelivery: timestamp,
                coverage,
              },
              {
                eventName: "ADD_TO_CART",
                status: "RETRY",
                reasonCode: "PROVIDER_RETRY",
                total: 3,
                lastDelivery: null,
                coverage,
              },
              {
                eventName: "BEGIN_CHECKOUT",
                status: "SKIPPED",
                reasonCode: "SHADOW_MODE",
                total: 2,
                lastDelivery: null,
                coverage,
              },
            ],
            funnel: [
              { eventName: "PRODUCT_VIEW", collected: 20 },
              { eventName: "ADD_TO_CART", collected: 6 },
              { eventName: "BEGIN_CHECKOUT", collected: 4 },
            ],
          },
        ],
      },
    }),
  });
  return { writes };
}

test("connections show three focused cards and do not mount testing or diagnostics", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/integrations");
  await expect(
    page.getByRole("heading", { name: "Connections", exact: true }),
  ).toBeVisible();
  for (const name of [
    "Shopify connection",
    "Storefront tracking",
    "TikTok connection",
  ])
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Test your ad channels" }),
  ).toHaveCount(0);
  await expect(
    page.getByText(/To enable browser signals, open Online Store/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Conversion signals" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 2,
    ),
  ).toBe(true);
});

test("live activation requires a deliberate ownership confirmation", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto("/app/integrations");
  const meta = page.getByRole("region", {
    name: "TikTok connection",
    exact: true,
  });
  const activate = meta.getByRole("button", {
    name: "Enable live event sharing",
    exact: true,
  });
  await expect(activate).toBeDisabled();
  expect(state.writes).toHaveLength(0);
  await meta
    .getByRole("checkbox", {
      name: "I checked other trackers and want Metrico to send events to this pixel.",
    })
    .check();
  await activate.click();
  // The pixel step is done once sharing is live, so the card moves on to the delivery step.
  await expect(meta.locator('li[data-step="choose"]')).toHaveAttribute("data-state", "done");
  await expect(
    meta.getByText("Live event sharing is on.", { exact: false }),
  ).toBeVisible();
  expect(state.writes).toEqual([
    {
      path: `/api/backend${scope}/conversion-delivery/destinations/dest-tiktok/signals`,
      body: {
        enhancedMatching: false,
        funnelEvents: true,
        overlapPolicy: "STRIDE_EXCLUSIVE",
        deliveryMode: "LIVE",
      },
    },
  ]);
});

test("Events bookmarks resolve to connection setup without test controls", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/events");
  await expect(page).toHaveURL(/app\/integrations$/);
  await expect(
    page.getByRole("heading", { name: "Connections", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send TikTok test event", exact: true }),
  ).toHaveCount(0);
});

test("review checks appear only on Testing and do not send a test on page load", async ({
  page,
}, info) => {
  await setup(page);
  const testRequests: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /conversion-delivery.*\/test/.test(request.url())
    )
      testRequests.push(request.url());
  });
  await page.goto("/app/testing");
  await expect(
    page.getByRole("heading", { name: "Test your setup", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Test orders", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Send TikTok test purchase",
      exact: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("heading", { name: "Recent event deliveries" }),
  ).toHaveCount(0);
  expect(testRequests).toHaveLength(0);
  await page.screenshot({
    path: `artifacts/browser/tracking-pages/testing-${info.project.name}.png`,
    fullPage: true,
  });
});

test("members cannot open review test controls", async ({ page }) => {
  await setup(page, "MEMBER");
  await page.goto("/app/testing");
  await expect(
    page.getByText("Testing is available to store owners and admins.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send TikTok test event" }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Tracking pages" })
      .getByRole("link", { name: "Test your setup", exact: true }),
  ).toHaveCount(0);
});

for (const provider of ["tiktok"] as const) {
  const name = "TikTok";
  test(`${name}: disconnects the whole login and can reconnect another account`, async ({
    page,
  }) => {
    await setup(page);
    if (provider === "tiktok")
      await page.route(`**${scope}/integrations/tiktok/status`, (route) =>
        route.fulfill({
          json: {
            status: "ACTIVE",
            selectedAdvertiserIds: ["advertiser-a"],
            selectedCatalogIds: [],
            scopes: ["65", "900", "200"],
          },
        }),
      );
    let disconnected = 0;
    await page.route(
      `**${scope}/integrations/${provider}/disconnect`,
      (route) => {
        expect(route.request().method()).toBe("POST");
        disconnected += 1;
        return route.fulfill({ json: { disconnected: true } });
      },
    );
    // Keep status and session mocks stale: a successful disconnect must still show Connect.
    await page.goto("/app/integrations");
    const card = page.getByRole("region", {
      name: `${name} connection`,
      exact: true,
    });
    const button = card.getByRole("button", {
      name: `Disconnect ${name} account`,
      exact: true,
    });
    await expect(button).toBeVisible();
    page.once("dialog", (dialog) => {
      expect(dialog.message()).toContain(`entire ${name} account`);
      void dialog.dismiss();
    });
    await button.click();
    expect(disconnected).toBe(0);
    page.once("dialog", (dialog) => dialog.accept());
    await button.click();
    await expect(
      card.getByText(`${name} account disconnected.`, { exact: false }),
    ).toBeVisible();
    await expect(
      card.getByRole("button", { name: `Connect ${name}`, exact: true }),
    ).toBeVisible();
    await expect(button).toHaveCount(0);
    expect(disconnected).toBe(1);
    await expect(
      card.getByText("Connect your TikTok account first.", { exact: true }),
    ).toBeAttached();
    await expect(
      card.getByRole("button", { name: "Choose ad account", exact: true }),
    ).toHaveCount(0);
  });
}

test("failed account disconnect leaves the existing connection available", async ({
  page,
}) => {
  await setup(page);
  await page.route(`**${scope}/integrations/tiktok/disconnect`, (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          message: "Please try disconnecting again",
          code: "UNAVAILABLE",
        },
      },
    }),
  );
  await page.goto("/app/integrations");
  const meta = page.getByRole("region", {
    name: "TikTok connection",
    exact: true,
  });
  page.once("dialog", (dialog) => dialog.accept());
  await meta
    .getByRole("button", { name: "Disconnect TikTok account", exact: true })
    .click();
  await expect(
    meta.getByText("TikTok needs attention.", { exact: true }),
  ).toBeVisible();
  await expect(
    meta.getByRole("button", {
      name: "Disconnect TikTok account",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    meta.getByRole("button", { name: "Connect TikTok", exact: true }),
  ).toHaveCount(0);
});

test("pixel disconnect reflects disabled state without disconnecting the ad account", async ({
  page,
}) => {
  await setup(page);
  await page.route(`**${scope}/pixel/disconnect`, (route) =>
    route.fulfill({
      json: {
        storeId: testStore.id,
        status: "DISABLED",
        shopifyWebPixelId: null,
        remotePixelRemoved: true,
        collectorUrl: null,
        requiredShopifyScopes: [],
      },
    }),
  );
  await page.goto("/app/integrations");
  const pixel = page.getByRole("region", {
    name: "Storefront tracking",
    exact: true,
  });
  page.once("dialog", (dialog) => dialog.accept());
  await pixel
    .getByRole("button", { name: "Disconnect tracking", exact: true })
    .click();
  await expect(
    pixel.getByText("Metrico Pixel disconnected.", { exact: false }),
  ).toBeVisible();
  await expect(
    pixel.getByRole("button", { name: "Enable tracking", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Disconnect TikTok account",
      exact: true,
    }),
  ).toBeVisible();
});

test("members cannot disconnect accounts or storefront tracking", async ({
  page,
}) => {
  await setup(page, "MEMBER");
  await page.goto("/app/integrations");
  await expect(page.getByRole("button", { name: /^Disconnect/ })).toHaveCount(
    0,
  );
});

test("Shopify sync controls are visible and fit their connection card", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/integrations");
  const shopify = page.getByRole("region", {
    name: "Shopify connection",
    exact: true,
  });
  await expect(
    shopify.getByRole("button", { name: "Sync all Shopify data" }),
  ).toBeVisible();
  expect(
    await shopify.evaluate((node) => node.scrollWidth <= node.clientWidth + 1),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 2,
    ),
  ).toBe(true);
});

async function setupSimpleTesting(
  page: Page,
  options: {
    role?: string;
    empty?: boolean;
    changedSetup?: boolean;
    replaced?: boolean;
  } = {},
) {
  const writes: Array<{ path: string; body: Record<string, unknown> }> = [];
  let synced = !options.empty;
  let destinationReads = 0;
  const order = {
    id: "order-test",
    name: "#TEST-1048",
    currentTotalAmount: "98.50",
    currencyCode: "USD",
    shopifyCreatedAt: "2026-10-25T10:00:00Z",
  };
  const receipt = {
    id: "test-receipt",
    eventKey: "tiktok-test-1048",
    provider: "TIKTOK",
    status: "PENDING",
    reasonCode: null,
    testOnly: true,
    googleValidationOnly: false,
    value: "98.50",
    currencyCode: "USD",
  };
  await installSignedInApiMock(page, {
    "GET /v1/stores": {
      json: { stores: [{ ...testStore, role: options.role ?? "OWNER" }] },
    },
    [`GET ${scope}/conversion-delivery/test-orders`]: () => ({
      json: { orders: synced ? [order] : [] },
    }),
    [`GET ${scope}/conversion-delivery/destinations`]: () => {
      destinationReads++;
      return {
        json: {
          items: [
            {
              id: "dest-tiktok",
              provider: "TIKTOK",
              externalId:
                options.changedSetup && destinationReads > 1
                  ? "different-pixel"
                  : "pixel-1",
              displayName: "Store TikTok pixel",
              status: "ACTIVE",
              configJson: { deliveryMode: "SHADOW" },
            },
            {
              id: "dest-meta",
              provider: "META",
              status: "ACTIVE",
              externalId: "never-send",
            },
          ],
        },
      };
    },
    [`POST ${scope}/integrations/shopify/sync`]: (request) => {
      synced = true;
      writes.push({ path: "sync", body: request.postDataJSON() ?? {} });
      return {
        json: {
          syncRunId: "sync-1",
          status: "SUCCEEDED",
          resourceType: "STORE",
        },
      };
    },
    [`POST ${scope}/conversion-delivery/destinations/dest-tiktok/test-purchase`]:
      (request) => {
        writes.push({ path: "test-purchase", body: request.postDataJSON() });
        return { json: receipt };
      },
    [`GET ${scope}/conversion-delivery/tests/test-receipt`]: () => ({
      json: {
        ...receipt,
        status: "DELIVERED",
        eventKey: options.replaced ? "replacement-attempt" : receipt.eventKey,
      },
    }),
  });
  return writes;
}

test("Testing is an Account utility and sends only an explicit TikTok test-order purchase", async ({
  page,
}, info) => {
  const writes = await setupSimpleTesting(page);
  await page.goto("/app/testing");
  const send = page.getByRole("button", {
    name: "Send TikTok test purchase",
    exact: true,
  });
  await expect(send).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "Test orders", exact: true }),
  ).toContainText("#TEST-1048");
  expect(writes).toEqual([]);
  await page.getByLabel("TikTok test code", { exact: true }).fill("TEST123");
  await expect(send).toBeEnabled();
  await send.evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  const result = page.getByRole("status", {
    name: "TikTok test result",
    exact: true,
  });
  await expect(result).toContainText("Your test purchase is being sent");
  await page
    .getByRole("button", { name: "Check test status", exact: true })
    .click();
  await expect(result).toContainText("TikTok accepted the test purchase");
  expect(writes).toEqual([
    {
      path: "test-purchase",
      body: { orderId: "order-test", testEventCode: "TEST123" },
    },
  ]);
  await expect(page.locator("main")).not.toContainText(
    /Meta|Google|Recent event deliveries|Check storefront tracking/,
  );
  await expect(page.locator("main details")).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: info.outputPath("testing-light.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Switch to dark mode", exact: true })
    .click();
  await page.screenshot({
    path: info.outputPath("testing-dark.png"),
    fullPage: true,
  });
  const { openWorkspaceNavigation } = await import("./helpers/mock-api");
  await openWorkspaceNavigation(page);
  await expect(
    page
      .getByRole("navigation", { name: "Application navigation" })
      .getByRole("link", { name: "Testing", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});

test("Testing imports orders through the Shopify sync and distinguishes visits from test orders", async ({
  page,
}) => {
  const writes = await setupSimpleTesting(page, { empty: true });
  await page.goto("/app/testing");
  await expect(
    page.getByText("No test orders yet", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sync Shopify", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Test orders", exact: true }),
  ).toContainText("#TEST-1048");
  expect(writes.map((write) => write.path)).toEqual(["sync"]);
});

test("Testing never queues against changed pixel setup or accepts a replaced test receipt", async ({
  page,
}) => {
  let writes = await setupSimpleTesting(page, { changedSetup: true });
  await page.goto("/app/testing");
  await page.getByLabel("TikTok test code", { exact: true }).fill("TEST123");
  await page
    .getByRole("button", { name: "Send TikTok test purchase", exact: true })
    .click();
  await expect(
    page.getByText(
      "TikTok setup changed. Check the selected pixel, then try again.",
      { exact: true },
    ),
  ).toBeVisible();
  expect(writes).toEqual([]);
  await page.unrouteAll({ behavior: "wait" });
  writes = await setupSimpleTesting(page, { replaced: true });
  await page.goto("/app/testing");
  await page.getByLabel("TikTok test code", { exact: true }).fill("TEST123");
  await page
    .getByRole("button", { name: "Send TikTok test purchase", exact: true })
    .click();
  await expect(
    page.getByRole("status", { name: "TikTok test result", exact: true }),
  ).toContainText("Your test purchase is being sent");
  await page
    .getByRole("button", { name: "Check test status", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "This test was replaced by another attempt.",
  );
  await expect(
    page.getByText("TikTok accepted the test purchase", { exact: true }),
  ).toHaveCount(0);
  expect(writes).toHaveLength(1);
});

test("Demo Testing is read-only and has no testing controls", async ({
  page,
}) => {
  const writes = await setupSimpleTesting(page);
  await page.addInitScript(
    (storeId) => { sessionStorage.setItem(`metrico:data-mode:${storeId}`, "demo"); sessionStorage.setItem(`metrico:data-source:${storeId}`, "demo"); },
    testStore.id,
  );
  await page.goto("/app/testing");
  await expect(
    page.getByRole("button", { name: "Switch to Live Data", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Send TikTok test|Sync Shopify/ }),
  ).toHaveCount(0);
  expect(writes).toEqual([]);
});
