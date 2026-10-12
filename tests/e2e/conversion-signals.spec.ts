import { test, expect } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./helpers/mock-api";
const base = `/v1/stores/${testStore.id}/conversion-delivery`;
const coverage = {
  denominator: 10,
  clickId: 7,
  browserId: 9,
  email: 8,
  phone: 4,
  externalId: 8,
  userAgent: 9,
  ip: 0,
};
const health = {
  commercePurchases: 12,
  enhancedMatchingApproved: false,
  providers: [
    {
      provider: "META",
      destinations: [
        {
          id: "meta-destination",
          name: "Store dataset",
          active: true,
          enhancedMatching: false,
          funnelEvents: false,
        },
      ],
      facts: [
        {
          eventName: "PURCHASE",
          status: "DELIVERED",
          reasonCode: null,
          total: 10,
          lastDelivery: "2026-10-03T00:00:00Z",
          coverage,
        },
      ],
    },
    { provider: "TIKTOK", destinations: [], facts: [] },
    { provider: "GOOGLE_ADS", destinations: [], facts: [] },
  ],
};
test("signal coverage is factual, accessible and protected matching stays approval-gated", async ({
  page,
}) => {
  await installSignedInApiMock(page, {
    [`GET ${base}/signal-health`]: { json: health },
  });
  await page.goto("/app/integrations");
  await page.getByText("Advanced tracking settings and diagnostics", { exact: true }).click();
  const panel = page.getByRole("region", { name: "Conversion signal quality" });
  await expect(
    panel.getByRole("heading", { name: "Conversion signals", exact: true }),
  ).toBeVisible();
  await expect(panel.getByText(/^70%/)).toBeVisible();
  await expect(
    panel.getByText("12 Shopify purchases", { exact: false }),
  ).toBeVisible();
  await expect(
    panel.getByRole("checkbox", {
      name: "Share permitted Shopify customer matching data",
    }),
  ).toBeDisabled();
  await expect(
    panel
      .getByText(/It does not measure whether the platform matched a customer/)
      .first(),
  ).toBeVisible();
  await expect(
    panel.getByText(/Customer matching is awaiting Shopify/),
  ).toBeVisible();
  for (const theme of ["light", "dark"]) {
    if (
      (await page.locator("html").getAttribute("data-stride-theme")) !== theme
    )
      await page
        .getByRole("button", { name: `Switch to ${theme} mode` })
        .click();
    const contrast = await panel
      .locator("p, small, dt, label, button")
      .evaluateAll((elements) => {
        const rgb = (value: string): number[] =>
          value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
        const blend = (top: number[], bottom: number[]) => {
          const alpha = top[3] ?? 1;
          return top
            .slice(0, 3)
            .map((v, i) => v * alpha + bottom[i]! * (1 - alpha));
        };
        const luminance = (color: number[]) =>
          color
            .slice(0, 3)
            .map((v) => {
              const c = v / 255;
              return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            })
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
        return elements
          .filter((el) => el.getBoundingClientRect().height > 0)
          .map((el) => {
            const ancestors: Element[] = [];
            let node: Element | null = el;
            while (node) {
              ancestors.unshift(node);
              node = node.parentElement;
            }
            let background = [255, 255, 255];
            let opacity = 1;
            for (const ancestor of ancestors) {
              const style = getComputedStyle(ancestor);
              background = blend(rgb(style.backgroundColor), background);
              opacity *= Number(style.opacity);
            }
            const text = rgb(getComputedStyle(el).color);
            text[3] = (text[3] ?? 1) * opacity;
            const foreground = blend(text, background);
            const a = luminance(foreground),
              b = luminance(background);
            return {
              text: el.textContent?.trim().slice(0, 50),
              ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            };
          });
      });
    for (const item of contrast)
      expect(item.ratio, `${theme}: ${item.text}`).toBeGreaterThanOrEqual(4.5);
  }
  await expect(page.locator("html")).toHaveAttribute(
    "data-stride-theme",
    "dark",
  );
  await expect(
    panel.getByRole("button", { name: "Refresh signals" }),
  ).toBeEnabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    panel.getByRole("heading", { name: "Conversion signals", exact: true }),
  ).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});
