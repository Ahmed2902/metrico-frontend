import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";

const snapshotFixture = {
  evaluatedAt: "2026-09-07T12:00:00.000Z",
  windows: {
    decision: { from: "2026-09-01", to: "2026-09-07" },
    comparison: { from: "2026-08-25", to: "2026-08-31" },
    product: { from: "2026-08-11", to: "2026-09-07" },
  },
  evidence: {
    campaigns: 0,
    creatives: 0,
    products: 0,
    sharedExposures: 0,
    metaRows: 0,
    commerceRows: 0,
    shopifyCommerceUsable: true,
    mappingCoverage: 0,
    costCoverage: 0,
  },
  recommendations: [],
  dataQuality: [],
};

test("Intelligence load and Refresh each use one business request and Refresh bypasses cache", async ({ page }) => {
  let snapshotCalls = 0;
  let authRefreshCalls = 0;
  const freshFlags: Array<string | null> = [];
  const businessRequests: string[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/v1/stores/store_test_1/")) return;
    businessRequests.push(`${request.method()} ${url.pathname}`);
  });

  await installSignedInApiMock(page, {
    "POST /v1/auth/refresh": () => {
      authRefreshCalls += 1;
      return { json: testSession };
    },
    "GET /v1/stores/store_test_1/intelligence/snapshot": (request) => {
      snapshotCalls += 1;
      freshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: snapshotFixture };
    },
  });

  await page.goto("/app/intelligence");
  await expect(page.getByRole("heading", { name: "Decisions" })).toBeVisible();
  await expect.poll(() => snapshotCalls).toBe(1);

  expect(authRefreshCalls).toBe(1);
  expect(freshFlags).toEqual([null]);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/intelligence/snapshot",
  ]);

  await page.getByRole("button", { name: "Refresh evidence" }).click();
  await expect.poll(() => snapshotCalls).toBe(2);

  // Manual refresh is a data action, not an auth action. It bypasses the
  // short server-side snapshot cache without rotating the refresh session.
  expect(authRefreshCalls).toBe(1);
  expect(freshFlags).toEqual([null, "true"]);
  expect(businessRequests).toEqual([
    "GET /v1/stores/store_test_1/intelligence/snapshot",
    "GET /v1/stores/store_test_1/intelligence/snapshot",
  ]);
});
