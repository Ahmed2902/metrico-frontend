import { expect, test } from "@playwright/test";
import { openWorkspaceNavigation, testStore } from "./helpers/mock-api";
import { setupMarketing as setup, ids } from "./helpers/marketing-fixture";
import { setupApproved, scope as storeScope } from "./helpers/approved-fixture";
import { entity, reportWindow } from "./helpers/marketing-fixture";
test("review channel and 90-day dates persist through marketing views", async ({
  page,
}) => {
  const calls = await setup(page);
  await page.goto("/app/ads/classic/campaigns");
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
    .getByRole("navigation", { name: "Ads views" })
    .getByRole("link", { name: "Campaigns", exact: true })
    .click();
  // The sidebar now opens the new Ads screen and keeps the filters in the URL.
  await expect(page).toHaveURL(/\/app\/ads\?.*tab=campaigns/);
  await expect(page).toHaveURL(/provider=TIKTOK/);
  await expect(page).toHaveURL(/days=90/);
  const query = new URL(page.url()).search.replace(/[?&]tab=campaigns/, "").replace(/^&/, "?");
  await page.goto(`/app/ads/classic/campaigns${query}`);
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
    "/app/ads/classic/campaigns?provider=TIKTOK&page=2&groupPage=3&adPage=4",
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
  await page.goto("/app/ads/classic/ads?provider=TIKTOK");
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
  await page.goto("/app/ads/classic/ads?provider=TIKTOK");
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
  await page.goto("/app/ads/classic/ads?provider=META");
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
  await page.goto("/app/ads/classic/ads");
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
  await page.goto("/app/ads/classic/ads?provider=TIKTOK");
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
    ["/app/ads/classic/campaigns", "summary"],
    ["/app/ads/classic/campaigns", "campaigns"],
    ["/app/ads/classic/ads", "ads"],
    ["/app/ads/classic/ads", "product-links"],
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
  // Google Ads is not connected in this fixture, so a URL asking for it falls back to TikTok.
  await page.goto("/app/ads/classic/ads?provider=GOOGLE_ADS");
  await page
    .getByRole("button", { name: "Edit destination", exact: true })
    .click();
  await expect(page.getByLabel("Marketing channel")).toHaveValue("TIKTOK");
  // Meta is connected in this fixture, so it is offered next to TikTok; Google Ads is not.
  await expect(
    page.getByLabel("Marketing channel").locator("option"),
  ).toHaveText(["All channels", "Meta", "TikTok"]);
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
  await page.goto("/app/ads/classic/ads?provider=TIKTOK");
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
  await page.goto("/app/ads/classic/ads?provider=TIKTOK");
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
  await page.goto("/app/ads/classic/campaigns?provider=TIKTOK&days=90");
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
  await page.goto("/app/overview/classic");
  await expectFullWidthChart(page, chart);
});