test("owner can opt into supported funnel sharing without customer approval", async ({
  page,
}) => {
  let sent: unknown;
  let funnelEnabled = false;
  await installSignedInApiMock(page, {
    [`GET ${base}/signal-health`]: () => ({
      json: {
        ...health,
        providers: health.providers.map((p) => ({
          ...p,
          destinations: p.destinations.map((d) => ({
            ...d,
            funnelEvents: funnelEnabled,
          })),
        })),
      },
    }),
    [`PATCH ${base}/destinations/meta-destination/signals`]: (request) => {
      sent = request.postDataJSON();
      funnelEnabled = true;
      return { json: { updated: true } };
    },
  });
  await page.goto("/app/integrations");
  await page.getByText("Advanced tracking settings and diagnostics", { exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Share storefront funnel events" })
    .focus();
  await page.keyboard.press("Space");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Signal sharing settings updated." }),
  ).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Share storefront funnel events" }),
  ).toBeChecked();
  expect(sent).toEqual({ enhancedMatching: false, funnelEvents: true });
});
test("acquisition separates paid and organic observations and exposes exact evidence", async ({
  page,
}) => {
  await installSignedInApiMock(page, {
    [`GET ${base}/acquisition`]: {
      json: {
        truncated: true,
        items: [
          {
            channel: "PAID_SOCIAL",
            provider: "META",
            paid: true,
            touches: 10,
            exactAdTouches: 3,
            campaigns: [
              { campaignId: "123", adSetId: "456", adId: "789", touches: 3 },
            ],
          },
          {
            channel: "ORGANIC_SEARCH",
            provider: "GOOGLE",
            paid: false,
            touches: 5,
            exactAdTouches: 0,
          },
        ],
      },
    },
  });
  await page.goto("/app/analytics");
  const panel = page.getByRole("region", {
    name: "Observed acquisition channels",
  });
  await expect(
    panel.getByRole("cell", { name: "organic search", exact: true }),
  ).toBeVisible();
  await panel.getByRole("combobox").selectOption("PAID_SOCIAL");
  await expect(
    panel.getByRole("cell", { name: "organic search", exact: true }),
  ).toHaveCount(0);
  await panel.getByText("View exact ad evidence").click();
  await expect(
    panel.getByText(/Campaign 123 · Ad set 456 · Ad 789: 3 touches/),
  ).toBeVisible();
  await expect(panel.getByText(/Showing the latest 10,000/)).toBeVisible();
});

for (const [source, destination] of [
  ["/app/ads/meta", "/app/ads"],
  ["/app/behavior/journeys", "/app/behavior/sessions"],
] as const) {
test(`legacy ${source} redirects before the Shopify document boundary and preserves embedded context`, async ({
  request,
}) => {
  const response = await request.get(
    `${source}?shop=signal-test.myshopify.com&host=embedded-context`,
    { maxRedirects: 0 },
  );
  expect(response.status()).toBe(307);
  const target = new URL(response.headers().location);
  expect(target.pathname).toBe(destination);
  expect(target.searchParams.get("shop")).toBe("signal-test.myshopify.com");
  expect(target.searchParams.get("host")).toBe("embedded-context");
  expect(response.headers()["content-security-policy"]).toContain(
    "https://signal-test.myshopify.com",
  );
  expect(response.headers()["cache-control"]).toContain("no-store");
});
}

