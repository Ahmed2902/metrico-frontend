import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkoutMatchingSummary, purchaseEventTimeLabel, reconcileCheckoutTestResult, runTouchedCheckoutTests, trackingSetupKey } from '../../src/modules/conversions/checkout-test-routing.ts';

const providers = ['META', 'TIKTOK', 'GOOGLE_ADS'];
function fixture(touched = providers) {
  const calls = [];
  const input = {
    routing: {
      order: { id: 'order', name: '#1001', isTest: true },
      routing: { eligibleProviders: touched, reason: touched.length ? 'PAID_TOUCH_FOUND' : 'NO_PAID_TOUCH', ambiguousTouches: 0 },
      channels: providers.map(provider => ({ provider, sourceEligible: touched.includes(provider), enabled: true, decision: touched.includes(provider) ? 'SOURCE_ELIGIBLE' : 'NO_PAID_TOUCH' })),
    },
    destinations: providers.map(provider => ({ id: provider, provider, status: 'ACTIVE' })),
    codes: { META: ' META123 ', TIKTOK: ' TIKTOK123 ', GOOGLE_ADS: '' },
    enabledProviders: providers,
    queue: async (destinationId, code) => {
      calls.push({ destinationId, code });
      return { id: destinationId, eventKey: `event:${destinationId}`, provider: destinationId, status: 'PENDING', testOnly: true, googleValidationOnly: destinationId === 'GOOGLE_ADS' };
    },
  };
  return { input, calls };
}

test('one mixed journey queues every eligible channel with its own code and no Google code', async () => {
  const { input, calls } = fixture();
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls, [{ destinationId: 'META', code: 'META123' }, { destinationId: 'TIKTOK', code: 'TIKTOK123' }, { destinationId: 'GOOGLE_ADS', code: undefined }]);
  assert.equal(results.filter(item => item.result).length, 3);
  assert.equal(results[2].result.googleValidationOnly, true);
});

for (const provider of providers) test(`${provider}-only journey never falls back to another channel`, async () => {
  const { input, calls } = fixture([provider]);
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls.map(item => item.destinationId), [provider]);
  assert.equal(results.filter(item => item.message).length, 2);
});

test('organic/direct without retained paid evidence queues nothing', async () => {
  const { input, calls } = fixture([]);
  const results = await runTouchedCheckoutTests(input);
  assert.equal(calls.length, 0);
  assert.ok(results.every(item => item.message.includes('No eligible paid touch')));
});

test('disabled sharing is explicit without hiding other successful channels', async () => {
  const { input, calls } = fixture();
  input.routing.channels[1] = { ...input.routing.channels[1], enabled: false, decision: 'DESTINATION_DISABLED' };
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls.map(item => item.destinationId), ['META', 'GOOGLE_ADS']);
  assert.match(results[1].message, /sharing is not enabled/);
});

test('latest destinations exclude a destination disabled since the preview', async () => {
  const { input, calls } = fixture();
  input.destinations[0].status = 'DISABLED';
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls.map(item => item.destinationId), ['TIKTOK', 'GOOGLE_ADS']);
  assert.match(results[0].message, /sharing is not enabled/);
});

test('missing code skips just that channel and does not block Google', async () => {
  const { input, calls } = fixture();
  input.codes.TIKTOK = '  ';
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls.map(item => item.destinationId), ['META', 'GOOGLE_ADS']);
  assert.match(results[1].message, /Enter the TikTok test code/);
});

test('one provider request failure preserves both other results', async () => {
  const { input } = fixture();
  const original = input.queue;
  input.queue = (id, code) => id === 'META' ? Promise.reject(new Error('Matching unavailable')) : original(id, code);
  const results = await runTouchedCheckoutTests(input);
  assert.equal(results[0].error, 'Matching unavailable');
  assert.equal(results.filter(item => item.result).length, 2);
});

for (const decision of ['ORDER_TOO_OLD', 'ORDER_CANCELLED', 'CHECKOUT_EVIDENCE_UNAVAILABLE', 'EVIDENCE_LIMIT_REACHED']) test(`${decision} blocks dispatch even if sourceEligible remains true`, async () => {
  const { input, calls } = fixture();
  input.routing.channels.forEach(item => { item.decision = decision; });
  const results = await runTouchedCheckoutTests(input);
  assert.equal(calls.length, 0);
  assert.ok(results.every(item => item.message));
});

