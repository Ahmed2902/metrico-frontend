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
const apiMod = load('src/modules/ads/ads-read.api.ts', { '@/shared/lib/api': { api: fakeApi }, '@/modules/analytics/unified-analytics.types': {} });
const model = load('src/modules/ads/ads-read.model.ts', { './ads-read.api': apiMod });

test('requests use the Ads routes, the range and the list filters', async () => {
  await apiMod.getAdsOverview('s1', { from: '2026-11-06', to: '2026-12-05' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/overview?from=2026-11-06&to=2026-12-05');
  await apiMod.getAdsOverview('s1', { days: 30 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/overview?days=30');
  await apiMod.getAdsRegions('s1', { from: '2026-11-06', to: '2026-12-05' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/regions?from=2026-11-06&to=2026-12-05');
  await apiMod.getAdsList('s1', 'campaigns', { from: '2026-11-06', to: '2026-12-05', provider: 'GOOGLE_ADS', search: ' winter ', page: 2, limit: 25 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/campaigns?from=2026-11-06&to=2026-12-05&provider=GOOGLE_ADS&page=2&limit=25&search=winter');
  await apiMod.getAdsList('s1', 'ads', { provider: 'ALL' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/ads');
});

test('spend is a number only when known; otherwise Unknown with the known part as at least', () => {
  assert.deepEqual(model.describeSpend({ amount: 1200, knownAmount: 1200, state: 'KNOWN' }, 'EGP'), { text: 'EGP 1,200', known: true, atLeast: null });
  assert.deepEqual(model.describeSpend({ amount: null, knownAmount: 300, state: 'PARTIAL' }, 'EGP'), { text: 'Unknown', known: false, atLeast: 'At least EGP 300' });
  assert.deepEqual(model.describeSpend({ amount: null, knownAmount: 0, state: 'UNKNOWN' }, 'EGP'), { text: 'Unknown', known: false, atLeast: null });
  assert.equal(model.orUnknown(null, model.count), 'Unknown');
  assert.equal(model.orUnknown(0, model.count), '0');
});

test('only channels with a known spend above zero go in the spend split', () => {
  const ch = (provider, amount, state = 'KNOWN') => ({ provider, spend: { amount, state } });
  assert.deepEqual(model.spendSegments([ch('META', 800), ch('TIKTOK', null, 'UNKNOWN'), ch('GOOGLE_ADS', 0)]).map((c) => c.provider), ['META']);
});

test('region delivery: needs a courier, counts only for a low sample, rates only with enough finished shipments', () => {
  const needs = { delivery: { state: 'NEEDS_COURIER', message: 'Connect a courier to see this.' } };
  assert.deepEqual(model.describeDelivery(needs), { kind: 'needs-courier', text: 'Connect a courier to see this.' });
  const low = { delivery: { state: 'COURIER', shipments: 8, finished: 6, delivered: 4, returned: 1, failed: 1, deliveryRate: null, returnRate: null, failedRate: null, lowSample: true } };
  const l = model.describeDelivery(low);
  assert.equal(l.kind, 'counts');
  assert.match(l.text, /4 delivered · 1 returned · 1 failed \(6 finished of 8 shipments\)\. Too few finished shipments for a rate\./);
  const enough = { delivery: { state: 'COURIER', shipments: 30, finished: 20, delivered: 15, returned: 3, failed: 2, deliveryRate: 0.75, returnRate: 0.15, failedRate: 0.1, lowSample: false } };
  const e = model.describeDelivery(enough);
  assert.equal(e.kind, 'rates');
  assert.match(e.text, /75% delivered · 15% returned · 10% failed \(20 finished\)/);
});

test('data quality words say what is wrong in plain language', () => {
  assert.equal(model.FRESHNESS_LABEL.STALE, 'Stale: no sync for 48 hours');
  assert.match(model.FX_LABEL.CONVERTED, /converted at each day's rate/);
  assert.match(model.FX_LABEL.NOT_CONVERTED, /no exchange rate: left out of spend/);
});

test('trend request, group kinds and a day without data', async () => {
  await apiMod.getAdsTrend('s1', { days: 30, provider: 'GOOGLE_ADS' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/trend?days=30&provider=GOOGLE_ADS');
  await apiMod.getAdsTrend('s1', { from: '2026-12-01', to: '2026-12-04', provider: 'ALL' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/trend?from=2026-12-01&to=2026-12-04');
  await apiMod.getAdsList('s1', 'groups', { days: 7 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/ads/groups?days=7');
  assert.equal(model.groupKindOf({ groupKind: 'ASSET_GROUP' }).perAd, false);
  assert.equal(model.groupKindOf({ groupKind: 'AD_SET' }).label, 'Ad set');
  assert.equal(model.groupKindOf({}), null);
  assert.equal(model.campaignTypeLabel('PERFORMANCE_MAX'), 'Performance Max');
  assert.equal(model.dayValue({ hasData: false }, 'spend'), null);
  assert.equal(model.dayValue({ hasData: true, spend: 0 }, 'spend'), 0);
  assert.equal(model.dayValue({ hasData: true, conversions: null }, 'conversions'), null);
});
