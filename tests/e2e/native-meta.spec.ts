import { expect, test } from '@playwright/test';
import { installSignedInApiMock } from './helpers/mock-api';
import { commerceSnapshot } from './helpers/commerce-fixture';

const scope = '/v1/stores/store_test_1';
const destination = { id: 'dest-native', provider: 'TIKTOK', externalId: '123', displayName: 'Store dataset', status: 'ACTIVE', configJson: { deliveryMode: 'SHADOW', adAccountId: 'act_123' } };

test('review connections hide Meta and Google even with existing saved accounts', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await installSignedInApiMock(page, {
    [`POST ${scope}/integrations/tiktok/install`]: { status: 409, json: { error: { code: 'TIKTOK_REVIEW_TEST', message: 'TikTok authorization reached.' } } },
    [`GET ${scope}/integrations/tiktok/status`]: { json: { status: 'DISCONNECTED', selectedAdvertiserIds: [], selectedCatalogIds: [], scopes: [] } },
  });
  await page.goto('/app/integrations?meta=connected&metaError=META_OAUTH_FAILED');
  await expect(page.getByRole('region', { name: 'TikTok connection', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Meta connection', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Connect Meta|Connect Google/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Connect TikTok', exact: true }).click();
  await expect.poll(() => requests.some(url => url.endsWith('/integrations/tiktok/install'))).toBe(true);
  expect(requests.some(url => /integrations\/(meta|google)/.test(url))).toBe(false);
  await expect(page.getByText('Meta was not connected.', { exact: true })).toHaveCount(0);
});

test('Testing sends only an explicitly requested native test event', async ({ page }) => {
  const writes: unknown[] = [];
  await installSignedInApiMock(page, {
    [`GET ${scope}/conversion-delivery/destinations`]: { json: { items: [destination, { ...destination, id: 'retired-meta', provider: 'META' }, { ...destination, id: 'retired-google', provider: 'GOOGLE_ADS' }] } },
    [`GET ${scope}/conversion-delivery/test-orders`]: { json: { orders: [] } },
    [`POST ${scope}/conversion-delivery/destinations/dest-native/test`]: request => {
      writes.push(request.postDataJSON());
      return { json: { provider: 'TIKTOK', status: 'TEST_EVENT_ACCEPTED', testId: 'test-native', providerRequestId: 'receipt-123', checkedAt: '2026-10-21T08:00:00Z', liveDeliveryVerified: false } };
    },
  });
  await page.goto('/app/testing');
  const send = page.getByRole('button', { name: 'Send TikTok test event', exact: true });
  await expect(send).toBeDisabled();
  expect(writes).toEqual([]);
  await expect(page.getByLabel('Meta test code', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Send Meta|Validate Google/ })).toHaveCount(0);
  await page.getByLabel('TikTok test code', { exact: true }).fill('TEST_NATIVE');
  await send.click();
  await expect(page.getByText('TikTok accepted the test request.', { exact: false })).toBeVisible();
  expect(writes).toEqual([{ testEventCode: 'TEST_NATIVE' }]);
});

test('Availability shares the date picker, preserves exact dates and batches product images', async ({ page }, info) => {
  const first = '11111111-1111-4111-8111-111111111111';
  const second = '22222222-2222-4222-8222-222222222222';
  const images: string[][] = [];
  const dates: string[] = [];
  const snapshot = { ...commerceSnapshot, variants: [
    { ...commerceSnapshot.variants[0], productId: first, productTitle: 'Everyday T-shirt' },
    { ...commerceSnapshot.variants[0], id: 'variant-2', productId: second, productTitle: 'Cotton hoodie' },
  ] };
  await installSignedInApiMock(page, {
    [`GET ${scope}/commerce/snapshot`]: request => { dates.push(new URL(request.url()).search); return { json: snapshot }; },
    [`GET ${scope}/analytics/products/images`]: request => {
      const ids = new URL(request.url()).searchParams.get('ids')!.split(','); images.push(ids);
      return { json: { items: ids.map(productId => ({ productId, imageUrl: '/brand/providers/shopify.svg' })) } };
    },
  });
  await page.goto('/app/inventory/availability');
  await expect(page.getByRole('heading', { name: 'Availability & runway', exact: true })).toBeVisible();
  const period = page.getByRole('combobox', { name: 'Analytics period' });
  await expect(period.locator('option')).toHaveText(['Today', 'Yesterday', 'Last 7 days', 'Last 14 days', 'Last 30 days', 'Last 90 days', 'This month', 'Last month', 'Custom range…']);
  await expect(page.locator('.premium-table .product-thumbnail img')).toHaveCount(2);
  expect(images).toHaveLength(1);
  expect(images[0]!.sort()).toEqual([first, second]);
  await period.selectOption('CUSTOM');
  await page.getByLabel('From', { exact: true }).fill('2026-10-01');
  await page.getByLabel('To', { exact: true }).fill('2026-10-14');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect.poll(() => dates.some(value => value.includes('from=2026-10-01') && value.includes('to=2026-10-14'))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.screenshot({ path: `artifacts/browser/native-availability-${info.project.name}.png`, fullPage: true });
  await page.evaluate(() => { document.documentElement.setAttribute('data-stride-theme', 'dark'); document.documentElement.classList.add('stride-dark'); document.documentElement.classList.remove('stride-light'); });
  await page.screenshot({ path: `artifacts/browser/native-availability-dark-${info.project.name}.png`, fullPage: true });
});

