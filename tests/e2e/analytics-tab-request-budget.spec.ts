import { expect, test } from "@playwright/test";
import { installSignedInApiMock } from "./helpers/mock-api";

const storePrefix = "/v1/stores/store_test_1/";

for (const scenario of [
  {
    name: "Products",
    pagePath: "/app/analytics/products",
    endpoint: "/v1/stores/store_test_1/analytics/products/leaderboard",
    errorTitle: "Product analytics could not be loaded.",
  },
  {
    name: "Inventory",
    pagePath: "/app/analytics/inventory",
    endpoint: "/v1/stores/store_test_1/analytics/inventory",
    errorTitle: "Inventory analytics could not be loaded.",
  },
] as const) {
  test(`${scenario.name} loads and refreshes only its own analytics resource`, async ({ page }) => {
    const businessRequests: string[] = [];
    let resourceCalls = 0;

    page.on("request", (request) => {
      const url = new URL(request.url());
      if (!url.pathname.startsWith(storePrefix)) return;
      if (url.pathname.endsWith("/billing")) return;
      businessRequests.push(`${request.method()} ${url.pathname}`);
    });

    await installSignedInApiMock(page, {
      [`GET ${scenario.endpoint}`]: () => {
        resourceCalls += 1;
        return {
          status: 503,
          json: { message: "Synthetic analytics failure", code: "TEST_FAILURE" },
        };
      },
    });

    await page.goto(scenario.pagePath);
    await expect(page.getByText(scenario.errorTitle)).toBeVisible();
    await expect.poll(() => resourceCalls).toBe(1);

    expect(businessRequests).toEqual([`GET ${scenario.endpoint}`]);
    expect(businessRequests.some((request) => request.includes("/analytics/dashboard"))).toBe(false);
    expect(businessRequests.some((request) => request.includes("/analytics/tiktok-monitor"))).toBe(false);

    await page.getByRole("button", { name: "Refresh analytics" }).click();
    await expect.poll(() => resourceCalls).toBe(2);

    expect(businessRequests).toEqual([
      `GET ${scenario.endpoint}`,
      `GET ${scenario.endpoint}`,
    ]);
  });
}
