import { expect, test } from "@playwright/test";
import { installApiMock, testSession, testStore } from "./helpers/mock-api";

function signedInOverrides(onRefresh: () => void) {
  return {
    "POST /v1/auth/refresh": () => {
      onRefresh();
      return { json: testSession };
    },
    "GET /v1/stores": { json: { stores: [testStore] } },
    "GET /v1/stores/store_test_1/status": { json: {} },
    "GET /v1/stores/store_test_1/analytics/overview": {
      status: 503,
      json: { message: "Analytics unavailable in auth perf fixture", code: "ANALYTICS_UNAVAILABLE" },
    },
  } as const;
}

test("browser reload reuses a fresh tab access session without rotating refresh again", async ({ page }) => {
  let refreshCalls = 0;
  await installApiMock(page, signedInOverrides(() => {
    refreshCalls += 1;
  }));

  await page.goto("/app/overview");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  expect(refreshCalls).toBe(1);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

  // sessionStorage keeps only the short-lived access session, so F5 does not
  // rotate the PostgreSQL-backed refresh session while the JWT is still fresh.
  expect(refreshCalls).toBe(1);
});

test("two tabs share one refresh rotation instead of racing the HttpOnly cookie", async ({ page, context }) => {
  let refreshCalls = 0;
  const overrides = signedInOverrides(() => {
    refreshCalls += 1;
  });

  const secondPage = await context.newPage();
  await Promise.all([
    installApiMock(page, overrides),
    installApiMock(secondPage, overrides),
  ]);

  await Promise.all([
    page.goto("/app/overview"),
    secondPage.goto("/app/overview"),
  ]);
  await Promise.all([
    expect(page.getByRole("heading", { name: "Overview" })).toBeVisible(),
    expect(secondPage.getByRole("heading", { name: "Overview" })).toBeVisible(),
  ]);

  // Web Locks serialize refresh and the peer-session handshake lets the waiter
  // reuse the winner's access JWT, so only one DB-backed rotation is required.
  expect(refreshCalls).toBe(1);
  await secondPage.close();
});
