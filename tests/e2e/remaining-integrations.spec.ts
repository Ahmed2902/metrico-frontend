import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore } from './helpers/mock-api';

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

test('MCP assistant links and copy address guide setup without approving access', async ({ page }) => {
  let approved = false;
  await installSignedInApiMock(page, {
    [`POST ${consentPath}/approve`]: () => { approved = true; return { json: {} }; },
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (value: string) => { (window as Window & { copiedAddress?: string }).copiedAddress = value; },
    } });
  });
  await page.goto('/app/developer/mcp');
  await expect(page.getByRole('link', { name: 'Connect ChatGPT' })).toHaveAttribute('href', 'https://chatgpt.com/plugins');
  await expect(page.getByRole('link', { name: 'Connect Claude' })).toHaveAttribute('href', 'https://claude.ai/settings/connectors');
  await expect(page.getByRole('link', { name: 'Connect ChatGPT' })).toHaveAttribute('target', '_blank');
  await page.getByRole('button', { name: 'Copy connection address' }).click();
  await expect(page.getByRole('status')).toContainText('Connection address copied.');
  expect(await page.evaluate(() => (window as Window & { copiedAddress?: string }).copiedAddress)).toBe('https://api.stride.test/mcp');
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toHaveCount(0);
  expect(approved).toBe(false);
});

test('MCP address stays copyable when clipboard permission is unavailable', async ({ page }) => {
  await installSignedInApiMock(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async () => { throw new Error('Clipboard unavailable'); },
    } });
  });
  await page.goto('/app/developer/mcp');
  await page.getByRole('button', { name: 'Copy connection address' }).click();
  const address = page.getByLabel('Connection address', { exact: true });
  await expect(address).toBeFocused();
  expect(await address.evaluate((element: HTMLInputElement) => element.selectionEnd! - element.selectionStart!)).toBe('https://api.stride.test/mcp'.length);
  await expect(page.getByRole('status')).toContainText('Select and copy the address above');
});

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

test('queued ad update polls to server-confirmed success', async ({ page }) => {
  let requested = false;
  let reads = 0;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: () => {
      requested = true;
      return { status: 202, json: { provider: 'META', status: 'QUEUED', reconciliationId: 'sync-meta' } };
    },
    [`GET ${sync}`]: () => {
      if (requested) reads++;
      return {
        json: {
          providers: [{
            ...state,
            ...(requested && reads === 1
              ? { manualRequestedAt: '2026-10-01T00:00:00Z' }
              : requested ? { lastSucceededAt: '2026-10-01T00:05:00Z' } : {}),
          }],
        },
      };
    },
  });
  await page.clock.install();
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByText('Meta update requested.', { exact: false })).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(page.getByText('Meta update requested.', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Update now' })).toBeEnabled();
  expect(reads).toBeGreaterThanOrEqual(2);
});

test('purchase sharing and MCP setup remain usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, { ...emptyConnections, [`GET ${consentPath}`]: { json: consent } });
  await page.goto('/app/integrations');
  await expect(page.getByLabel('Ad channel for purchase sharing')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Send confirmed Shopify purchases back to your ad channels' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/stride-purchase-sharing-mobile.png', fullPage: true });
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

test('manual ad update cooldown prevents immediate duplicate requests', async ({ page }) => {
  let requests = 0;
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: () => {
      requests++;
      return { json: { provider: 'META', status: 'COOLDOWN', reconciliationId: 'sync-meta', retryAt: '2099-01-01T00:00:00Z' } };
    },
  });
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page.getByRole('button', { name: 'Updated recently', exact: true })).toBeDisabled({ timeout: 15_000 });
  expect(requests).toBe(1);
});
test('a successful ad-data status retry clears a failed manual-update error', async ({ page }) => {
  await installSignedInApiMock(page, {
    ...emptyConnections,
    [`POST ${sync}/META/sync`]: { status: 503, json: { message: 'Provider temporarily unavailable', code: 'TEST_PROVIDER_UNAVAILABLE' } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Ad data updates', exact: true });
  await panel.getByRole('button', { name: 'Update now' }).click();
  await expect(panel.getByText('Provider temporarily unavailable', { exact: false })).toBeVisible();
  await panel.getByRole('button', { name: 'Try again' }).click();
  await expect(panel.getByText('We couldn’t check ad data updates.')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Update now' })).toBeEnabled();
});
