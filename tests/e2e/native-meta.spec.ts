import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
const destination = {
  id: "dest-native",
  provider: "TIKTOK",
  externalId: "123",
  displayName: "Store dataset",
  status: "ACTIVE",
  configJson: { deliveryMode: "SHADOW", adAccountId: "act_123" },
};

test("connections show the Meta beta request with an always-on Connect Meta, and Google Ads (Beta)", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await installSignedInApiMock(page, {
    [`GET ${scope}/integrations/meta/status`]: {
      json: { connected: false, configured: false, status: "DISCONNECTED", connection: null, adAccounts: [], catalogs: [] },
    },
    [`GET ${scope}/integrations/google-ads/status`]: {
      json: { status: "DISCONNECTED", selectedCustomerIds: [] },
    },
    [`POST ${scope}/integrations/tiktok/install`]: {
      status: 409,
      json: {
        error: {
          code: "TIKTOK_REVIEW_TEST",
          message: "TikTok authorization reached.",
        },
      },
    },
    [`GET ${scope}/integrations/tiktok/status`]: {
      json: {
        status: "DISCONNECTED",
        selectedAdvertiserIds: [],
        selectedCatalogIds: [],
        scopes: [],
      },
    },
  });
  await page.goto(
    "/app/integrations?meta=connected&metaError=META_OAUTH_FAILED",
  );
  await expect(
    page.getByRole("region", { name: "TikTok connection", exact: true }),
  ).toBeVisible();
  // Connect Meta is always offered; Meta itself rejects an account that was not invited as a tester.
  await expect(page.getByRole("button", { name: "Connect Meta", exact: true })).toBeVisible();
  // Google Ads is restored as a connection-only Beta card (AHM-139). It is never an auto-connect.
  await expect(page.locator("#google-ads-integration")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Google Ads (Beta)", exact: true }),
  ).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Connect Google Ads" }),
  ).toBeVisible();
  // The beta request card is shown to everyone while Meta is invite-only (AHM-138).
  await expect(page.getByTestId("meta-beta-access")).toBeVisible();
  await expect(page.getByLabel("Your Facebook ID")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request Meta Ads beta access" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Connect TikTok", exact: true })
    .click();
  await expect
    .poll(() =>
      requests.some((url) => url.endsWith("/integrations/tiktok/install")),
    )
    .toBe(true);
  // Google Ads may be read for its card, but nothing starts, writes or syncs without a click.
  expect(
    requests.some((url) =>
      /integrations\/google-ads\/(install|configure|sync|disconnect)|integrations\/meta\/(install|configure|sync|disconnect)/.test(url),
    ),
  ).toBe(false);
  await expect(
    page.getByText("Meta was not connected.", { exact: true }),
  ).toHaveCount(0);
});

test("Testing sends only an explicitly requested TikTok test-order purchase", async ({
  page,
}) => {
  let imported = false;
  const writes: Array<{ path: string; body: unknown }> = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.includes("/conversion-delivery/")) {
      writes.push({
        path: path.replace(/^\/api\/backend/, ""),
        body: request.postDataJSON(),
      });
    }
  });
  await installSignedInApiMock(page, {
    [`GET ${scope}/conversion-delivery/destinations`]: {
      json: {
        items: [
          destination,
          { ...destination, id: "retired-meta", provider: "META" },
          { ...destination, id: "retired-google", provider: "GOOGLE_ADS" },
        ],
      },
    },
    [`GET ${scope}/conversion-delivery/test-orders`]: () => ({
      json: {
        orders: imported
          ? [
              {
                id: "test-order-native",
                name: "#TEST-1048",
                currentTotalAmount: "98.50",
                currencyCode: "USD",
                shopifyCreatedAt: "2026-10-25T10:00:00Z",
              },
            ]
          : [],
      },
    }),
    [`POST ${scope}/conversion-delivery/destinations/dest-native/test-purchase`]:
      {
        json: {
          id: "test-native",
          eventKey: "tiktok-native-test-purchase",
          provider: "TIKTOK",
          status: "DELIVERED",
          reasonCode: null,
          testOnly: true,
          googleValidationOnly: false,
          value: "98.50",
          currencyCode: "USD",
        },
      },
  });
  await page.goto("/app/testing");
  const send = page.getByRole("button", {
    name: "Send TikTok test purchase",
    exact: true,
  });
  await expect(send).toBeDisabled();
  await expect(
    page.getByText("No test orders yet", { exact: true }),
  ).toBeVisible();
  expect(writes).toEqual([]);
  await expect(page.getByLabel("Meta test code", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /Send Meta|Validate Google/ }),
  ).toHaveCount(0);
  const code = page.getByLabel("TikTok test code", { exact: true });
  await code.fill("TEST_NATIVE");
  await expect(send).toBeDisabled(); // A code alone cannot create a synthetic order.
  imported = true;
  await page
    .getByRole("button", { name: "Reload test orders", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Test orders", exact: true }),
  ).toContainText("#TEST-1048");
  await code.fill("");
  await expect(send).toBeDisabled();
  expect(writes).toEqual([]);
  await code.fill("TEST_NATIVE");
  await expect(send).toBeEnabled();
  await send.click();
  await expect(
    page.getByRole("status", { name: "TikTok test result", exact: true }),
  ).toContainText("TikTok accepted the test purchase");
  expect(writes).toEqual([
    {
      path: `${scope}/conversion-delivery/destinations/dest-native/test-purchase`,
      body: { orderId: "test-order-native", testEventCode: "TEST_NATIVE" },
    },
  ]);
});

test("removed availability route opens the single inventory page", async ({
  page,
}) => {
  await installSignedInApiMock(page);
  await page.goto("/app/products/classic/inventory");
  await expect(page).toHaveURL(/app\/products\/classic\/inventory$/);
  await expect(
    page.getByRole("heading", { name: "Inventory", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Locations", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main details")).toHaveCount(0);
});
