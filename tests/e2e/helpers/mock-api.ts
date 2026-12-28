import { demoServerAnswer } from "./demo-server";
import { expect, type Page, type Request } from "@playwright/test";
import type { BillingState } from "@/modules/billing/billing.api";

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:3001").replace(/\/$/, "");

export type MockApiResponse = {
  status?: number;
  json?: unknown;
  headers?: Record<string, string>;
};

export type MockApiResolver =
  | MockApiResponse
  | ((request: Request) => MockApiResponse | Promise<MockApiResponse>);

export type MockApiOverrides = Record<string, MockApiResolver>;

export const testUser = {
  id: "user_test_owner",
  email: "owner@example.com",
  name: "Test Owner",
};

export const testStore = {
  id: "store_test_1",
  name: "Metrico Test Store",
  myshopifyDomain: "stride-test-store.myshopify.com",
  currencyCode: "USD",
  ianaTimezone: "America/New_York",
  role: "OWNER",
  shopifyConnection: { status: "ACTIVE", lastSyncedAt: "2026-09-06T22:00:00.000Z" },
  metaConnection: { status: "ACTIVE", lastSyncedAt: "2026-09-06T22:00:00.000Z" },
  tiktokConnection: { status: "DISCONNECTED", lastSyncedAt: null },
};

export const testBillingState = {
  status: "TRIALING",
  provider: "INTERNAL",
  selectedPlan: "ESSENTIALS",
  effectivePlan: "PRO",
  essentialsAdProvider: null,
  trial: {
    active: true,
    startedAt: "2026-09-06T22:00:00.000Z",
    endsAt: "2026-09-20T22:00:00.000Z",
    days: 14,
    grantsProEntitlements: true,
  },
  accessActive: true,
  currentPeriodEndsAt: null,
  cancelAtEndOfCycle: false,
  shopifyPlanHandle: null,
  verification: {
    source: "INTERNAL",
    lastVerifiedAt: null,
    stale: false,
  },
  plans: [
    {
      code: "ESSENTIALS",
      name: "Essentials",
      monthlyUsd: 34.99,
      maxAdChannels: null,
      recommendationLimit: 10,
      productAds: false,
      readOnlyMcp: true,
      sessionExplorer: true,
      visitorJourneys: true,
      advancedAttribution: true,
      crossChannelIntelligence: false,
      serverSideConversions: "ALL_CONFIGURED_PROVIDERS",
    },
    {
      code: "PRO",
      name: "Pro",
      monthlyUsd: 49.99,
      maxAdChannels: null,
      recommendationLimit: 50,
      productAds: true,
      readOnlyMcp: true,
      sessionExplorer: true,
      visitorJourneys: true,
      advancedAttribution: true,
      crossChannelIntelligence: true,
      serverSideConversions: "ALL_CONFIGURED_PROVIDERS",
    },
  ],
  entitlements: {
    productAds: true,
    readOnlyMcp: true,
    maxAdChannels: null,
    recommendationLimit: 50,
    sessionExplorer: true,
    visitorJourneys: true,
    advancedAttribution: true,
      crossChannelIntelligence: true,
      serverSideConversions: "ALL_CONFIGURED_PROVIDERS",
  },
} satisfies BillingState;

export const testAccessToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQxMDI0NDQ4MDB9.test-signature";

export const testSession = {
  user: testUser,
  accessToken: testAccessToken,
};

function keyFor(request: Request) {
  const url = new URL(request.url());
  return `${request.method().toUpperCase()} ${url.pathname.replace(/^\/api\/backend(?=\/v1\/)/, "")}`;
}

