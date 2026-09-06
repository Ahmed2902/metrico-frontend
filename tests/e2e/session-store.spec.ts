import { expect, test } from "@playwright/test";
import { installApiMock, testSession, testStore } from "./helpers/mock-api";

const secondStore = {
  ...testStore,
  id: "store_test_2",
  name: "Second Test Store",
  myshopifyDomain: "second-test-store.myshopify.com",
  currencyCode: "EUR",
};

test("switching stores updates the selected workspace and persists across reload", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore, secondStore] } },
    "GET /v1/stores/store_test_1/analytics/overview": {
      status: 503,
      json: { message: "First store analytics unavailable", code: "TEST_STATE" },
    },
    "GET /v1/stores/store_test_2/analytics/overview": {
      status: 503,
      json: { message: "Second store analytics unavailable", code: "TEST_STATE" },
    },
  });

  await page.goto("/app/overview");
  const selector = page.getByLabel("Selected store");
  await expect(selector).toHaveValue("store_test_1");
  await expect(page.getByText("stride-test-store.myshopify.com")).toBeVisible();

  await selector.selectOption("store_test_2");
  await expect(selector).toHaveValue("store_test_2");
  await expect(page.getByText("second-test-store.myshopify.com")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Selected store")).toHaveValue("store_test_2");
  await expect(page.getByText("second-test-store.myshopify.com")).toBeVisible();
});

test("store switch never renders stale selected-store identity after a slow previous response", async ({ page }) => {
  let releaseFirstStore!: () => void;
  const firstStoreGate = new Promise<void>((resolve) => {
    releaseFirstStore = resolve;
  });

  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore, secondStore] } },
    "GET /v1/stores/store_test_1/analytics/overview": async () => {
      await firstStoreGate;
      return {
        status: 503,
        json: { message: "Late first-store response", code: "TEST_LATE_RESPONSE" },
      };
    },
    "GET /v1/stores/store_test_2/analytics/overview": {
      status: 503,
      json: { message: "Second-store response", code: "TEST_SECOND_STORE" },
    },
  });

  await page.goto("/app/overview");
  await page.getByLabel("Selected store").selectOption("store_test_2");
  await expect(page.getByText("second-test-store.myshopify.com")).toBeVisible();

  releaseFirstStore();
  await page.waitForTimeout(100);

  await expect(page.getByLabel("Selected store")).toHaveValue("store_test_2");
  await expect(page.getByText("second-test-store.myshopify.com")).toBeVisible();
  await expect(page.getByText("stride-test-store.myshopify.com")).toHaveCount(0);
});

test("sign out clears local workspace state even if backend logout fails", async ({ page }) => {
  await installApiMock(page, {
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "POST /v1/auth/logout": {
      status: 503,
      json: { message: "Logout endpoint temporarily unavailable", code: "AUTH_UNAVAILABLE" },
    },
  });

  await page.goto("/app/overview");
  await page.locator(".profile-menu").hover();
  await page.getByRole("button", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Foverview/);
  const storedStore = await page.evaluate(() => window.localStorage.getItem("stride-store-id"));
  expect(storedStore).toBeNull();
});
