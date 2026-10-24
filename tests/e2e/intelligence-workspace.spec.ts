import { expect, test, type Page, type Request } from "@playwright/test";
import { openWorkspaceNavigation, installSignedInApiMock, testStore } from "./helpers/mock-api";
import { commerceSnapshot } from "./helpers/commerce-fixture";
import {
  unifiedDecisionResponse,
  unifiedOverviewFixture,
  unifiedRecommendationFixture,
} from "./helpers/unified-intelligence";

const base = `/v1/stores/${testStore.id}`;
const product = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const otherProduct = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
type Call = {
  path: string;
  query: URLSearchParams;
  demo: boolean;
  method: string;
  body: unknown;
};
async function setup(
  page: Page,
  {
    fail = false,
    partial = false,
    role = "OWNER",
    mixedCurrency = false,
    emptyPairs = false,
  } = {},
) {
  const calls: Call[] = [];
  let lifecycleState = "OPEN";
  const record = (request: Request) => {
    const url = new URL(request.url());
    calls.push({
      path: url.pathname,
      query: url.searchParams,
      demo: request.headers()["x-metrico-data-mode"] === "demo",
      method: request.method(),
      body: request.postData() ? request.postDataJSON() : null,
    });
  };
  const rec = (key: string, category: string, title: string) =>
    unifiedRecommendationFixture({
      occurrenceKey: key,
      lifecycleState,
      category,
      title,
      entityType: "PRODUCT",
      entityId: product,
      entityName: "The 3p Fulfilled Snowboard",
      evidence: {
        provider: "TIKTOK",
        currency: "USD",
        current: { spend: 286, providerRoas: 1.2 },
        comparison: { spend: 180, providerRoas: 2.1 },
        signal: {},
      },
    });
  const snapshot = () => ({
    ...commerceSnapshot,
    currency: "USD",
    readiness: {
      ...commerceSnapshot.readiness,
      complete: !partial,
      reason: partial ? "Order history is incomplete." : null,
    },
    products: commerceSnapshot.products.map((item) => ({
      ...item,
      id: product,
      title: "The 3p Fulfilled Snowboard",
    })),
    findings: partial
      ? []
      : commerceSnapshot.findings.map((item) => ({
          ...item,
          productId: product,
          title: "Stock is running low",
          state: lifecycleState,
        })),
    variants: commerceSnapshot.variants.map((item) => ({
      ...item,
      productId: product,
      available: 6,
      active: true,
      coverage: "FRESH",
    })),
    pairs: emptyPairs
      ? []
      : [
          {
            a: product,
            b: otherProduct,
            aTitle: "The 3p Fulfilled Snowboard",
            bTitle: "The Collection Snowboard",
            orders: 28,
            baskets: 300,
            confidence: 0.22,
            lift: 2.4,
          },
        ],
  });
  const label = (request: Request, value: object) => ({
    json:
      request.headers()["x-metrico-data-mode"] === "demo"
        ? {
            ...value,
            dataMode: { mode: "DEMO", simulated: true, readOnly: true },
          }
        : value,
  });
  await page.route("https://cdn.shopify.com/intelligence-test.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="120"><rect width="100" height="120" fill="#eee"/><rect x="38" y="8" width="24" height="104" rx="12" fill="#333"/></svg>',
    }),
  );
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${base}/demo`]: {
      json: { available: true, hasLiveCampaigns: true, productCount: 3 },
    },
    [`GET ${base}/commerce/snapshot`]: (request) => {
      record(request);
      return label(request, snapshot());
    },
    [`GET ${base}/analytics/unified/decisions`]: (request) => {
      record(request);
      return partial
        ? { status: 503, json: { message: "Advertising unavailable" } }
        : label(
            request,
            unifiedDecisionResponse([
              rec(
                "opaque|first",
                "INVENTORY_SPEND_CONFLICT",
                "Stock and spend conflict",
              ),
              rec(
                "opaque|second",
                "PRODUCT_ADS_ECONOMICS",
                "Product contribution needs review",
              ),
            ]),
          );
    },
    [`GET ${base}/analytics/advertising/unified`]: (request) => {
      record(request);
      const account = {
        ...unifiedOverviewFixture.accounts[0],
        provider: "TIKTOK",
        name: "TikTok Main",
      };
      const row = {
        ...unifiedOverviewFixture.providerEvidence[0],
        provider: "TIKTOK",
        accountIds: [account.id],
      };
      return label(request, {
        ...unifiedOverviewFixture,
        accounts: [account],
        providerEvidence: mixedCurrency
          ? [row, { ...row, currency: "EUR" }]
          : [row],
      });
    },
    [`GET ${base}/analytics/products/images`]: (request) => {
      record(request);
      return label(request, {
        items: [product, otherProduct].map((id) => ({
          productId: id,
          imageUrl: "https://cdn.shopify.com/intelligence-test.svg",
        })),
      });
    },
    [`GET ${base}/commerce/briefs`]: (request) => {
      record(request);
      return label(request, {
        items: [
          {
            id: "saved-brief",
            week: "2026-10-05",
            generatedAt: "2026-10-12",
            snapshot: {
              ...snapshot(),
              current: { ...snapshot().current, net: 4321 },
            },
          },
        ],
      });
    },
    [`PATCH ${base}/intelligence/recommendations/lifecycle`]: (request) => {
      record(request);
      if (fail)
        return { status: 503, json: { message: "Review could not be saved" } };
      const body = request.postDataJSON();
      lifecycleState = body.state;
      return {
        json: {
          occurrenceKey: body.occurrenceKey,
          state: body.state,
          updatedAt: "2026-10-23T12:00:00Z",
        },
      };
    },
    [`PATCH ${base}/commerce/findings`]: (request) => {
      record(request);
      lifecycleState = request.postDataJSON().state;
      return { json: { state: lifecycleState } };
    },
  });
  return calls;
}

test("actions combine related findings and retain every source in an accessible review panel", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.goto("/app/intelligence?provider=TIKTOK");
  await expect(
    page.getByRole("heading", { name: "What needs your attention" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "+2 related findings" }),
  ).toBeVisible();
  const review = page.getByRole("button", {
    name: "Review Check stock before increasing spend",
    exact: true,
  });
  await review.click();
  const dialog = page.getByRole("dialog", { name: "Review finding" });
  await expect(
    dialog.getByRole("heading", { name: "Stock and spend conflict" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Product contribution needs review" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Stock is running low" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Mark reviewed" }).first().click();
  await expect
    .poll(() => calls.filter((item) => item.method === "PATCH").length)
    .toBe(1);
  expect(calls.find((item) => item.method === "PATCH")!.body).toEqual({
    occurrenceKey: "opaque|first",
    state: "REVIEWED",
  });
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(review).toBeFocused();
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect
    .poll(() =>
      calls.some(
        (call) =>
          call.path.endsWith("/commerce/snapshot") &&
          call.query.get("fresh") === "true",
      ),
    )
    .toBe(true);
});
test("channel and date choices reach the API and remain when navigating Intelligence pages", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.goto("/app/intelligence");
  await page
    .getByLabel("Intelligence channel", { exact: true })
    .selectOption("TIKTOK");
  await expect(page).toHaveURL(/provider=TIKTOK/);
  await page
    .getByLabel("Analytics period", { exact: true })
    .selectOption("LAST_90");
  await expect
    .poll(() =>
      calls.some(
        (item) =>
          item.path.endsWith("/unified/decisions") &&
          item.query.get("provider") === "TIKTOK" &&
          item.query.get("days") === "90",
      ),
    )
    .toBe(true);
  await openWorkspaceNavigation(page);
  await page
    .getByRole("navigation", { name: "Intelligence views" })
    .getByRole("link", { name: "Business brief" })
    .click();
  await expect(page).toHaveURL(/provider=TIKTOK/);
  await expect(
    page.getByLabel("Analytics period", { exact: true }),
  ).toHaveValue("LAST_90");
  await expect(
    page.getByRole("heading", { name: "Your business, explained" }),
  ).toBeVisible();
});
test("failed review saves keep the finding available for retry", async ({
  page,
}) => {
  await setup(page, { fail: true });
  await page.goto("/app/intelligence");
  await page.getByRole("button", { name: "+2 related findings" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Mark reviewed" }).first().click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Review could not be saved",
  );
  await expect(
    dialog.getByRole("heading", { name: "Stock and spend conflict" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Mark reviewed" }).first(),
  ).toBeEnabled();
});
test("demo clamps channel to TikTok and exposes no review writes", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.addInitScript(
    (id) => sessionStorage.setItem(`metrico:data-mode:${id}`, "demo"),
    testStore.id,
  );
  await page.goto("/app/intelligence?provider=META");
  await expect(
    page.getByLabel("Intelligence channel", { exact: true }),
  ).toHaveValue("TIKTOK");
  await expect(
    page.getByLabel("Intelligence channel", { exact: true }).locator("option"),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "+2 related findings" }).click();
  await expect(
    page.getByRole("dialog").getByText(/Demo Data is read-only/),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Mark reviewed" }),
  ).toHaveCount(0);
  expect(
    calls
      .filter((item) => item.path.endsWith("/unified/decisions"))
      .every((item) => item.demo && item.query.get("provider") === "TIKTOK"),
  ).toBe(true);
  expect(calls.some((item) => item.method === "PATCH")).toBe(false);
});
test("read-only members cannot update findings", async ({ page }) => {
  await setup(page, { role: "VIEWER" });
  await page.goto("/app/intelligence");
  await page.getByRole("button", { name: "+2 related findings" }).click();
  await expect(
    page
      .getByRole("dialog")
      .getByText("Only store owners and admins can update review status."),
  ).toBeVisible();
  await expect(
    page.getByRole("dialog").getByLabel(/Review state for/),
  ).toHaveCount(0);
});
test("briefs preserve currencies and archived values instead of showing current totals in history", async ({
  page,
}) => {
  await setup(page, { mixedCurrency: true });
  await page.goto("/app/insights");
  await expect(
    page
      .getByRole("region", { name: "Business results" })
      .getByText("2 currencies"),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Saved weekly briefs", exact: true })
    .click();
  await page.getByRole("button", { name: "View brief", exact: true }).click();
  await expect(page.getByRole("dialog").getByText(/4,321/)).toBeVisible();
  await expect(
    page.getByRole("dialog").getByText(/Later refunds do not rewrite/),
  ).toBeVisible();
});
test("partial evidence never becomes an all-clear", async ({ page }) => {
  await setup(page, { partial: true });
  await page.goto("/app/intelligence");
  await expect(
    page.getByText("No findings in the available data", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/This is not an all-clear/)).toBeVisible();
  await page.goto("/app/insights");
  await expect(page.getByText(/No priority can be confirmed/)).toBeVisible();
});
test("pairs show real order evidence and explain missing inventory", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/intelligence/baskets");
  await expect(
    page.getByText("Bought together in 28 orders", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("6 units available · Stock unavailable", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Review The 3p Fulfilled Snowboard with The Collection Snowboard",
    })
    .click();
  await expect(
    page.getByRole("dialog").getByRole("link", {
      name: "View The Collection Snowboard",
      exact: true,
    }),
  ).toHaveAttribute("href", new RegExp(`/app/products/${otherProduct}`));
  await expect(page.getByRole("button", { name: /Create bundle/ })).toHaveCount(
    0,
  );
});
test("unsupported product pairs show a useful empty state", async ({
  page,
}) => {
  await setup(page, { emptyPairs: true });
  await page.goto("/app/intelligence/baskets");
  await expect(
    page.getByText("No sufficiently supported pairs yet", { exact: true }),
  ).toBeVisible();
});
test("three Intelligence pages use the workspace theme and fit desktop and mobile", async ({
  page,
}, info) => {
  await setup(page);
  for (const path of [
    "/app/intelligence",
    "/app/insights",
    "/app/intelligence/baskets",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await openWorkspaceNavigation(page);
    await expect(
      page
        .getByRole("navigation", { name: "Intelligence views" })
        .getByRole("link"),
    ).toHaveCount(3);
    if ((page.viewportSize()?.width ?? 1280) < 961) await page.keyboard.press("Escape");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeEnabled();
    if (process.env.INTELLIGENCE_SCREENSHOTS === "1")
      await page.screenshot({
        path: `artifacts/browser/intelligence-${info.project.name}-${path.split("/").at(-1)}-light.png`,
        fullPage: true,
        animations: "disabled",
      });
  }
  await page
    .getByRole("button", { name: /Switch to dark|Dark theme|dark mode/i })
    .click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-stride-theme",
    "dark",
  );
  for (const path of [
    "/app/intelligence",
    "/app/insights",
    "/app/intelligence/baskets",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const pageBackground = await page
      .getByLabel("Analytics period", { exact: true })
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(Number(pageBackground.match(/\d+/)?.[0])).toBeLessThan(70);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeEnabled();
    if (process.env.INTELLIGENCE_SCREENSHOTS === "1")
      await page.screenshot({
        path: `artifacts/browser/intelligence-${info.project.name}-${path.split("/").at(-1)}-dark.png`,
        fullPage: true,
        animations: "disabled",
      });
  }
});