test("campaign selection and All campaigns update all four totals with the graph", async ({
  page,
}) => {
  const first = entity("CAMPAIGN", true);
  const second = {
    ...first,
    entity: {
      ...first.entity,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      name: "Winter launch",
    },
  };
  const selections: URLSearchParams[] = [];
  await setupApproved(page, {
    [`GET ${storeScope}/analytics/advertising/unified/campaigns`]: {
      json: {
        items: [first, second],
        pagination: { page: 1, total: 100, totalPages: 5 },
      },
    },
    [`GET ${storeScope}/analytics/advertising/unified/daily`]: (request) => {
      const params = new URL(request.url()).searchParams;
      selections.push(params);
      if (params.get("days") === "7")
        return {
          json: {
            window: reportWindow,
            points: [
              {
                date: "2026-10-24",
                currency: "USD",
                spend: 0,
                purchaseValue: null,
                purchases: null,
                impressions: 0,
                clicks: 0,
              },
            ],
          },
        };
      const campaign = params.get("campaignId");
      const totals =
        campaign === first.entity.id
          ? [100, 200, 1]
          : campaign === second.entity.id
            ? [300, 900, 2]
            : [1000, 4000, 7];
      return {
        json: {
          window: reportWindow,
          points: [
            {
              date: "2026-10-23",
              currency: "USD",
              spend: totals[0],
              purchaseValue: totals[1],
              purchases: totals[2],
              impressions: 1000,
              clicks: 50,
            },
            {
              date: "2026-10-24",
              currency: "USD",
              spend: 0,
              purchaseValue: 0,
              purchases: 0,
              impressions: 0,
              clicks: 0,
            },
            {
              date: "2026-10-23",
              currency: "EUR",
              spend: 9000,
              purchaseValue: 27000,
              purchases: 99,
              impressions: 0,
              clicks: 0,
            },
          ],
        },
      };
    },
  });
  await page.goto("/app/ads/classic/campaigns?provider=TIKTOK&currency=USD&days=90");
  const cards = page.locator("#campaign-hierarchy > .metric-strip");
  const totals = cards.locator("dd");
  await expect(totals).toHaveText(["$100.00", "$200.00", "2.00×", "1"]);
  const filter = page.getByLabel("Graph campaigns", { exact: true });
  await filter.selectOption("all");
  await expect(totals).toHaveText(["$1,000.00", "$4,000.00", "4.00×", "7"]);
  await expect(cards).toContainText("All campaigns");
  // All-campaign results include records beyond the paginated table and do not mix currencies.
  expect(
    selections.some(
      (q) =>
        !q.has("campaignId") &&
        q.get("currency") === "USD" &&
        q.get("days") === "90",
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Winter launch", exact: true })
    .click();
  await expect(filter).toHaveValue("selected");
  await expect(totals).toHaveText(["$300.00", "$900.00", "3.00×", "2"]);
  await expect(
    page.getByRole("region", { name: "Spend & channel-reported sales" }),
  ).toContainText("Winter launch");
  await filter.selectOption("all");
  await expect(totals).toHaveText(["$1,000.00", "$4,000.00", "4.00×", "7"]);
  await expect(
    page.getByRole("heading", { name: "All campaigns", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Analytics period", { exact: true })
    .selectOption("LAST_7");
  await expect(totals).toHaveText(["$0.00", "—", "—", "—"]);
});

test("temporary Shopify token failure recovers before campaign requests and Retry recovers a lost session", async ({
  page,
}) => {
  const { testAccessToken } = await import("./helpers/mock-api");
  const headers: string[] = [];
  await setupApproved(page, {
    [`GET ${storeScope}/analytics/advertising/unified/campaigns`]: (
      request,
    ) => {
      headers.push(request.headers().authorization);
      return {
        json: {
          items: [entity("CAMPAIGN", true)],
          pagination: { page: 1, total: 1, totalPages: 1 },
        },
      };
    },
  });
  await page.goto("/app/ads/classic/campaigns");
  const list = page.getByRole("region", { name: "Campaigns", exact: true });
  await expect(
    list.getByRole("button", { name: "Snowboard collection", exact: true }),
  ).toBeVisible();
  await page.evaluate((token) => {
    let calls = 0;
    window.shopify = {
      idToken: async () => {
        if (++calls <= 2) throw new Error("idToken unavailable");
        return token;
      },
    };
  }, testAccessToken);
  await page
    .getByLabel("Analytics period", { exact: true })
    .selectOption("LAST_90");
  await expect.poll(() => headers.length).toBe(2);
  await expect(list.getByText("Campaigns could not be loaded.")).toHaveCount(0);
  expect(
    headers.every((header) => header === `Bearer ${testAccessToken}`),
  ).toBe(true);
  await page.evaluate(() => {
    window.shopify = {
      idToken: async () => {
        throw new Error("idToken unavailable");
      },
    };
  });
  await page
    .getByLabel("Analytics period", { exact: true })
    .selectOption("LAST_7");
  await expect(list).toContainText(
    "Reopen Metrico from Shopify Admin, then retry.",
  );
  await expect(list).not.toContainText("idToken unavailable");
  expect(headers).toHaveLength(2); // A missing token must never send an unauthenticated request.
  await page.evaluate((token) => {
    window.shopify = { idToken: async () => token };
  }, testAccessToken);
  await list.getByRole("button", { name: "Retry", exact: true }).click();
  await expect.poll(() => headers.length).toBe(3);
  await expect(list.getByText("Campaigns could not be loaded.")).toHaveCount(0);
});

test("Shopify session refresh and page reload authenticate campaigns without legacy auth or persisted tokens", async ({
  page,
}) => {
  const { testAccessToken, testUser } = await import("./helpers/mock-api");
  let bootstraps = 0;
  let legacyRefreshes = 0;
  await setupApproved(page, {
    "POST /v1/integrations/shopify/session/bootstrap": (request) => {
      expect(request.headers().authorization).toBe(`Bearer ${testAccessToken}`);
      bootstraps++;
      return bootstraps === 1
        ? {
            status: 401,
            headers: { "X-Shopify-Retry-Invalid-Session-Request": "1" },
            json: { message: "expired" },
          }
        : {
            json: {
              store: { id: testStore.id, shop: testStore.myshopifyDomain },
              user: { id: testUser.id, shopifyUserId: "123", role: "OWNER" },
            },
          };
    },
    "POST /v1/auth/refresh": () => {
      legacyRefreshes++;
      return { status: 410 };
    },
  });
  await page.goto("/app/ads/classic/campaigns");
  await expect(
    page.getByRole("button", { name: "Snowboard collection", exact: true }),
  ).toBeVisible();
  expect(bootstraps).toBe(2);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Snowboard collection", exact: true }),
  ).toBeVisible();
  expect(bootstraps).toBe(3);
  expect(legacyRefreshes).toBe(0);
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...localStorage, ...sessionStorage }),
  );
  expect(storage).not.toContain(testAccessToken);
});
