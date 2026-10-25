import type { Page, Request } from "@playwright/test";
import { installSignedInApiMock, testStore } from "./mock-api";
import { unifiedHome } from "./home-fixture";
const scopePath = `/v1/stores/${testStore.id}`;
const ids = {
  campaign: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  group: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  ad: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  product: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
};
const account = {
  id: "22222222-2222-4222-8222-222222222222",
  provider: "TIKTOK",
  providerEntityId: "advertiser-1",
  name: "TikTok Main",
  currency: "USD",
};
const meta = {
  ...account,
  id: "11111111-1111-4111-8111-111111111111",
  provider: "META",
  providerEntityId: "act_1",
  name: "Meta Main",
};
const current = {
  evidenceAvailable: true,
  sourceRows: 30,
  spend: 680,
  impressions: 12000,
  clicks: 240,
  ctr: 0.02,
  cpc: 2.83,
  cpm: 56.67,
  providerConversions: 10,
  providerConversionValue: 2108,
  providerRoas: 3.1,
};
const change = Object.fromEntries(
  Object.keys(current).map((key) => [key, null]),
);
const pagination = { page: 1, limit: 24, total: 1, totalPages: 1 };
const reportWindow = unifiedHome(true).window;
type Call = {
  path: string;
  query: URLSearchParams;
  demo: boolean;
  method: string;
  body: string | null;
};

function entity(kind: string, linked: boolean) {
  return {
    entity: {
      id:
        kind === "CAMPAIGN"
          ? ids.campaign
          : kind === "GROUP"
            ? ids.group
            : ids.ad,
      providerEntityId: `external-${kind.toLowerCase()}`,
      kind,
      name:
        kind === "CAMPAIGN"
          ? "Snowboard collection"
          : kind === "GROUP"
            ? "Broad audience"
            : "Weekend ride",
      status: "ACTIVE",
      effectiveStatus: "ACTIVE",
      account,
      campaign: { id: ids.campaign, name: "Snowboard collection" },
      group: { id: ids.group, name: "Broad audience" },
      metadata: {
        groupKind: "AD_GROUP",
        landingPageUrl: "https://store.myshopify.com/products/snowboard",
        productLinks: linked
          ? [
              {
                productId: ids.product,
                title: "The Complete Snowboard",
                imageUrl: "https://cdn.shopify.com/marketing-test.jpg",
                variantId: null,
                variantTitle: null,
                confirmed: true,
              },
            ]
          : [],
      },
    },
    currency: "USD",
    current,
    comparison: current,
    change,
    intelligence: { confidence: "HIGH", signals: [], limitations: [] },
  };
}

async function setup(
  page: Page,
  { linked = true, role = "OWNER", failSave = false } = {},
) {
  const calls: Call[] = [];
  let saved = linked;
  const label = (request: Request, json: object) => ({
    json:
      request.headers()["x-metrico-data-mode"] === "demo"
        ? {
            ...json,
            dataMode: { mode: "DEMO", simulated: true, readOnly: true },
          }
        : json,
  });
  const record = (request: Request) => {
    const url = new URL(request.url());
    calls.push({
      path: url.pathname,
      query: url.searchParams,
      demo: request.headers()["x-metrico-data-mode"] === "demo",
      method: request.method(),
      body: request.postData(),
    });
  };
  const list = (kind: string) => (request: Request) => {
    record(request);
    return label(request, {
      schemaVersion: "2.0",
      entityKind: kind,
      filters: { provider: "ALL" },
      window: reportWindow,
      items: [entity(kind, saved)],
      pagination,
      capabilities: {},
    });
  };
  await page.route("https://cdn.shopify.com/marketing-test.jpg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="240"><rect width="300" height="240" fill="#dededb"/><rect x="120" y="20" width="60" height="200" rx="30" fill="#343434"/></svg>',
    }),
  );
  await installSignedInApiMock(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } },
    [`GET ${scopePath}/demo`]: {
      json: {
        available: true,
        hasLiveCampaigns: true,
        productCount: 3,
        reason: null,
      },
    },
    [`GET ${scopePath}/analytics/advertising/unified`]: (request) => {
      record(request);
      const provider = new URL(request.url()).searchParams.get("provider");
      const demo = request.headers()["x-metrico-data-mode"] === "demo";
      const accounts =
        demo || provider === "TIKTOK"
          ? [account]
          : provider === "META"
            ? [meta]
            : [account, meta];
      const base = unifiedHome(true);
      return label(request, {
        ...base,
        accounts,
        providerEvidence: accounts.map((item) => ({
          provider: item.provider,
          currency: "USD",
          accountIds: [item.id],
          current,
          comparison: current,
          change,
        })),
      });
    },
    [`GET ${scopePath}/analytics/unified/decisions`]: (request) =>
      label(request, { recommendations: [] }),
    [`GET ${scopePath}/analytics/advertising/unified/campaigns`]:
      list("CAMPAIGN"),
    [`GET ${scopePath}/analytics/advertising/unified/groups`]: list("GROUP"),
    [`GET ${scopePath}/analytics/advertising/unified/ads`]: list("AD"),
    [`GET ${scopePath}/analytics/advertising/unified/daily`]: (request) =>
      label(request, { window: reportWindow, points: [], accounts: [account] }),
    [`GET ${scopePath}/analytics/products/catalog`]: (request) =>
      label(request, {
        items: [
          {
            id: ids.product,
            title: "The Complete Snowboard",
            imageUrl: "https://cdn.shopify.com/marketing-test.jpg",
          },
          {
            id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
            title: "Winter wax",
            imageUrl: null,
          },
        ],
        pagination,
      }),
    [`GET ${scopePath}/analytics/products/${ids.product}`]: (request) =>
      label(request, {
        product: {
          id: ids.product,
          title: "The Complete Snowboard",
          variants: [
            {
              id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
              title: "Snow · 154 cm",
            },
          ],
        },
      }),
    [`PUT ${scopePath}/integrations/tiktok/mappings/ads/external-ad`]: (
      request,
    ) => {
      record(request);
      saved = true;
      return failSave
        ? {
            status: 403,
            json: {
              error: {
                code: "FORBIDDEN",
                message: "Only admins can edit product links.",
              },
            },
          }
        : { json: { productId: ids.product } };
    },
  });
  return calls;
}

export {
  setup as setupMarketing,
  entity,
  ids,
  account,
  current,
  reportWindow,
  pagination,
};
