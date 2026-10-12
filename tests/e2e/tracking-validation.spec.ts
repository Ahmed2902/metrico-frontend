import { expect, test } from '@playwright/test';
import { installSignedInApiMock } from './helpers/mock-api';
const base = '/v1/stores/store_test_1/conversion-delivery';
const destination = { id: '11111111-1111-4111-8111-111111111111', provider: 'META', externalId: 'pixel-123', displayName: 'Store tracking', status: 'ACTIVE', configJson: { authSource: 'META_CONNECTION', adAccountId: 'act_123' } };
const overrides = {
  [`GET ${base}/destinations`]: { json: { items: [destination] } },
  [`GET ${base}/deliveries`]: { json: { items: [] } },
};
test('Meta test requires a code and separates acceptance from real purchase verification', async ({ page }) => {
  let input: unknown;
  await installSignedInApiMock(page, { ...overrides,
    [`POST ${base}/destinations/${destination.id}/test`]: request => {
      input = request.postDataJSON();
      return { json: { provider: 'META', status: 'TEST_EVENT_ACCEPTED', testId: 'metrico-test:sample', providerRequestId: 'receipt', checkedAt: '2026-10-12T08:00:00Z', liveDeliveryVerified: false, validationWarningCount: 0 } };
    },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Meta tracking test' });
  await expect(panel.getByRole('button', { name: 'Send Meta test event' })).toBeDisabled();
  await panel.getByLabel('Meta test code').fill('TEST123');
  await panel.getByRole('button', { name: 'Send Meta test event' }).click();
  await expect(panel.getByRole('status')).toContainText('Meta accepted the test request.');
  await expect(panel.getByRole('status')).toContainText('A real purchase still needs storefront capture');
  expect(input).toEqual({ testEventCode: 'TEST123' });
  await expect(page.getByRole('region', { name: 'Conversion signal quality' })).toBeHidden();
  await page.getByText('Advanced tracking settings and diagnostics', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Conversion signal quality' })).toBeVisible();
});
test('Google validation does not ask for a test code or claim delivery', async ({ page }) => {
  let input: unknown;
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: { json: { items: [{ ...destination, provider: 'GOOGLE_ADS' }] } },
    [`POST ${base}/destinations/${destination.id}/test`]: request => {
      input = request.postDataJSON();
      return { json: { provider: 'GOOGLE_ADS', status: 'VALIDATION_PASSED', testId: 'metrico-test:google', providerRequestId: null, checkedAt: '2026-10-12T08:00:00Z', liveDeliveryVerified: false, validationWarningCount: 1 } };
    },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
  const panel = page.getByRole('region', { name: 'Google Ads tracking test' });
  await expect(panel.locator('input')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Validate Google setup' }).click();
  await expect(panel.getByRole('status')).toContainText('No conversion was uploaded.');
  await expect(panel.getByRole('status')).toContainText('1 warning(s)');
  expect(input).toEqual({});
});

test('Last 30 days includes today in the store timezone and contains exactly 30 dates', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-12T12:00:00Z') });
  const queries: URLSearchParams[] = [];
  await installSignedInApiMock(page, {
    'GET /v1/stores/store_test_1/analytics/products': request => {
      queries.push(new URL(request.url()).searchParams);
      return { json: { window: { days: 30, current: { from: '2026-09-13', to: '2026-10-12' }, comparison: { from: '2026-08-14', to: '2026-09-12' } }, currency: 'USD', pagination: { page: 1, limit: 25, total: 0, totalPages: 1 }, items: [] } };
    },
  });
  await page.goto('/app/products');
  await expect.poll(() => queries.length).toBeGreaterThan(0);
  expect(queries.at(-1)!.get('from')).toBe('2026-09-13');
  expect(queries.at(-1)!.get('to')).toBe('2026-10-12');
  expect(queries.at(-1)!.get('days')).toBe('30');
});

 test('storefront check reports the actual receipt time rather than claiming provider delivery', async ({ page }) => {
  await installSignedInApiMock(page, {
    'GET /v1/stores/store_test_1/pixel/status': { json: { status: 'ACTIVE', lastEventAt: '2026-10-12T08:00:00Z', collectorUrl: null, requiredShopifyScopes: [] } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Storefront tracking check' });
  await panel.getByRole('button', { name: 'Check storefront tracking' }).click();
  await expect(panel.getByRole('status')).toContainText('Last event received:');
  await expect(panel.getByRole('status')).toContainText('This checks collection in Metrico.');
 });
