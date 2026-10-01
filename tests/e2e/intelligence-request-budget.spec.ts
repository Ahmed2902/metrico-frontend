import { expect, test } from "@playwright/test";
import { installSignedInApiMock, testSession } from "./helpers/mock-api";
import { unifiedDecisionResponse, unifiedOverviewFixture } from "./helpers/unified-intelligence";

test("Intelligence load dedupes scope reads and Refresh only refreshes unified decisions", async ({ page }) => {
  let decisionCalls = 0;
  let overviewCalls = 0;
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
    "GET /v1/stores/store_test_1/analytics/advertising/unified": () => {
      overviewCalls += 1;
      return { json: unifiedOverviewFixture };
    },
    "GET /v1/stores/store_test_1/analytics/unified/decisions": (request) => {
      decisionCalls += 1;
      freshFlags.push(new URL(request.url()).searchParams.get("fresh"));
      return { json: unifiedDecisionResponse([]) };
    },
  });

  await page.goto("/app/intelligence");
  await expect(page.getByRole("heading", { name: "Findings" })).toBeVisible();
  await expect.poll(() => decisionCalls).toBe(1);
  await expect.poll(() => overviewCalls).toBe(1);

  expect(authRefreshCalls).toBe(0);
  expect(freshFlags).toEqual([null]);
  expect(businessRequests).toEqual(expect.arrayContaining([
    "GET /v1/stores/store_test_1/analytics/unified/decisions",
    "GET /v1/stores/store_test_1/analytics/advertising/unified",
  ]));
  expect(businessRequests).toHaveLength(2);

  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect.poll(() => decisionCalls).toBe(2);

  expect(authRefreshCalls).toBe(0);
  expect(overviewCalls).toBe(1);
  expect(freshFlags).toEqual([null, "true"]);
  expect(businessRequests.filter((value) => value.endsWith("/analytics/unified/decisions"))).toHaveLength(2);
  expect(businessRequests.filter((value) => value.endsWith("/analytics/advertising/unified"))).toHaveLength(1);
});
