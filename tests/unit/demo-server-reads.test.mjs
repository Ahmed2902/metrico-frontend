import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const store = new Map();
globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, dispatchEvent() {}, addEventListener() {}, removeEventListener() {} };
const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/demo/demo-mode.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { requestDataMode, isAccountPath, demoScenario } = m.exports;
const S = '/v1/stores/s1';

test('while demo data is on, every read of store figures asks for the demo store, also one nobody has listed', () => {
  store.clear();
  const figures = ['/findings', '/findings/top?limit=5', '/ads/overview', '/business-performance/money?from=2026-11-01', '/customers', '/tracking/funnel', '/creatives/top', '/event-delivery?compare=true', '/business-brain/coverage', '/report-schedules/emails', '/report-schedules/emails/preview?report=weekly',
    '/integrations/bosta/status', '/integrations/payment-gateways', '/integrations/shopify/products?limit=5', '/integrations/shopify/orders', '/exports/orders', '/reports', '/data-quality', '/urgent-alerts', '/audit?limit=50', '/audit/catalogue', '/memory?limit=100', '/sync-health', '/setup', '/something-new/tomorrow'];
  for (const p of figures) assert.equal(requestDataMode(S + p), 'live', p);
  store.set('metrico:data-source:s1', 'demo');
  for (const p of figures) assert.equal(requestDataMode(S + p), 'demo', p);
  assert.equal(requestDataMode('/v1/stores/other/findings'), 'live');
  store.set('metrico:data-source:s1', 'live');
  for (const p of figures) assert.equal(requestDataMode(S + p), 'live', p);
});

test('what belongs to the account is read as it is, whichever data is on', () => {
  store.set('metrico:data-source:s1', 'demo');
  for (const p of ['', '?x=1', '/feature-flags', '/feature-flags/expenses', '/billing/status', '/members', '/team', '/ai-connections', '/saved-views', '/urgent-alerts/settings', '/integrations/shopify', '/integrations/shopify/development-store', '/integrations/shopify/status', '/integrations/bosta', '/integrations/meta/beta-access', '/integrations/tiktok/status']) {
    assert.equal(isAccountPath(S + p), true, p);
    assert.equal(requestDataMode(S + p), 'live', p);
  }
  for (const p of ['/v1/stores', '/v1/auth/context']) assert.equal(requestDataMode(p), 'live', p);
  // Reports and their schedules are part of the demo store.
  for (const p of ['/reports', '/report-links?reportId=1', '/report-schedules', '/report-schedules/templates', '/data-quality?days=7', '/exports/orders?format=csv']) assert.equal(requestDataMode(S + p), 'demo', p);
  // A name that only starts like an account one is not one.
  for (const p of ['/billing-report', '/teamwork', '/feature-flagsx', '/memberships']) assert.equal(isAccountPath(S + p), false, p);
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
