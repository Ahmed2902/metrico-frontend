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
const apiMod = load('src/modules/orders/order-attribution.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/orders/order-attribution.model.ts', { './order-attribution.api': apiMod });
const touch = (over = {}) => ({ sessionId: 's1', ordinal: 1, eventAt: '2026-12-01T10:00:00Z', source: 'PIXEL', channel: 'PAID_SOCIAL', provider: 'META', paid: true, basis: null, utmSource: 'facebook', utmMedium: 'cpc', utmCampaign: 'winter', clickIdKinds: ['META'], campaignExternalId: null, adGroupExternalId: null, adExternalId: null, ...over });

test('the request uses the pixel order attribution path', async () => {
  await apiMod.getOrderAttribution('s1', 'abc-123');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/pixel/orders/abc-123/attribution');
});

test('errors are told apart: plan, missing', () => {
  assert.equal(apiMod.isPlanBlocked({ status: 403 }), true);
  assert.equal(apiMod.isOrderNotFound({ status: 404 }), true);
  assert.equal(apiMod.isOrderNotFound(new Error('x')), false);
});

test('what the order was credited to reads in one line, and non-attributed states do not pretend', () => {
  assert.equal(model.creditLine({ state: 'ATTRIBUTED', channel: 'PAID_SEARCH', provider: 'GOOGLE', paid: true }), 'Paid search · Google · paid');
  assert.equal(model.creditLine({ state: 'ATTRIBUTED', channel: 'EMAIL', provider: null, paid: false }), 'Email · not paid');
  assert.equal(model.creditLine({ state: 'ATTRIBUTED', channel: 'WEIRD_THING', provider: null, paid: null }), 'Weird thing');
  assert.equal(model.creditLine({ state: 'DIRECT_ONLY', channel: null, provider: null, paid: null }), 'Direct only');
  assert.equal(model.creditLine({ state: 'NO_TOUCHES', channel: null, provider: null, paid: null }), 'No visits seen by the Metrico Pixel');
  assert.match(model.STATE_EXPLAIN.NO_TOUCHES, /not a guess that the order was direct/);
});

test('a touch line names channel, source, campaign and which click-id kinds were present, never ids', () => {
  assert.equal(model.touchLine(touch()), 'Paid social · facebook · campaign “winter” · Meta click id present');
  assert.equal(model.touchLine(touch({ utmSource: null, utmCampaign: null, clickIdKinds: ['GOOGLE', 'TIKTOK'], channel: 'DIRECT' })), 'Direct · Google and TikTok click id present');
  assert.equal(model.touchLine(touch({ channel: null, utmSource: null, utmCampaign: null, clickIdKinds: [] })), 'Unknown');
});

test('version reasons say why an update happened', () => {
  assert.equal(model.REASON_LABEL.LATE_TOUCH, 'Updated because a later touch arrived');
  assert.equal(model.isSuperseded({ supersededAt: '2026-12-02T00:00:00Z' }), true);
  assert.equal(model.isSuperseded({ supersededAt: null }), false);
  assert.equal(model.isWinner({ winningIndex: 1 }, 1), true);
  assert.equal(model.isWinner({ winningIndex: null }, 0), false);
});
