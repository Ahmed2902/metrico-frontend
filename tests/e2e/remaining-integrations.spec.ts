import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore } from './helpers/mock-api';
import { startLive } from './helpers/live';

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

const id = '33333333-3333-4333-8333-333333333333';
const consentPath = `/v1/mcp/oauth/authorization-requests/${id}`;
const consent = {
  id,
  client: { id: 'https://advisor.example/client.json', name: 'Advisor' },
  redirectUri: 'https://advisor.example/callback',
  scopes: ['mcp:read', 'offline_access'],
  expiresAt: '2099-01-01T00:00:00Z',
  stores: [{ ...testStore }],
};
const base = `/v1/stores/${testStore.id}`;
const destinations = `${base}/conversion-delivery/destinations`;
const setupOptions = `${base}/conversion-delivery/setup-options`;
const deliveriesPath = `${base}/conversion-delivery/deliveries`;
const sync = `${base}/advertising/reconciliation`;
const state = {
  id: 'sync-meta',
  provider: 'META',
  status: 'IDLE',
  nextDailyAt: '2099-01-01T00:00:00Z',
  nextCatalogAt: null,
  manualRequestedAt: null,
  urgentAt: null,
  urgentKinds: [],
  lastStartedAt: null,
  lastSucceededAt: null,
  lastCatalogSucceededAt: null,
  retryAt: null,
  failureCount: 0,
  suspendedReason: null,
  lastError: null,
};
const metaSetup = {
  provider: 'META',
  automaticSetupAvailable: true,
  ready: true,
  needsPermission: false,
  needsAdAccountSelection: false,
  options: [
    {
      id: 'pixel-123',
      name: 'Main store tracking',
      accountName: 'North & Co Ads',
      adAccountId: 'act_123',
      lastActivityAt: null,
    },
  ],
};
const emptyConnections = {
  [`GET ${destinations}`]: { json: { items: [] } },
  [`GET ${deliveriesPath}`]: { json: { items: [] } },
  [`GET ${setupOptions}`]: { json: metaSetup },
  [`GET ${sync}`]: { json: { providers: [state] } },
};

test('external MCP handoff does not authenticate or trust a supplied shop', async ({ page }) => {
  let calls = 0;
  await page.route('https://api.stride.test/**', route => { calls++; return route.fulfill({ status: 500 }); });
  await page.goto(`/auth/mcp/authorize?request_id=${id}&shop=attacker.myshopify.com`);
  await expect(page.getByLabel('Authorization request ID')).toHaveValue(id);
  await expect(page.getByRole('link', { name: 'Open Shopify Admin' })).toHaveAttribute('href', 'https://admin.shopify.com');
  expect(calls).toBe(0);
});

test('MCP approval uses the current Shopify store and returns to the registered client', async ({ page }) => {
  let body: unknown;
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/approve`]: request => {
      body = request.postDataJSON();
      return { json: { redirectUrl: 'https://advisor.example/callback?code=opaque&iss=https%3A%2F%2Fapi.stride.test' } };
    },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}&storeId=another-store`);
  await expect(page.getByRole('heading', { name: 'Allow Advisor to read your store?' })).toBeVisible();
  await page.getByRole('button', { name: 'Approve read-only access' }).click();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveAttribute('href', /https:\/\/advisor\.example\/callback\?code=opaque/);
  expect(body).toEqual({ storeId: testStore.id });
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toHaveCount(0);
});

test('MCP denial and invalid callbacks do not navigate to unsafe URLs', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/deny`]: { json: { redirectUrl: 'javascript:alert(1)' } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await page.getByRole('button', { name: 'Deny access' }).click();
  await expect(page.getByText('Authorization failed.', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveCount(0);
});

test('expired or wrong-store MCP requests cannot be approved', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: { ...consent, expiresAt: '2020-01-01T00:00:00Z', stores: [{ ...testStore, id: 'other' }] } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Deny access' })).toBeDisabled();
});

test('Connections and MCP approval remain usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, { ...emptyConnections, [`GET ${consentPath}`]: { json: consent } });
  await page.goto('/app/integrations');
  await expect(page.getByRole('region', { name: 'Shopify connection' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('MCP denial returns access_denied to the registered callback', async ({ page }) => {
  await installSignedInApiMock(page, {
    [`GET ${consentPath}`]: { json: consent },
    [`POST ${consentPath}/deny`]: { json: { redirectUrl: 'https://advisor.example/callback?error=access_denied' } },
  });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await page.getByRole('button', { name: 'Deny access' }).click();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveAttribute('href', 'https://advisor.example/callback?error=access_denied');
});

