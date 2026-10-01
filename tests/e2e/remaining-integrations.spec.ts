import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore, testBillingState } from './helpers/mock-api';
const id = '33333333-3333-4333-8333-333333333333';
const consentPath = `/v1/mcp/oauth/authorization-requests/${id}`;
const consent = { id, client: { id: 'https://advisor.example/client.json', name: 'Advisor' }, redirectUri: 'https://advisor.example/callback', scopes: ['mcp:read', 'offline_access'], expiresAt: '2099-01-01T00:00:00Z', stores: [{ ...testStore }] };
const base = `/v1/stores/${testStore.id}`;
const destinations = `${base}/conversion-delivery/destinations`;
const sync = `${base}/advertising/reconciliation`;
const state = { id: 'sync-meta', provider: 'META', status: 'IDLE', nextDailyAt: '2099-01-01T00:00:00Z', nextCatalogAt: null, manualRequestedAt: null, urgentAt: null, urgentKinds: [], lastStartedAt: null, lastSucceededAt: null, lastCatalogSucceededAt: null, retryAt: null, failureCount: 0, suspendedReason: null, lastError: null };
const emptyConnections = {
  [`GET ${destinations}`]: { json: { items: [] } },
  [`GET ${base}/conversion-delivery/deliveries`]: { json: { items: [] } },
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
    [`POST ${consentPath}/approve`]: request => { body = request.postDataJSON(); return { json: { redirectUrl: 'https://advisor.example/callback?code=opaque&iss=https%3A%2F%2Fapi.stride.test' } }; },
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
  await installSignedInApiMock(page, { [`GET ${consentPath}`]: { json: { ...consent, expiresAt: '2020-01-01T00:00:00Z', stores: [{ ...testStore, id: 'other' }] } } });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Deny access' })).toBeDisabled();
});
test('Meta conversion setup sends a secret once and clears it after save', async ({ page }) => {
  let input: Record<string, unknown> = {};
  await installSignedInApiMock(page, { ...emptyConnections,
    [`PUT ${destinations}`]: request => { input = request.postDataJSON(); return { json: { id: 'destination', ...input, accessToken: undefined, status: 'ACTIVE' } }; },
  });
  await page.goto('/app/integrations');
  const form = page.getByRole('form', { name: 'Meta conversion setup' });
  await form.getByLabel('Pixel / dataset ID').fill('pixel-123');
  await form.getByLabel('Events API access token').fill('secret-token-123');
  await form.getByRole('button', { name: 'Save destination' }).click();
  await expect(page.getByText('Destination saved.', { exact: false })).toBeVisible();
  await expect(form.getByLabel('Events API access token')).toHaveValue('');
  expect(input).toEqual({ provider: 'META', externalId: 'pixel-123', accessToken: 'secret-token-123' });
  expect(await page.content()).not.toContain('secret-token-123');
});
test('Google conversion setup uses OAuth and defaults consent without a secret input', async ({ page }) => {
  let input: Record<string, unknown> = {};
  await installSignedInApiMock(page, { ...emptyConnections,
    [`PUT ${destinations}`]: request => { input = request.postDataJSON(); return { json: { id: 'google-destination', ...input, status: 'ACTIVE' } }; },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Conversion provider', { exact: true }).selectOption('GOOGLE_ADS');
  const form = page.getByRole('form', { name: 'Google Ads conversion setup' });
  await form.getByLabel('Conversion action ID', { exact: true }).fill('12345');
  await form.getByLabel('Google Ads customer ID (10 digits)', { exact: true }).fill('1234567890');
  await expect(form.getByLabel('Events API access token')).toHaveCount(0);
  await form.getByRole('button', { name: 'Save destination' }).click();
  await expect(page.getByText('Destination saved.', { exact: false })).toBeVisible();
  expect(input).toEqual({ provider: 'GOOGLE_ADS', externalId: '12345', customerId: '1234567890', googleConsentMode: 'ACCOUNT_DEFAULT' });
});
test('members can see delivery retries but cannot configure conversions or sync', async ({ page }) => {
  await installSignedInApiMock(page, { ...emptyConnections,
    'GET /v1/stores': { json: { stores: [{ ...testStore, role: 'MEMBER' }] } },
    [`GET ${base}/conversion-delivery/deliveries`]: { json: { items: [{ id: 'delivery', provider: 'TIKTOK', shopifyOrderId: '1001', eventName: 'PURCHASE', eventAt: '2026-10-01T00:00:00Z', value: '50', currencyCode: 'USD', status: 'RETRY', attempts: 1, nextAttemptAt: '2099-01-01T00:00:00Z', deliveredAt: null, lastError: 'Rate limit reached', destination: { id: 'pixel', externalId: '123' } }] } },
  });
  await page.goto('/app/integrations');
  await expect(page.getByText('Rate limit reached', { exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: /conversion setup/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sync Meta now' })).toHaveCount(0);
});
test('Essentials blocks unselected provider setup while preserving read access', async ({ page }) => {
  await installSignedInApiMock(page, { ...emptyConnections,
    [`GET ${base}/billing`]: { json: { ...testBillingState, effectivePlan: 'ESSENTIALS', essentialsAdProvider: 'META', entitlements: { ...testBillingState.entitlements, serverSideConversions: 'SELECTED_PROVIDER' } } },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Conversion provider', { exact: true }).selectOption('TIKTOK');
  await expect(page.getByText('Select this channel or upgrade your plan to configure it.', { exact: true })).toBeVisible();
  await expect(page.getByRole('form', { name: 'TikTok conversion setup' })).toHaveCount(0);
});
test('queued sync polls to server-confirmed success', async ({ page }) => {
  let requested = false; let reads = 0;
  await installSignedInApiMock(page, { ...emptyConnections,
    [`POST ${sync}/META/sync`]: () => { requested = true; return { status: 202, json: { provider: 'META', status: 'QUEUED', reconciliationId: 'sync-meta' } }; },
    [`GET ${sync}`]: () => { if (requested) reads++; return { json: { providers: [{ ...state, ...(requested && reads === 1 ? { manualRequestedAt: '2026-10-01T00:00:00Z' } : requested ? { lastSucceededAt: '2026-10-01T00:05:00Z' } : {}) }] } }; },
  });
  await page.clock.install();
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Sync Meta now' }).click();
  await expect(page.getByText('Meta sync is queued.', { exact: false })).toBeVisible();
  await page.clock.fastForward(16_000);
  await expect(page.getByText('Meta sync is queued.', { exact: false })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sync Meta now' })).toBeEnabled();
  expect(reads).toBeGreaterThanOrEqual(2);
});
test('destination disable uses the server ID and updates status', async ({ page }) => {
  let disabled = false;
  await installSignedInApiMock(page, { ...emptyConnections,
    [`GET ${destinations}`]: () => ({ json: { items: [{ id, provider: 'META', externalId: 'pixel-123', displayName: 'Shop pixel', status: disabled ? 'DISABLED' : 'ACTIVE', configJson: {} }] } }),
    [`POST ${destinations}/${id}/disable`]: () => { disabled = true; return { json: { status: 'DISABLED' } }; },
  });
  await page.goto('/app/integrations');
  page.on('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Disable pixel-123' }).click();
  await expect(page.getByText('Destination disabled.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Disable pixel-123' })).toHaveCount(0);
  expect(disabled).toBe(true);
});
test('conversion and MCP setup remain usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await installSignedInApiMock(page, { ...emptyConnections, [`GET ${consentPath}`]: { json: consent } });
  await page.goto('/app/integrations');
  await expect(page.getByRole('form', { name: 'Meta conversion setup' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/stride-capi-mobile.png', fullPage: true });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await expect(page.getByRole('button', { name: 'Approve read-only access' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/stride-mcp-mobile.png', fullPage: true });
});
test('TikTok setup preserves provider and test event configuration', async ({ page }) => {
  let input: unknown;
  await installSignedInApiMock(page, { ...emptyConnections, [`PUT ${destinations}`]: request => { input = request.postDataJSON(); return { json: { status: 'ACTIVE' } }; } });
  await page.goto('/app/integrations');
  await page.getByLabel('Conversion provider', { exact: true }).selectOption('TIKTOK');
  const form = page.getByRole('form', { name: 'TikTok conversion setup' });
  await form.getByLabel('Pixel / dataset ID').fill('tiktok-pixel');
  await form.getByLabel('Events API access token').fill('tiktok-secret');
  await form.getByLabel('Test event code (optional)').fill('test-event');
  await form.getByRole('button', { name: 'Save destination' }).click();
  await expect(page.getByText('Destination saved.', { exact: false })).toBeVisible();
  expect(input).toEqual({ provider: 'TIKTOK', externalId: 'tiktok-pixel', accessToken: 'tiktok-secret', testEventCode: 'test-event' });
});
test('MCP denial returns access_denied to the registered callback', async ({ page }) => {
  await installSignedInApiMock(page, { [`GET ${consentPath}`]: { json: consent }, [`POST ${consentPath}/deny`]: { json: { redirectUrl: 'https://advisor.example/callback?error=access_denied' } } });
  await page.goto(`/app/developer/mcp?request_id=${id}`);
  await page.getByRole('button', { name: 'Deny access' }).click();
  await expect(page.getByRole('link', { name: 'Return to AI client' })).toHaveAttribute('href', 'https://advisor.example/callback?error=access_denied');
});
test('sync cooldown prevents immediate duplicate requests', async ({ page }) => {
  let requests = 0;
  await installSignedInApiMock(page, { ...emptyConnections, [`POST ${sync}/META/sync`]: () => { requests++; return { json: { provider: 'META', status: 'COOLDOWN', reconciliationId: 'sync-meta', retryAt: '2099-01-01T00:00:00Z' } }; } });
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Sync Meta now' }).click();
  await expect(page.getByRole('button', { name: 'Sync cooldown', exact: true })).toBeDisabled({ timeout: 15_000 });
  expect(requests).toBe(1);
});
test('TikTok launch flag controls conversion configuration and manual sync', async ({ page }) => {
  const enabled = process.env.NEXT_PUBLIC_ENABLE_TIKTOK !== 'false';
  await installSignedInApiMock(page, { ...emptyConnections,
    [`GET ${destinations}`]: { json: { items: [{ id, provider: 'TIKTOK', externalId: 'legacy-tiktok', displayName: 'Existing TikTok', status: 'ACTIVE', configJson: {} }] } },
    [`GET ${sync}`]: { json: { providers: [{ ...state, provider: 'TIKTOK' }] } },
  });
  await page.goto('/app/integrations');
  await expect(page.getByRole('heading', { name: 'Server-side conversions', exact: true })).toBeVisible();
  await expect(page.getByLabel('Conversion provider', { exact: true }).locator('option[value="TIKTOK"]')).toHaveCount(enabled ? 1 : 0);
  await expect(page.getByRole('button', { name: 'Configure legacy-tiktok', exact: true })).toHaveCount(enabled ? 1 : 0);
  await expect(page.getByRole('button', { name: 'Sync TikTok now', exact: true })).toHaveCount(enabled ? 1 : 0);
  // Existing destinations remain observable and can be disabled even with new setup turned off.
  await expect(page.getByRole('button', { name: 'Disable legacy-tiktok', exact: true })).toBeVisible();
});
