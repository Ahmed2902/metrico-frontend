import { expect, test } from "@playwright/test";
import {
  installSignedInApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";
const root = "/v1/stores/store_test_1/automation/make-meta";
const metrics = {
  spend: "125.5",
  impressions: "1000",
  clicks: "20",
  ctr: "2",
  cpc: "6.275",
  websitePurchases: "2",
  websitePurchaseValue: "500",
  websiteRoas: "3.9841",
};
async function setup(
  page: Parameters<typeof installSignedInApiMock>[0],
  role = "OWNER",
) {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/automation/make-meta"))
      requests.push(r.method() + " " + r.url());
  });
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": {
      json: { ...testSession, storeId: testStore.id },
    },
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${root}/insights`]: (request) => {
      const query = new URL(request.url()).searchParams,
        level = query.get("level") ?? "campaign";
      const entityId =
        level === "campaign" ? "11" : level === "adset" ? "22" : "33";
      return {
        json: {
          source: "META_VIA_MAKE",
          accountId: "111",
          accounts: [{ accountId: "111", currency: "EGP" }],
          currency: "EGP",
          window: { from: "2026-10-13", to: "2026-10-19", days: 7 },
          lastSyncAt: "2026-10-19T09:00:00Z",
          reportingEnabled: true,
          lastError: null,
          coverage: { accountDays: 7, requestedDays: 7, adObservations: 14 },
          summary: metrics,
          level,
          items: [
            {
              id: entityId,
              name:
                level === "campaign"
                  ? "Campaign alpha"
                  : level === "adset"
                    ? "Ad set alpha"
                    : "Ad alpha",
              campaignId: "11",
              campaignName: "Campaign alpha",
              adsetId: "22",
              adsetName: "Ad set alpha",
              currency: "EGP",
              daysObserved: 7,
              metrics,
            },
          ],
          pagination: { page: 1, pageSize: 25, total: 1 },
          series: [{ date: "2026-10-19", metrics, reach: "800" }],
          observations:
            query.get("entityId") && level === "ad"
              ? [
                  {
                    date: "2026-10-19",
                    metrics: {
                      video_p50_watched_actions: [
                        { action_type: "video_view", value: "40" },
                      ],
                      quality_ranking: "ABOVE_AVERAGE",
                    },
                  },
                ]
              : [],
          limitations: ["Views use saved data and never execute Make."],
        },
      };
    },
    [`GET ${root}/deliveries`]: {
      json: {
        page: 1,
        pageSize: 25,
        total: 1,
        counts: [{ status: "DELIVERED", _count: 1 }],
        items: [
          {
            id: "delivery-a",
            eventKey: "stable-event-a",
            eventName: "PURCHASE",
            eventAt: "2026-10-19T09:00:00Z",
            status: "DELIVERED",
            attempts: 1,
            value: "250",
            currencyCode: "EGP",
            providerRequestId: "receipt-a",
            reasonCode: null,
            lastError: null,
            shopifyOrderId: "123",
          },
        ],
      },
    },
    [`GET ${root}`]: {
      json: {
        connection: null,
        facts: [],
        deliveries: [],
        usage: { insightsAttempts: 0, capiAttempts: 0 },
      },
    },
  });
  return requests;
}
test("Meta overview, hierarchy and detail routes are active and use saved data", async ({
  page,
}, info) => {
  const requests = await setup(page);
  await page.goto("/app/make-meta");
  await expect(
    page.getByRole("heading", { name: "Meta via Make", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Campaign alpha", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Reporting window").selectOption("28");
  await expect(page).toHaveURL(/days=28/);
  await page
    .getByRole("navigation", { name: "Make reports views" })
    .getByRole("link", { name: "Campaigns", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Campaigns", exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByLabel("Reporting window")).toHaveValue("28");
  await page
    .getByRole("navigation", { name: "Make reports views" })
    .getByRole("link", { name: "Ad sets", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Ad set alpha", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Make reports views" })
    .getByRole("link", { name: "Ads", exact: true })
    .click();
  await page.getByRole("link", { name: "Ad alpha", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Ad alpha", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Actions, video & quality" }),
  ).toBeVisible();
  await page.getByText("2026-10-19", { exact: true }).last().click();
  await expect(
    page.getByText("video view: 40", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Refresh saved reports" }).click();
  expect(requests.length).toBeGreaterThan(3);
  expect(requests.every((r) => r.startsWith("GET "))).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `artifacts/browser/meta-active-${info.project.name}.png`,
    fullPage: true,
  });
});
test("Events opens the Make delivery ledger instead of redirecting to storefront analytics", async ({
  page,
}) => {
  const requests = await setup(page);
  await page.goto("/app/make-meta/events");
  await expect(
    page.getByRole("heading", { name: "Meta CAPI events" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "receipt-a", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "PURCHASE", exact: false }),
  ).toBeVisible();
  expect(requests.every((r) => r.startsWith("GET "))).toBe(true);
});
test("Make testing is available to members without mutation controls", async ({
  page,
}) => {
  await setup(page, "MEMBER");
  await page.goto("/app/make-meta/testing");
  await expect(
    page.getByRole("heading", { name: "Meta connection & CAPI testing" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "A store owner or admin can connect Meta and change sharing settings.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect my Make workspace" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Send synthetic CAPI test" }),
  ).toHaveCount(0);
});
