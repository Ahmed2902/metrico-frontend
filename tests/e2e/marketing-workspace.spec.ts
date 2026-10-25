import { expect, test } from "@playwright/test";
import { openWorkspaceNavigation, testStore } from "./helpers/mock-api";
import { setupMarketing as setup, ids } from "./helpers/marketing-fixture";
import { setupApproved, scope as storeScope } from "./helpers/approved-fixture";
import { entity, reportWindow } from "./helpers/marketing-fixture";
test("review channel and 90-day dates persist through marketing views", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.goto("/app/ads");
  await expect(
    page.getByRole("heading", { name: "Campaigns", level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await page.getByLabel("Marketing channel").selectOption("TIKTOK");
  await expect(page).toHaveURL(/provider=TIKTOK/);
  await page
    .getByLabel("Analytics period", { exact: true })
    .selectOption("LAST_90");
  await expect
    .poll(() =>
      calls.some(
        (call) =>
          call.query.get("provider") === "TIKTOK" &&
          call.query.get("days") === "90",
      ),
    )
    .toBe(true);
  await openWorkspaceNavigation(page);
  await page
    .getByRole("navigation", { name: "Marketing views" })
    .getByRole("link", { name: "Campaigns", exact: true })
    .click();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(
    page.getByLabel("Analytics period", { exact: true }),
  ).toHaveValue("LAST_90");
  await expect(
    page.getByRole("button", { name: /Snowboard collection/ }),
  ).toBeVisible();
  await expect
    .poll(() =>
      calls.some(
        (call) =>
          call.query.get("groupId") === ids.group &&
          call.query.get("days") === "90",
      ),
    )
    .toBe(true);
  await expect(
    page.getByRole("link", { name: "Weekend ride", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open this group’s ads" }),
  ).toHaveCount(0);
});

test("selecting a campaign keeps the list page and visibly opens its own chart, groups and ads", async ({
  page,
}, info) => {
  const first = entity("CAMPAIGN", true);
  const second = {
    ...first,
    entity: {
      ...first.entity,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      name: "Winter launch",
    },
    current: {
      ...first.current,
      spend: 150,
      providerConversionValue: 450,
      providerRoas: 3,
    },
  };
  const daily: string[] = [];
  await setupApproved(page, {
    [`GET ${storeScope}/analytics/advertising/unified/campaigns`]: (
      request,
    ) => ({
      json: {
        items: [first, second],
        pagination: {
          page: Number(new URL(request.url()).searchParams.get("page") ?? 1),
          limit: 24,
          total: 26,
          totalPages: 2,
        },
      },
    }),
    [`GET ${storeScope}/analytics/advertising/unified/daily`]: (request) => {
      const campaign =
        new URL(request.url()).searchParams.get("campaignId") ?? "";
      daily.push(campaign);
      return {
        json: {
          window: reportWindow,
          points: [
            {
              date: "2026-10-23",
              currency: "USD",
              spend: campaign === second.entity.id ? 150 : 680,
              purchaseValue: campaign === second.entity.id ? 450 : 2108,
              purchases: 3,
              impressions: 1000,
              clicks: 50,
            },
          ],
        },
      };
    },
    [`GET ${storeScope}/analytics/advertising/unified/groups`]: (request) => {
      const campaign = new URL(request.url()).searchParams.get("campaignId");
      const group = entity("GROUP", true);
      return {
        json: {
          items: [
            {
              ...group,
              entity: {
                ...group.entity,
                name:
                  campaign === second.entity.id
                    ? "Winter broad audience"
                    : "Broad audience",
              },
            },
          ],
          pagination: { page: 1, total: 1, totalPages: 1 },
        },
      };
    },
  });
  await page.goto(
    "/app/ads/campaigns?provider=TIKTOK&page=2&groupPage=3&adPage=4",
  );
  await page
    .getByRole("button", { name: "Winter launch", exact: true })
    .click();
  await expect(page).toHaveURL(/campaignId=ffffffff/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("page")).toBe("2");
  expect(params.has("groupPage")).toBe(false);
  expect(params.has("adPage")).toBe(false);
  const details = page.getByRole("region", {
    name: "Campaign details: Winter launch",
  });
  await expect(
    details.getByRole("heading", { name: "Winter launch", exact: true }),
  ).toBeInViewport();
  await expect(
    details.getByRole("status").filter({ hasText: "Showing Winter launch" }),
  ).toContainText("Showing Winter launch");
  await expect(
    details.getByRole("heading", {
      name: "Ad groups · Winter launch",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    details.getByRole("heading", {
      name: "Ads · Winter broad audience",
      exact: true,
    }),
  ).toBeVisible();
  await expect.poll(() => daily.includes(second.entity.id)).toBe(true);
  await expect(
    details.getByRole("region", { name: "Spend & channel-reported sales" }),
  ).toContainText("Winter launch");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.screenshot({
    path: info.outputPath("selected-campaign.png"),
    fullPage: true,
  });
});

test("ad library uses a labeled product image fallback and stays inside the viewport", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/ads/ads?provider=TIKTOK");
  await expect(page.getByRole("link", { name: "Weekend ride" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Linked product for Weekend ride" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Linked product for Weekend ride" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
});

test("product links save the selected product and variant through the TikTok mapping endpoint", async ({
  page,
}) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await page
    .getByRole("radio", { name: "The Complete Snowboard", exact: true })
    .check();
  await page
    .getByLabel("Product variant", { exact: true })
    .selectOption("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee");
  await page
    .getByRole("button", { name: "Save destination", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Destination saved" }),
  ).toBeVisible();
  const put = calls.find((call) => call.method === "PUT");
  expect(JSON.parse(put!.body!)).toEqual({
    targetType: "SINGLE_PRODUCT",
    products: [
      {
        productId: ids.product,
        variantId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      },
    ],
  });
  await expect(
    page.getByRole("group", { name: "Ad target type" }),
  ).toBeVisible();
});

test("demo stays TikTok-only and read-only even when the URL requests another channel", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.addInitScript(
    (storeId) => sessionStorage.setItem(`metrico:data-mode:${storeId}`, "demo"),
    testStore.id,
  );
  await page.goto("/app/ads/product-links?provider=META");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(
    page.getByLabel("Marketing channel").locator("option"),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Save destination", exact: true }),
  ).toBeDisabled();
  await expect(page.getByText(/Demo Data is read-only/)).toBeVisible();
  expect(
    calls
      .filter((call) => call.path.endsWith("/ads"))
      .every((call) => call.query.get("provider") === "TIKTOK" && call.demo),
  ).toBe(true);
  expect(calls.some((call) => call.method === "PUT")).toBe(false);
});

test("read-only store members cannot save product links", async ({ page }) => {
  const calls = await setup(page, { role: "VIEWER" });
  await page.goto("/app/ads/product-links");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Save destination", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Only store owners and admins can change ad targets."),
  ).toBeVisible();
  expect(calls.some((call) => call.method === "PUT")).toBe(false);
});

test("server permission errors leave the selected product visible for retry", async ({
  page,
}) => {
  await setup(page, { linked: false, failSave: true });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await page
    .getByRole("radio", { name: "The Complete Snowboard", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Save destination", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Only admins can edit" }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: "The Complete Snowboard", exact: true }),
  ).toBeChecked();
});

test("all four marketing screens follow the workspace theme without horizontal overflow", async ({
  page,
}, info) => {
  await setup(page);
  for (const [route, name] of [
    ["/app/ads", "summary"],
    ["/app/ads/campaigns", "campaigns"],
    ["/app/ads/ads", "ads"],
    ["/app/ads/product-links", "product-links"],
  ]) {
    await page.goto(route!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Marketing channel")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true);
    if (process.env.MARKETING_SCREENSHOTS === "1")
      await page.screenshot({
        path: `/tmp/marketing-previews/${info.project.name}-${name}-light.png`,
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
  await expect
    .poll(() =>
      page
        .getByLabel("Marketing channel")
        .evaluate((element) =>
          Number(getComputedStyle(element).backgroundColor.match(/\d+/)?.[0]),
        ),
    )
    .toBeLessThan(70);
  if (process.env.MARKETING_SCREENSHOTS === "1")
    await page.screenshot({
      path: `/tmp/marketing-previews/${info.project.name}-product-links-dark.png`,
      fullPage: true,
      animations: "disabled",
    });
});

test("page targets save a URL without assigning a product", async ({
  page,
}) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=META");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  await expect(
    page.getByLabel("Marketing channel").locator("option"),
  ).toHaveText(["TikTok"]);
  await page.getByRole("button", { name: "Landing page", exact: true }).click();
  await page
    .getByLabel("Ad landing page URL")
    .fill("https://store.myshopify.com/pages/winter");
  await page
    .getByRole("button", { name: "Save destination", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Destination saved" }),
  ).toBeVisible();
  expect(
    JSON.parse(calls.find((call) => call.method === "PUT")!.body!),
  ).toEqual({
    targetType: "LANDING_PAGE",
    landingPageUrl: "https://store.myshopify.com/pages/winter",
  });
});

test("multi-product targets save every selected product", async ({ page }) => {
  const calls = await setup(page, { linked: false });
  await page.goto("/app/ads/product-links?provider=TIKTOK");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Multiple products", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "The Complete Snowboard", exact: true })
    .check();
  await expect(
    page.getByRole("button", { name: "Save destination", exact: true }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: "Winter wax", exact: true }).check();
  await page
    .getByRole("button", { name: "Save destination", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Destination saved" }),
  ).toBeVisible();
  expect(
    JSON.parse(calls.find((call) => call.method === "PUT")!.body!),
  ).toEqual({
    targetType: "MULTI_PRODUCT",
    products: [
      { productId: ids.product, variantId: null },
      { productId: "ffffffff-ffff-4fff-8fff-ffffffffffff", variantId: null },
    ],
  });
});
test("Creatives shows imported ad media instead of asking for unavailable normalized assets", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.goto("/app/ads/creatives?provider=TIKTOK");
  await expect(
    page.getByRole("heading", { name: "Ads & destinations", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Weekend ride" })).toBeVisible();
  expect(
    calls.some((call) => call.path.endsWith("/advertising/unified/ads")),
  ).toBe(true);
  expect(
    calls.some((call) => call.path.endsWith("/advertising/unified/creatives")),
  ).toBe(false);
});

test("campaign, ad and overview graphs fill their cards and hover follows the pointer after resizing", async ({
  page,
}, info) => {
  const { expectFullWidthChart } = await import("./helpers/chart-geometry");
  const { dashboard } = await import("./helpers/home-fixture");
  const queries: URLSearchParams[] = [];
  const points = Array.from({ length: 30 }, (_, i) => ({
    date: `2026-09-${String(i + 1).padStart(2, "0")}`,
    currency: "USD",
    spend: i * 10,
    purchaseValue: i * 20,
    purchases: i,
    clicks: i * 5,
    impressions: i * 100,
  }));
  await setupApproved(page, {
    [`GET ${storeScope}/analytics/advertising/unified/daily`]: (request) => {
      queries.push(new URL(request.url()).searchParams);
      return { json: { window: reportWindow, points } };
    },
    [`GET ${storeScope}/analytics/dashboard`]: {
      json: {
        ...dashboard,
        sections: {
          ...dashboard.sections,
          performance: {
            ...dashboard.sections.performance,
            data: {
              ...dashboard.sections.performance.data,
              points: points.map((p) => ({
                ...dashboard.sections.performance.data.points[0],
                date: p.date,
                commerce: {
                  ...dashboard.sections.performance.data.points[0].commerce,
                  netOrderValue: p.purchaseValue,
                },
              })),
            },
          },
        },
      },
    },
  });
  await page.goto("/app/ads/campaigns?provider=TIKTOK&days=90");
  const chart = page.locator("svg.v3-line-chart").first();
  const filter = page.getByLabel("Graph campaigns", { exact: true });
  await expect(filter).toHaveValue("selected");
  await expectFullWidthChart(page, chart);
  await filter.selectOption("all");
  await expect
    .poll(() =>
      queries.some((q) => !q.has("campaignId") && q.get("days") === "90"),
    )
    .toBe(true);
  const graph = page.getByRole("region", {
    name: "Spend & channel-reported sales",
  });
  await expect(graph).toContainText("All campaigns");
  await expect(
    page.getByRole("heading", { name: "Ad groups · Snowboard collection" }),
  ).toBeVisible();
  await filter.selectOption("selected");
  await expect(graph).toContainText("Snowboard collection");
  await expect
    .poll(() => queries.some((q) => q.get("campaignId") === ids.campaign))
    .toBe(true);
  const footer = page
    .getByRole("region", { name: "Campaigns", exact: true })
    .locator("footer");
  await expect(footer).toHaveText("1 result");
  expect(
    await footer.evaluate((e) => parseFloat(getComputedStyle(e).paddingLeft)),
  ).toBeGreaterThanOrEqual(14);
  const originalSize = page.viewportSize()!;
  await page.setViewportSize({ width: 1700, height: 1000 });
  await expectFullWidthChart(page, chart);
  await page.screenshot({
    path: info.outputPath("campaign-graph-wide.png"),
    fullPage: true,
  });
  await page.setViewportSize(originalSize);
  await expectFullWidthChart(page, chart);
  await page.goto(`/app/ads/ads/${ids.ad}?provider=TIKTOK`);
  await expectFullWidthChart(page, chart);
  await page.goto("/app/overview");
  await expectFullWidthChart(page, chart);
});
