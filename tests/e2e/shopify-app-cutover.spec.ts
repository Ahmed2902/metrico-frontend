import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore, testUser } from './helpers/mock-api';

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
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  expect(requests).toBe(2);
});

test('login and signup lead to Shopify entry without standalone account forms', async ({ page }) => {
  await page.goto('/login');
  await expect(page).toHaveURL(/\/install/);
  await expect(page.getByRole('heading', { name: 'Use Metrico inside Shopify.' })).toBeVisible();
  await page.goto('/signup');
  await expect(page).toHaveURL(/\/install/);
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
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

test('public calculators reject malformed costs and preserve genuine zero', async ({ page }) => {
  await page.goto('/tools/contribution-margin-calculator');
  await page.getByLabel('Net revenue', { exact: false }).fill('10000');
  await page.getByLabel('COGS', { exact: false }).fill('3,500');
  await page.getByLabel('Other variable costs', { exact: false }).fill('1000');
  await page.getByLabel('Compatible ad spend', { exact: false }).fill('2000');
  await expect(page.getByText('Enter values', { exact: true })).toBeVisible();
  await page.getByLabel('COGS', { exact: false }).fill('3500');
  await expect(page.getByText('$3,500.00', { exact: true })).toBeVisible();
  await page.getByLabel('COGS', { exact: false }).fill('0');
  await expect(page.getByText('$7,000.00', { exact: true })).toBeVisible();
});

test('public price and alternative navigation are consistent', async ({ page }) => {
  await page.goto('/faq');
  await expect(page.getByText(/Essentials at \$49\.99\/month and Pro at \$84\.99\/month/)).toBeVisible();
  await page.goto('/alternatives');
  const href = await page.locator('a[href^="/alternatives/"]').first().getAttribute('href');
  await page.goto(href!);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Alternatives', exact: true })).toHaveAttribute('href', '/alternatives');
});
