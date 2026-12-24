import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const store = new Map();
globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/demo/demo-mode.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { requestDataMode, supportsDemoRead, demoScenario, isServerDemoRoute } = m.exports;

test('findings and ads are demo reads the server can answer; writes and other areas are unchanged', () => {
  for (const p of ['/v1/stores/s1/findings', '/v1/stores/s1/findings?status=OPEN', '/v1/stores/s1/findings/top?limit=5', '/v1/stores/s1/findings/fnd_1', '/v1/stores/s1/ads/overview', '/v1/stores/s1/ads/campaigns?x=1', '/v1/stores/s1/ads']) {
    assert.equal(supportsDemoRead(p), true, p);
    assert.equal(isServerDemoRoute(p), true, p);
  }
  assert.equal(supportsDemoRead('/v1/stores/s1/analytics/products'), true);
  assert.equal(supportsDemoRead('/v1/stores/s1/inventory/forecast?limit=100'), true);
  assert.equal(supportsDemoRead('/v1/stores/s1/inventory'), true);
  assert.equal(supportsDemoRead('/v1/stores/s1/inventoryx'), false);
  for (const p of ['/v1/stores/s1/advisor/actions?limit=5', '/v1/stores/s1/advisor/verdicts?scope=campaigns', '/v1/stores/s1/customers', '/v1/stores/s1/customers?from=2026-11-01']) assert.equal(supportsDemoRead(p), true, p);
  assert.equal(supportsDemoRead('/v1/stores/s1/customersx'), false);
  assert.equal(isServerDemoRoute('/v1/stores/s1/analytics/products'), false);
  assert.equal(supportsDemoRead('/v1/stores/s1/adsense'), false);
  assert.equal(supportsDemoRead('/v1/stores/s1/findings-export'), false);
  for (const p of ['/v1/stores/s1/business-performance/month-pace', '/v1/stores/s1/business-performance/price-changes', '/v1/stores/s1/business-performance/price-changes?days=90&page=1&limit=5']) assert.equal(supportsDemoRead(p), true, p);
  assert.equal(supportsDemoRead('/v1/stores/s1/business-performance/price-changesx'), false);
  assert.equal(supportsDemoRead('/v1/stores/s1/business-performance/money'), false);
  for (const p of ['cash-forecast?weeks=13&includeSuggested=false&adSpendChangePercent=0', 'cash-settings', 'cash-balances']) assert.equal(supportsDemoRead(`/v1/stores/s1/business-performance/${p}`), true, p);
  assert.equal(supportsDemoRead('/v1/stores/s1/business-performance/cash-other'), false);
});

test('findings and ads follow the demo data source; nothing else does', () => {
  store.clear();
  assert.equal(requestDataMode('/v1/stores/s1/findings'), 'live');
  store.set('metrico:data-source:s1', 'demo');
  assert.equal(requestDataMode('/v1/stores/s1/findings/top'), 'demo');
  assert.equal(requestDataMode('/v1/stores/s1/ads/overview'), 'demo');
  assert.equal(requestDataMode('/v1/stores/s1/business-performance/money'), 'live');
  assert.equal(requestDataMode('/v1/stores/other/findings'), 'live');
  store.set('metrico:data-source:s1', 'live');
  assert.equal(requestDataMode('/v1/stores/s1/findings'), 'live');
});

test('the courier switch picks the demo scenario the server builds; no choice is no courier', () => {
  store.clear();
  assert.equal(demoScenario('s1'), 'no-courier');
  store.set('metrico:demo-scenario:s1', 'bosta');
  assert.equal(demoScenario('s1'), 'courier');
  store.set('metrico:demo-scenario:s1', 'no-courier');
  assert.equal(demoScenario('s1'), 'no-courier');
  assert.equal(demoScenario(null), 'no-courier');
});
