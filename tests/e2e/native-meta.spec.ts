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

test("review connections hide Meta and Google even with existing saved accounts", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await installSignedInApiMock(page, {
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
  await expect(
    page.getByRole("region", { name: "Meta connection", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Connect Meta|Connect Google/ }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Connect TikTok", exact: true })
    .click();
  await expect
    .poll(() =>
      requests.some((url) => url.endsWith("/integrations/tiktok/install")),
    )
    .toBe(true);
  expect(requests.some((url) => /integrations\/(meta|google)/.test(url))).toBe(
    false,
  );
  await expect(
    page.getByText("Meta was not connected.", { exact: true }),
  ).toHaveCount(0);
});

test("Testing sends only an explicitly requested native test event", async ({
  page,
}) => {
  const writes: unknown[] = [];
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
    [`GET ${scope}/conversion-delivery/test-orders`]: { json: { orders: [] } },
    [`POST ${scope}/conversion-delivery/destinations/dest-native/test`]: (
      request,
    ) => {
      writes.push(request.postDataJSON());
      return {
        json: {
          provider: "TIKTOK",
          status: "TEST_EVENT_ACCEPTED",
          testId: "test-native",
          providerRequestId: "receipt-123",
          checkedAt: "2026-10-21T08:00:00Z",
          liveDeliveryVerified: false,
        },
      };
    },
  });
  await page.goto("/app/testing");
  const send = page.getByRole("button", {
    name: "Send TikTok test event",
    exact: true,
  });
  await expect(send).toBeDisabled();
  expect(writes).toEqual([]);
  await expect(page.getByLabel("Meta test code", { exact: true })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /Send Meta|Validate Google/ }),
  ).toHaveCount(0);
  await page
    .getByLabel("TikTok test code", { exact: true })
    .fill("TEST_NATIVE");
  await send.click();
  await expect(
    page.getByText("TikTok accepted the test request.", { exact: false }),
  ).toBeVisible();
  expect(writes).toEqual([{ testEventCode: "TEST_NATIVE" }]);
});

test("removed availability route opens the single inventory page", async ({
  page,
}) => {
  await installSignedInApiMock(page);
  await page.goto("/app/inventory/availability");
  await expect(page).toHaveURL(/app\/inventory$/);
  await expect(
    page.getByRole("heading", { name: "Inventory", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Locations", exact: true }),
  ).toBeVisible();
  await expect(page.locator("main details")).toHaveCount(0);
});
