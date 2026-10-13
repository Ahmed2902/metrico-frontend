import { expect, test } from '@playwright/test';
import { installSignedInApiMock, testStore } from './helpers/mock-api';
const base = '/v1/stores/store_test_1/conversion-delivery';
const destination = { id: '11111111-1111-4111-8111-111111111111', provider: 'META', externalId: 'pixel-123', displayName: 'Store tracking', status: 'ACTIVE', configJson: { authSource: 'META_CONNECTION', adAccountId: 'act_123' } };
const routeFor = (orderId: string, provider: string = 'META') => ({
  order: { id: orderId, name: '#1001', isTest: true },
  routing: { policy: 'OBSERVED_PAID_TOUCHES_V1', windowDays: 30, eligibleProviders: [provider], touches: [], lastPaidTouch: { provider, observedAt: '2026-10-13T08:00:00Z', basis: 'UTM', campaign: 'test', ad: null }, reason: 'PAID_TOUCH_FOUND', ambiguousTouches: 0 },
  channels: ['META', 'TIKTOK', 'GOOGLE_ADS'].map(value => ({ provider: value, sourceEligible: value === provider, enabled: true, decision: value === provider ? 'SOURCE_ELIGIBLE' : 'NO_PAID_TOUCH' })),
});
const overrides = {
  [`GET ${base}/destinations`]: { json: { items: [destination] } },
  [`GET ${base}/deliveries`]: { json: { items: [] } },
  [`GET ${base}/orders/order/routing`]: { json: routeFor('order') },
  [`GET ${base}/orders/22222222-2222-4222-8222-222222222222/routing`]: { json: routeFor('22222222-2222-4222-8222-222222222222') },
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
  await expect(panel.getByLabel('Google Ads validation destination')).toHaveAttribute('readonly', '');
  await expect(panel.getByLabel('Google Ads test code')).toHaveCount(0);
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

test('checkout test uses a synchronized test order and waits for worker acknowledgment', async ({ page }) => {
  let body: unknown;
  const orderId = '22222222-2222-4222-8222-222222222222';
  const testId = '33333333-3333-4333-8333-333333333333';
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: orderId, name: '#1001', currentTotalAmount: '15.00', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: request => {
      body = request.postDataJSON();
      return { json: { id: testId, provider: 'META', status: 'PENDING', testOnly: true } };
    },
    [`GET ${base}/tests/${testId}`]: { json: { id: testId, provider: 'META', status: 'DELIVERED', providerRequestId: 'real-test-receipt', testOnly: true } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await expect(panel.getByLabel('Test-payment order')).toHaveValue(orderId);
  await expect(panel.getByRole('button', { name: 'Run checkout test' })).toBeDisabled();
  await panel.getByLabel('Meta test code').fill('TEST123');
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Meta checkout result' })).toContainText('Meta: checkout test queued or retrying.');
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Meta checkout result' })).toContainText('Meta: channel accepted the checkout test.', { timeout: 15000 });
  expect(body).toEqual({ orderId, testEventCode: 'TEST123' });
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Meta checkout result' })).toContainText('Acceptance is not proof of ad attribution.');
});

test('purchase health separates Shopify orders, delivery acceptance and missing eligibility', async ({ page }, testInfo) => {
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/signal-health`]: { json: { commercePurchases: 100, providers: [{ provider: 'META', purchases: { orders: 100, accepted: 80, waiting: 5, failed: 3, notQueued: 12 }, destinations: [], facts: [] }] } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'Purchase tracking health' });
  await expect(panel).toContainText('Shopify purchases');
  await expect(panel).toContainText('80');
  await expect(panel).toContainText('Some purchases have not been queued.');
  await expect(panel).toContainText('does not confirm ad attribution');
  await panel.screenshot({ path: testInfo.outputPath('purchase-tracking-health.png') });
});


test('Google checkout validation remains validation-only even with a delivered terminal status', async ({ page }) => {
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: { json: { items: [{ ...destination, provider: 'GOOGLE_ADS' }] } },
    [`GET ${base}/orders/order/routing`]: { json: routeFor('order', 'GOOGLE_ADS') },
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1', currentTotalAmount: '15', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: { json: { id: 'test', provider: 'GOOGLE_ADS', status: 'DELIVERED', reasonCode: 'VALIDATION_PASSED', googleValidationOnly: true, testOnly: true } },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Google Ads checkout result' })).toContainText('No conversion was uploaded.');
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Google Ads checkout result' })).not.toContainText('Meta: channel accepted the checkout test.');
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Google Ads checkout result' })).not.toContainText('Test Events screen');
});

test('a successful manual checkout-status retry clears an earlier polling error', async ({ page }) => {
  let checks = 0;
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1', currentTotalAmount: '15', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: { json: { id: 'test', provider: 'META', status: 'PENDING', testOnly: true } },
    [`GET ${base}/tests/test`]: () => ++checks === 1 ? { status: 503, json: { error: { message: 'Temporary status outage' } } } : { json: { id: 'test', provider: 'META', status: 'DELIVERED', testOnly: true } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByLabel('Meta test code').fill('TEST123');
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await panel.getByRole('button', { name: 'Check test status again' }).click({ timeout: 15000 });
  await expect(panel.getByRole('region', { name: 'Checkout test results' }).getByRole('status', { name: 'Meta checkout result' })).toContainText('Meta: channel accepted the checkout test.');
  await expect(panel).not.toContainText('Temporary status outage');
  await expect(panel.getByRole('button', { name: 'Check test status again' })).toHaveCount(0);
});

test('read-only members can inspect their active channel and change purchase health with the activity filter', async ({ page }) => {
  await installSignedInApiMock(page, { ...overrides,
    'GET /v1/stores': { json: { stores: [{ ...testStore, role: 'MEMBER' }] } },
    [`GET ${base}/destinations`]: { json: { items: [{ ...destination, provider: 'GOOGLE_ADS' }] } },
    [`GET ${base}/signal-health`]: { json: { commercePurchases: 1, providers: ['META', 'GOOGLE_ADS'].map(provider => ({ provider, purchases: { orders: 1, accepted: 0, waiting: 0, failed: 0, notQueued: 1 }, destinations: [], facts: [] })) } },
  });
  await page.goto('/app/integrations');
  const health = page.getByRole('region', { name: 'Purchase tracking health' });
  await expect(health).toContainText('Are your purchases reaching Google Ads?');
  await page.getByLabel('Purchase sharing activity channel').selectOption('META');
  await expect(health).toContainText('Are your purchases reaching Meta?');
  await expect(page.getByRole('button', { name: 'Turn on purchase sharing' })).toHaveCount(0);
});

const emptyRouting = { policy: 'OBSERVED_PAID_TOUCHES_V1', windowDays: 30, eligibleProviders: [], touches: [], lastPaidTouch: null, reason: 'NO_PAID_TOUCH', ambiguousTouches: 0 };
for (const provider of ['META', 'TIKTOK', 'GOOGLE_ADS'] as const) {
 test(`${provider} checkout guide separates paid source, destination and isolated receipt test`, async ({ page }) => {
  const touch = { provider, observedAt: '2026-10-13T08:00:00Z', basis: 'UTM', campaign: 'review-test', ad: null };
  await installSignedInApiMock(page, { ...overrides,
   [`GET ${base}/destinations`]: { json: { items: [{ ...destination, provider }] } },
   [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1', currentTotalAmount: '15', currencyCode: 'USD' }] } },
   [`GET ${base}/orders/order/routing`]: { json: { order: { id: 'order', name: '#1', isTest: true }, routing: { ...emptyRouting, eligibleProviders: [provider], touches: [touch], lastPaidTouch: touch, reason: 'PAID_TOUCH_FOUND' }, channels: ['META', 'TIKTOK', 'GOOGLE_ADS'].map(p => ({ provider: p, sourceEligible: p === provider, enabled: true, decision: p === provider ? 'SOURCE_ELIGIBLE' : 'NO_PAID_TOUCH' })) } },
  });
  await page.goto('/app/integrations');
  await page.getByLabel('Ad channel for purchase sharing').selectOption(provider);
  const names = { META: 'Meta', TIKTOK: 'TikTok', GOOGLE_ADS: 'Google Ads' };
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  const source = panel.getByRole('region', { name: 'Purchase source check' });
  await expect(source).toContainText(`Last recorded paid touch: ${names[provider]}`);
  await expect(source).toContainText('Merchant-supplied URL tags; not verified platform attribution.');
  await expect(panel).toContainText('The source check is refreshed before testing.');
  if (provider === 'GOOGLE_ADS') await expect(panel).toContainText('Google validates only; no conversion is uploaded.');
  if (provider === 'META') await panel.screenshot({ path: `artifacts/browser/source-routing-${test.info().project.name}.png` });
 });
}
test('a direct checkout is not silently attributed to the connected Meta account', async ({ page }) => {
 await installSignedInApiMock(page, { ...overrides,
  [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1', currentTotalAmount: '15', currencyCode: 'USD' }] } },
  [`GET ${base}/orders/order/routing`]: { json: { order: { id: 'order', name: '#1', isTest: true }, routing: emptyRouting, channels: ['META', 'TIKTOK', 'GOOGLE_ADS'].map(provider => ({ provider, sourceEligible: false, enabled: true, decision: 'NO_PAID_TOUCH' })) } },
 });
 await page.goto('/app/integrations');
 const panel = page.getByRole('region', { name: 'All-channel tracking test' });
 await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
 await panel.getByRole('button', { name: 'Load test orders' }).click();
 await expect(panel.getByRole('region', { name: 'Purchase source check' })).toContainText('Last recorded paid touch: Unknown');
 await expect(panel).toContainText('A direct visit is not automatically assigned to your connected ad account.');
});


test('one checkout button tests a mixed journey across all three configured channels', async ({ page }) => {
  const channels = ['META', 'TIKTOK', 'GOOGLE_ADS'] as const;
  const channelDestinations = channels.map((provider, i) => ({ ...destination, id: `destination-${i}`, provider }));
  const calls: Array<{ destination: string; body: unknown }> = [];
  const routing = routeFor('order');
  const mixedRouting = {
    ...routing,
    routing: { ...routing.routing, eligibleProviders: [...channels], lastPaidTouch: { ...routing.routing.lastPaidTouch, provider: 'GOOGLE_ADS' } },
    channels: channels.map(provider => ({ provider, sourceEligible: true, enabled: true, decision: 'SOURCE_ELIGIBLE' })),
  };
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: { json: { items: channelDestinations } },
    [`GET ${base}/orders/order/routing`]: { json: mixedRouting },
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1001', currentTotalAmount: '100', currencyCode: 'USD' }] } },
    ...Object.fromEntries(channelDestinations.map(item => [`POST ${base}/destinations/${item.id}/test-purchase`, (request: import('@playwright/test').Request) => {
      calls.push({ destination: item.provider, body: request.postDataJSON() });
      return { json: { id: `test-${item.provider}`, provider: item.provider, status: 'DELIVERED', reasonCode: item.provider === 'GOOGLE_ADS' ? 'VALIDATION_PASSED' : null, googleValidationOnly: item.provider === 'GOOGLE_ADS', testOnly: true } };
    }])),
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByLabel('Meta test code').fill('META123');
  await panel.getByLabel('TikTok test code').fill('TIKTOK123');
  await expect(panel.getByLabel('Google Ads validation destination')).toHaveAttribute('readonly', '');
  // Switching setup does not remove the other channels' codes or the shared test.
  await page.getByLabel('Ad channel for purchase sharing').selectOption('GOOGLE_ADS');
  await expect(panel.getByLabel('Meta test code')).toHaveValue('META123');
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('status', { name: 'Meta checkout result' })).toContainText('channel accepted');
  await expect(panel.getByRole('status', { name: 'TikTok checkout result' })).toContainText('channel accepted');
  await expect(panel.getByRole('status', { name: 'Google Ads checkout result' })).toContainText('No conversion was uploaded.');
  expect(calls).toEqual(expect.arrayContaining([
    { destination: 'META', body: { orderId: 'order', testEventCode: 'META123' } },
    { destination: 'TIKTOK', body: { orderId: 'order', testEventCode: 'TIKTOK123' } },
    { destination: 'GOOGLE_ADS', body: { orderId: 'order' } },
  ]));
  expect(calls).toHaveLength(3);
});

test('TikTok-only checkout never sends to Meta even while Meta is selected in setup', async ({ page }) => {
  const tiktok = { ...destination, id: 'tiktok-destination', provider: 'TIKTOK' };
  const calls: string[] = [];
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: { json: { items: [destination, tiktok] } },
    [`GET ${base}/orders/order/routing`]: { json: routeFor('order', 'TIKTOK') },
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1001', currentTotalAmount: '100', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: () => { calls.push('META'); return { status: 500 }; },
    [`POST ${base}/destinations/${tiktok.id}/test-purchase`]: () => { calls.push('TIKTOK'); return { json: { id: 'test-tiktok', provider: 'TIKTOK', status: 'DELIVERED', testOnly: true } }; },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByLabel('Meta test code').fill('META123');
  await panel.getByLabel('TikTok test code').fill('TIKTOK123');
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('status', { name: 'TikTok checkout result' })).toContainText('channel accepted');
  await expect(panel.getByRole('status', { name: 'Meta checkout result' })).toContainText('No eligible paid touch');
  expect(calls).toEqual(['TIKTOK']);
});

test('checkout results retain another channel success when one channel fails', async ({ page }) => {
  const tiktok = { ...destination, id: 'tiktok-destination', provider: 'TIKTOK' };
  const routing = routeFor('order');
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: { json: { items: [destination, tiktok] } },
    [`GET ${base}/orders/order/routing`]: { json: { ...routing, routing: { ...routing.routing, eligibleProviders: ['META', 'TIKTOK'] }, channels: routing.channels.map(item => item.provider === 'TIKTOK' ? { ...item, sourceEligible: true, decision: 'SOURCE_ELIGIBLE' } : item) } },
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1001', currentTotalAmount: '100', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: { status: 409, json: { message: 'No permitted matching identifier', code: 'MATCH_MISSING' } },
    [`POST ${base}/destinations/${tiktok.id}/test-purchase`]: { json: { id: 'test-tiktok', provider: 'TIKTOK', status: 'DELIVERED', testOnly: true } },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByLabel('Meta test code').fill('META123');
  await panel.getByLabel('TikTok test code').fill('TIKTOK123');
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('status', { name: 'Meta checkout result' })).toContainText('No permitted matching identifier');
  await expect(panel.getByRole('status', { name: 'TikTok checkout result' })).toContainText('channel accepted');
});


test('disabling a destination clears its old connection and checkout receipts', async ({ page }) => {
  let disabled = false;
  await installSignedInApiMock(page, { ...overrides,
    [`GET ${base}/destinations`]: () => ({ json: { items: [{ ...destination, status: disabled ? 'DISABLED' : 'ACTIVE' }] } }),
    [`POST ${base}/destinations/${destination.id}/test`]: { json: { provider: 'META', status: 'TEST_EVENT_ACCEPTED', testId: 'sample', checkedAt: '2026-10-13T08:00:00Z', validationWarningCount: 0 } },
    [`GET ${base}/test-orders`]: { json: { orders: [{ id: 'order', name: '#1001', currentTotalAmount: '100', currencyCode: 'USD' }] } },
    [`POST ${base}/destinations/${destination.id}/test-purchase`]: { json: { id: 'test', provider: 'META', status: 'DELIVERED', testOnly: true } },
    [`POST ${base}/destinations/${destination.id}/disable`]: () => { disabled = true; return { json: { ...destination, status: 'DISABLED' } }; },
  });
  await page.goto('/app/integrations');
  const panel = page.getByRole('region', { name: 'All-channel tracking test' });
  await panel.getByLabel('Meta test code').fill('META123');
  await panel.getByRole('button', { name: 'Send Meta test event' }).click();
  await expect(panel).toContainText('Meta accepted the test request.');
  await panel.getByText('Test a complete checkout · Development stores', { exact: true }).click();
  await panel.getByRole('button', { name: 'Load test orders' }).click();
  await panel.getByRole('button', { name: 'Run checkout test' }).click();
  await expect(panel.getByRole('status', { name: 'Meta checkout result' })).toContainText('channel accepted');
  page.once('dialog', dialog => void dialog.accept());
  await page.getByRole('button', { name: 'Turn off', exact: true }).click();
  await expect(panel.getByLabel('Meta test code')).toBeDisabled();
  await expect(panel.getByLabel('Meta test code')).toHaveValue('');
  await expect(panel).not.toContainText('Meta accepted the test request.');
  await expect(panel.getByRole('region', { name: 'Checkout test results' })).toHaveCount(0);
});
