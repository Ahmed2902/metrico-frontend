import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path, init) => { calls.push({ path, init }); return {}; };
let moneyAccessModule;
function moneyAccess() {
  if (!moneyAccessModule) {
    const mm = { exports: {} };
    new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/lib/money-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
    moneyAccessModule = mm.exports;
  }
  return moneyAccessModule;
}
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const apiMod = load('src/modules/tracking/delivery-health.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/tracking/delivery-health.model.ts', { './delivery-health.api': apiMod });
const cell = (over = {}) => ({ accepted: 0, failed: 0, failedByReason: {}, inFlight: 0, skipped: 0, skippedByReason: {}, late: 0, overdue: 0, finished: 0, acceptanceRate: null, failureRate: null, deduplicated: { state: 'UNKNOWN', count: null, reason: 'x' }, ...over });

test('the request uses the event-delivery route with range, provider and compare', async () => {
  await apiMod.getDeliveryHealth('s1', { from: '2026-11-29', to: '2026-12-05', provider: 'ALL', compare: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/event-delivery?from=2026-11-29&to=2026-12-05&compare=true');
  await apiMod.getDeliveryHealth('s1', { days: 7, provider: 'GOOGLE_ADS', compare: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/event-delivery?days=7&provider=GOOGLE_ADS&compare=false');
  await apiMod.getDeliveryHealth('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/event-delivery');
});

test('rates that are null read Unknown, never 0', () => {
  assert.equal(model.rateText(null), 'Unknown');
  assert.equal(model.rateText(0), '0%');
  assert.equal(model.rateText(0.9567), '95.7%');
});

test('shadow, paused and not-set-up are not live and never an alarm', () => {
  for (const s of ['SHADOW', 'PAUSED', 'NO_DESTINATION']) { assert.equal(model.isLive(s), false); assert.equal(model.STATE_LABEL[s].alarm, false); }
  assert.equal(model.isLive('LIVE'), true);
  assert.equal(model.STATE_LABEL.SHADOW.text, 'Testing: recorded, not sent');
});

test('gap buckets add up to the orders and the part to investigate is failed plus never queued', () => {
  const g = { state: 'KNOWN', shopifyOrders: 100, accepted: 70, waiting: 5, failed: 8, excluded: 12, notQueued: 5, gapRate: 0.3, unexplainedGapRate: 0.13, basis: '' };
  assert.equal(model.gapSegments(g).reduce((a, s) => a + s.value, 0), 100);
  assert.equal(model.toInvestigate(g), 13);
});

test('reasons read as a list, biggest first, with plain words', () => {
  assert.equal(model.reasonList({ CONSENT_DENIED: 12, CONNECTION_REAUTH_REQUIRED: 2, UNSPECIFIED: 12 }), 'Consent denied: 12 · Unspecified: 12 · Connection reauth required: 2');
  assert.equal(model.reasonList({}), '');
});

test('accepted purchases compare with the previous period only when there is something to compare', () => {
  assert.equal(model.acceptedChange(cell({ accepted: 5 }), undefined), null);
  assert.equal(model.acceptedChange(cell({ accepted: 5 }), cell({ accepted: 0 })), null);
  assert.deepEqual(model.acceptedChange(cell({ accepted: 60 }), cell({ accepted: 100 })), { text: '40% vs previous period (100)', direction: 'down' });
  assert.equal(model.acceptedChange(cell({ accepted: 100 }), cell({ accepted: 100 })).direction, 'flat');
});

test('event names have plain labels and the alerts say what to do', () => {
  assert.equal(model.eventLabel('ADD_TO_CART'), 'Added to cart');
  assert.equal(model.eventLabel('SOMETHING_NEW'), 'Something new');
  assert.match(model.ALERT_TEXT.CREDENTIAL_RECONNECT_REQUIRED.title, /Reconnect/);
});
