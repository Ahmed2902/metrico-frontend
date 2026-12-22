import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore, testUser } from './helpers/mock-api';
import { startLive } from './helpers/live';

// These flows only exist on real data; the sample store shows what is connected and changes nothing.
test.beforeEach(({ page }) => startLive(page));

test('Shopify bootstrap establishes the store without calling legacy refresh', async ({ page }) => {
  let refresh = 0;
  let bootstrap = 0;
  await installSignedInApiMock(page, {
    'POST /v1/auth/refresh': () => { refresh++; return { status: 500 }; },
    'POST /v1/integrations/shopify/session/bootstrap': request => {
      bootstrap++;
      expect(request.headers().authorization).toContain('Bearer ');
      return { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: '123', role: 'OWNER' } } };
    },
  });
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toBeVisible();
  expect(bootstrap).toBe(1);
  expect(refresh).toBe(0);
});

test('a rejected Shopify session shows retry without redirecting into legacy login', async ({ page }) => {
  await installSignedInApiMock(page, {
    'POST /v1/integrations/shopify/session/bootstrap': { status: 401, json: { error: { message: 'Shopify session expired', code: 'SHOPIFY_SESSION_INVALID' } } },
  });
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Open Metrico from Shopify.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Retry session' })).toBeVisible();
  await expect(page).toHaveURL(/\/app\/settings/);
});

test('expired ID tokens retry once only when the backend requests refresh', async ({ page }) => {
  let requests = 0;
  await installSignedInApiMock(page, {
    'POST /v1/integrations/shopify/session/bootstrap': () => {
      requests++;
      return requests === 1 ? { status: 401, headers: { 'X-Shopify-Retry-Invalid-Session-Request': '1' }, json: { message: 'expired' } }
        : { json: { store: { id: testStore.id, shop: testStore.myshopifyDomain }, user: { id: testUser.id, shopifyUserId: '123', role: 'OWNER' } } };
    },
  });
  await page.goto('/app/settings');
  await expect(page.getByRole('heading', { name: 'Settings & billing', exact: true })).toBeVisible();
  expect(requests).toBe(2);
});

test('login and signup lead to Shopify entry without standalone account forms', async ({ request }) => {
  for (const path of ['/login', '/signup']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/install');
  }
  expect((await request.get('/install', { maxRedirects: 0 })).headers()['location']).toMatch(/^https:\/\/apps\.shopify\.com\/[a-z0-9-]+$/);
});

test('Google incremental sync reports queued work without fabricating completion totals', async ({ page }) => {
  await installSignedInApiMock(page, {
    'GET /v1/stores/store_test_1/integrations/google-ads/status': { json: { id: 'google', status: 'ACTIVE', selectedCustomerIds: ['1111111111'], scopes: [], apiVersion: 'v25', lastSyncedAt: null, lastSyncStatus: null, lastSyncError: null } },
    'POST /v1/stores/store_test_1/integrations/google-ads/sync': { status: 202, json: { provider: 'GOOGLE_ADS', status: 'QUEUED', reconciliationId: 'job-1' } },
  });
  await page.goto('/app/integrations');
  await page.getByRole('button', { name: 'Sync recent 35 days' }).click();
  await expect(page.getByText('Google Ads sync is queued.', { exact: false })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Latest Google Ads sync result' })).toHaveCount(0);
});
