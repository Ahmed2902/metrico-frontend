import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (file, req = () => ({})) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(req, m, m.exports);
  return m.exports;
};
const { liveBoardOf } = load('src/modules/ads/ads-board.api.ts');
const { adsTotals } = load('src/modules/ads/ads-totals.ts');

const ch = (amount, purchases, purchaseValue, connected = true) => ({ connected, spend: { state: amount === null ? 'UNKNOWN' : 'KNOWN', amount }, providerReported: { purchases, purchaseValue } });

test('totals: a platform that ran without reporting makes them Unknown; an idle one does not', () => {
  assert.deepEqual(adsTotals([ch(100, 4, 300)], 100), { value: 300, roas: 3, purchases: 4, costPerPurchase: 25 });
  assert.equal(adsTotals([ch(100, 4, 300), ch(50, 2, null)], 150).roas, null);
  assert.equal(adsTotals([ch(100, 4, 300), ch(0, null, null)], 100).roas, 3);
  assert.deepEqual(adsTotals([ch(0, null, null)], 0), { value: null, roas: null, purchases: null, costPerPurchase: null });
  assert.equal(adsTotals([], null).roas, null);
});

test('board: nothing to draw is null, and days without data are left out of the spend line, not drawn as 0', () => {
  for (const res of [null, undefined, {}, { state: 'NO_AD_ACCOUNT', views: null }, { state: 'BLOCKED', views: null }, { state: 'OK', views: {} }]) assert.equal(liveBoardOf(res), null);
  const view = { spend: { series: { current: [{ date: 'a', value: 1 }, { date: 'b', value: null }, { date: 'c', value: 3 }] } }, roas: 'r', drill: { fatiguedAds: 'f', frequency: 'q' } };
  const board = liveBoardOf({ state: 'OK', platforms: ['meta'], views: { all: view, meta: view } });
  assert.deepEqual(board.spendByDay.meta, [1, 3]);
  assert.deepEqual(board.views.all.drill, { frequency: 'q', adsAboveFatigue: 'f' });
  assert.equal(board.views.all.drivers, null);
});
