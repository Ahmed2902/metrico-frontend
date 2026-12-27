import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = new Map();
function load(p) {
  if (cache.has(p)) return cache.get(p);
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const req = (id) => {
    const map = { './world': 'world', './aggregate': 'aggregate', './advisor': 'advisor', './client': 'client', './sources': 'sources', './products': 'products', './customers': 'customers', './money': 'money', './cost-per-order': 'cost-per-order', './money-basis': 'money-basis', './money-flow': 'money-flow', './orders': 'orders', './reports': 'reports', './tracking': 'tracking', './setup': 'setup', './mcp-sample': 'mcp-sample', './home-metrics': 'home-metrics' };
    if (map[id]) return load(`src/modules/demo-data/${map[id]}.ts`);
    if (id === './types') return { FINDING_GROUPS: ['Ads', 'Products', 'Money', 'Delivery', 'Customers', 'Data quality'] };
    if (id.startsWith('@/')) return {};
    throw new Error('unexpected import ' + id);
  };
  new Function('require', 'module', 'exports', code)(req, m, m.exports);
  cache.set(p, m.exports);
  return m.exports;
}
const st = load('src/modules/advisor/advisor-status.ts');

test('status changes: dismiss needs a reason, snooze needs a date and expires, seen never overrides a chosen status', () => {
  let m = {};
  assert.equal(st.effectiveStatus(m, 'a', '2026-12-04').state, 'new');
  m = st.markSeen(m, 'a', '2026-12-04');
  assert.equal(st.effectiveStatus(m, 'a', '2026-12-04').state, 'seen');
  assert.throws(() => st.setStatus(m, 'a', { state: 'dismissed' }), /reason/);
  assert.throws(() => st.setStatus(m, 'a', { state: 'snoozed' }), /date/);
  m = st.setStatus(m, 'a', { state: 'dismissed', reason: 'Already handled' });
  assert.equal(st.markSeen(m, 'a', '2026-12-04'), m);
  m = st.setStatus(m, 'b', { state: 'snoozed', until: '2026-12-10' });
  assert.equal(st.effectiveStatus(m, 'b', '2026-12-09').state, 'snoozed');
  assert.equal(st.effectiveStatus(m, 'b', '2026-12-10').state, 'new');
  m = st.setStatus(m, 'c', { state: 'done' });
  assert.equal(st.effectiveStatus(m, 'c', '2026-12-04').state, 'done');
});

test('the AI prompt names the finding ID and forbids changes to external platforms', () => {
  const p = st.askAiPrompt({ id: 'fatigue', title: '3 creatives look fatigued' });
  assert.match(p, /"fatigue"/);
  assert.match(p, /Do not change anything/);
});