for (const funnelEvents of [true, false]) {
  test(`members can see funnel sharing ${funnelEvents ? "on" : "off"} without mutation controls`, async ({
    page,
  }) => {
    await installSignedInApiMock(page, {
      "GET /v1/stores": {
        json: { stores: [{ ...testStore, role: "MEMBER" }] },
      },
      [`GET ${base}/signal-health`]: {
        json: {
          ...health,
          providers: health.providers.map((p) => ({
            ...p,
            destinations: p.destinations.map((d) => ({ ...d, funnelEvents })),
          })),
        },
      },
    });
    await page.goto("/app/integrations");
  await page.getByText("Advanced tracking settings and diagnostics", { exact: true }).click();
    const panel = page.getByRole("region", {
      name: "Conversion signal quality",
    });
    await expect(
      panel.getByText(
        `Storefront funnel sharing ${funnelEvents ? "on" : "off"}`,
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      panel.getByText("Enhanced matching off", { exact: true }),
    ).toBeVisible();
    await expect(panel.getByRole("checkbox")).toHaveCount(0);
  });
}

test("paired Meta sharing requires explicit ownership and disabling the funnel also disables pairing", async ({
  page,
}) => {
  let destination = {
    ...health.providers[0]!.destinations[0]!,
    browserEvents: false,
    overlapPolicy: "UNCONFIRMED",
    catalogId: null as string | null,
  };
  const mutations: Record<string, unknown>[] = [];
  await installSignedInApiMock(page, {
    [`GET ${base}/signal-health`]: () => ({
      json: {
        ...health,
        providers: [
          {
            ...health.providers[0],
            destinations: [destination],
            catalogs: [{ id: "catalog-a", name: "Store products" }],
            funnel: [
              {
                eventName: "PRODUCT_VIEW",
                supported: true,
                collected: 100,
                consented: 90,
                withinDispatchWindow: 50,
                queued: 80,
                matchingMeasured: 75,
                acknowledged: 70,
                browserReported: 60,
              },
            ],
          },
          ...health.providers.slice(1),
        ],
      },
    }),
    [`PATCH ${base}/destinations/meta-destination/signals`]: (request) => {
      const body = request.postDataJSON();
      mutations.push(body);
      destination = { ...destination, ...body };
      return { json: { updated: true } };
    },
  });
  await page.goto("/app/integrations");
  await page.getByText("Advanced tracking settings and diagnostics", { exact: true }).click();
  const pairing = page.getByRole("checkbox", {
    name: "Pair Meta storefront browser and server events",
  });
  await expect(pairing).toBeDisabled();
  await page
    .getByRole("checkbox", { name: "Share storefront funnel events" })
    .focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Share storefront funnel events" })).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "Share storefront funnel events" }),
  ).toBeEnabled();
  await expect(pairing).toBeDisabled();
  await page
    .getByRole("combobox", { name: "Tracking ownership" })
    .selectOption("STRIDE_EXCLUSIVE");
  await expect(pairing).toBeEnabled();
  await pairing.focus();
  await page.keyboard.press("Space");
  await expect(pairing).toBeChecked();
  await expect(pairing).toBeEnabled();
  expect(mutations.at(-1)).toMatchObject({ browserEvents: true });
  await page
    .getByRole("combobox", { name: "Product catalog" })
    .selectOption("catalog-a");
  await expect(
    page.getByRole("combobox", { name: "Product catalog" }),
  ).toBeEnabled();
  expect(mutations.at(-1)).toMatchObject({ catalogId: "catalog-a" });
  await page
    .getByRole("checkbox", { name: "Share storefront funnel events" })
    .focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox", { name: "Share storefront funnel events" })).not.toBeChecked();
  await expect(pairing).not.toBeChecked();
  await expect(pairing).toBeDisabled();
  expect(mutations.at(-1)).toMatchObject({
    funnelEvents: false,
    browserEvents: false,
  });
  await expect(
    page.getByRole("table", {
      name: "Storefront delivery stages · last 30 days",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("60 paired browser SDK calls reported.", { exact: false }),
  ).toBeVisible();
});

test("browser failures and ambiguous catalog mappings have explanations without customer values", async ({
  page,
}) => {
  const facts = [
    {
      ...health.providers[0]!.facts[0]!,
      eventName: "ADD_TO_CART",
      browserReasonCode: "EXISTING_META_BROWSER_TRACKER",
      content: {
        measured: 10,
        observedItems: 20,
        mappedItems: 12,
        ambiguousItems: 3,
      },
    },
  ];
  await installSignedInApiMock(page, {
    [`GET ${base}/signal-health`]: {
      json: {
        ...health,
        providers: [
          { ...health.providers[0], facts },
          ...health.providers.slice(1),
        ],
      },
    },
  });
  await page.goto("/app/integrations");
  await page.getByText("Advanced tracking settings and diagnostics", { exact: true }).click();
  await expect(
    page.getByText("12 of 20 observed item lines", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("3 item lines have conflicting catalog mappings.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Another Meta browser script is present.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("Checkout and Purchase remain server-side.", {
      exact: false,
    }),
  ).toBeVisible();
});