export async function installApiMock(
  page: Page,
  overrides: MockApiOverrides = {},
) {
  await page.route("https://cdn.shopify.com/shopifycloud/app-bridge.js", (route) => route.fulfill({ contentType: "application/javascript", body: "/* Shopify SDK is replaced by the deterministic test ID-token bridge. */" }));
  // Real data is the app default. Existing demo specs start on demo data; specs for real data call goLive().
  await page.addInitScript((id) => { try { if (!window.sessionStorage.getItem(`metrico:data-source:${id}`)) window.sessionStorage.setItem(`metrico:data-source:${id}`, "demo"); } catch { /* storage blocked */ } }, testStore.id);
  // Older workspace fixtures expressed signed-in state via refresh; adapt those fixtures to Shopify.
  const legacySession = overrides["POST /v1/auth/refresh"];
  const authenticatedFixture = legacySession && (typeof legacySession === "function" || legacySession.status !== 401);
  if (authenticatedFixture) {
    await page.addInitScript((token) => { window.shopify = { idToken: async () => token }; }, testAccessToken);
  }
  await page.route((url) => url.href.startsWith(`${API_ORIGIN}/`) || url.pathname.startsWith("/api/backend/v1/"), async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    url.pathname = url.pathname.replace(/^\/api\/backend(?=\/v1\/)/, "");
    const key = keyFor(request);
    const fallbackKey = `* ${url.pathname}`;
    const resolver = overrides[key] ?? overrides[fallbackKey];

    let response: MockApiResponse;
    const own = resolver ? (typeof resolver === "function" ? await resolver(request) : resolver) : null;
    if (request.headers()["x-metrico-data-mode"] === "demo" && !(own && ((own.status ?? 200) >= 400 || (own.json as { dataMode?: unknown } | undefined)?.dataMode))) {
      // The demo store is answered by the server, never from a fixture of the real store.
      response = demoServerAnswer(url, request.headers()["x-metrico-demo-scenario"]);
    } else if (own) {
      response = own;
    } else if (authenticatedFixture && key === "POST /v1/auth/dev-session") {
      response = { json: { ...testSession, storeId: testStore.id } };
    } else if (authenticatedFixture && key === "POST /v1/integrations/shopify/session/bootstrap") {
      response = { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: "123", role: "OWNER" } } };
    } else if (key === "GET /v1/auth/csrf") {
      response = { json: { csrfToken: "test-csrf-token" } };
    } else if (key === "POST /v1/auth/refresh") {
      response = {
        status: 401,
        json: { message: "Invalid refresh session", code: "INVALID_SESSION" },
      };
    } else if (request.method() === "GET" && /^\/v1\/stores\/[^/]+\/billing$/.test(url.pathname)) {
      response = { json: testBillingState };
    } else if (request.method() === "GET" && /^\/v1\/stores\/[^/]+\/feature-flags$/.test(url.pathname)) {
      // Rollout flags default to off, matching the backend for a store with no flag rows.
      response = { json: { flags: { "canonical-finance-read": false } } };
    } else if (request.method() === "GET" && /^\/v1\/stores\/[^/]+\/integrations\/meta\/beta-access$/.test(url.pathname)) {
      response = { json: { mode: "manual_beta", request: null } };
    } else {
      response = {
        status: 404,
        json: { message: `No E2E mock for ${key}`, code: "E2E_ROUTE_NOT_MOCKED" },
      };
    }

    await route.fulfill({
      status: response.status ?? 200,
      contentType: "application/json",
      // Match the backend CORS contract so normal browsers can inspect Shopify's retry header.
      headers: { "Access-Control-Expose-Headers": "X-Shopify-Retry-Invalid-Session-Request", ...response.headers },
      body: JSON.stringify(response.json ?? {}),
    });
  });
}

export async function installSignedInApiMock(
  page: Page,
  overrides: MockApiOverrides = {},
) {
  await page.addInitScript((token) => { window.shopify = { idToken: async () => token }; }, testAccessToken);
  await installApiMock(page, {
    "POST /v1/integrations/shopify/session/bootstrap": { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: "123", role: "OWNER" } } },
    "POST /v1/auth/refresh": { json: testSession },
    "GET /v1/stores": { json: { stores: [testStore] } },
    [`GET /v1/stores/${testStore.id}/integrations/shopify/development-store`]: { json: { isDevelopmentStore: true } },
    ...overrides,
  });
}

export async function openWorkspaceNavigation(page: Page) {
  if ((page.viewportSize()?.width ?? 1280) >= 961) return;
  const trigger = page.getByRole("button", { name: "Open navigation", exact: true });
  await expect(trigger).toBeVisible();
  if (await trigger.getAttribute("aria-expanded") !== "true") await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
}