test('conflicting evidence blocks all channels even with inconsistent eligible flags', async () => {
  const { input, calls } = fixture();
  input.routing.routing.ambiguousTouches = 1;
  const results = await runTouchedCheckoutTests(input);
  assert.equal(calls.length, 0);
  assert.ok(results.every(item => /signals conflict/.test(item.message)));
});

test('a real order cannot enter the test flow', async () => {
  const { input, calls } = fixture();
  input.routing.order.isTest = false;
  await assert.rejects(runTouchedCheckoutTests(input), /test-payment order/);
  assert.equal(calls.length, 0);
});

test('a disabled launch channel cannot be queued', async () => {
  const { input, calls } = fixture();
  input.enabledProviders = ['META', 'GOOGLE_ADS'];
  const results = await runTouchedCheckoutTests(input);
  assert.deepEqual(calls.map(item => item.destinationId), ['META', 'GOOGLE_ADS']);
  assert.match(results[1].message, /not available/);
});


test('test state identity changes when a destination is disabled or replaced', () => {
  const { input } = fixture();
  const key = trackingSetupKey('store', input.destinations);
  assert.equal(trackingSetupKey('store', [...input.destinations].reverse()), key);
  assert.notEqual(trackingSetupKey('another-store', input.destinations), key);
  assert.notEqual(trackingSetupKey('store', input.destinations.map(item => item.provider === 'META' ? { ...item, status: 'DISABLED' } : item)), key);
  assert.notEqual(trackingSetupKey('store', input.destinations.map(item => item.provider === 'META' ? { ...item, id: 'replacement' } : item)), key);
  assert.notEqual(trackingSetupKey('store', input.destinations.map(item => item.provider === 'META' ? { ...item, externalId: 'another-dataset' } : item)), key);
  assert.notEqual(trackingSetupKey('store', input.destinations.map(item => item.provider === 'GOOGLE_ADS' ? { ...item, configJson: { customerId: 'new-account' } } : item)), key);
});

test('a terminal checkout receipt must belong to the same provider event attempt', () => {
  const queued = { id: 'reused-row', eventKey: 'test:first', provider: 'TIKTOK', status: 'PENDING', testOnly: true, googleValidationOnly: false };
  const item = { provider: 'TIKTOK', destinationId: 'destination', result: queued };
  const delivered = { ...queued, status: 'DELIVERED', providerRequestId: 'receipt-first' };
  assert.deepEqual(reconcileCheckoutTestResult(item, delivered), { ...item, result: delivered, pollingError: undefined });
  const replacement = reconcileCheckoutTestResult(item, { ...delivered, eventKey: 'test:second', providerRequestId: 'receipt-second' });
  assert.equal(replacement.result, undefined);
  assert.match(replacement.error, /replaced by another attempt/);
  assert.equal(replacement.pollingError, undefined);
  for (const mismatch of [{ id: 'other-row' }, { provider: 'META' }]) {
    assert.equal(reconcileCheckoutTestResult(item, { ...delivered, ...mismatch }).result, undefined);
  }
});

test('diagnostic fallback never certifies real customer matching', () => {
  assert.match(checkoutMatchingSummary({ reasonCode: 'TEST_ONLY_MATCH_IDENTIFIER', matchCoverage: { externalId: true } }), /diagnostic identifier.*Real customer matching was not checked/);
  assert.match(checkoutMatchingSummary({ reasonCode: null, matchCoverage: { email: true, phone: false, ip: true, userAgent: true } }), /hashed email, IP address, user agent/);
  assert.doesNotMatch(checkoutMatchingSummary({ reasonCode: null, matchCoverage: { email: true, phone: false } }), /hashed phone/);
  assert.match(checkoutMatchingSummary({ reasonCode: null, matchCoverage: null }), /not available/);
  assert.match(checkoutMatchingSummary({ reasonCode: null, matchCoverage: { email: false } }), /No supported matching signals/);
});

test('purchase timestamps use the supplied purchase instant and handle older response contracts', () => {
  assert.equal(purchaseEventTimeLabel(undefined), null);
  assert.equal(purchaseEventTimeLabel('not-a-date'), null);
  const instant = '2026-10-13T11:38:46.000Z';
  assert.equal(purchaseEventTimeLabel(instant), new Date(instant).toLocaleString(undefined, { timeZoneName: 'short' }));
  assert.match(purchaseEventTimeLabel(instant), /2026/);
});
