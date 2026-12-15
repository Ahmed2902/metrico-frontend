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
const { createDemoClient } = load('src/modules/demo-data/client.ts');
const st = load('src/modules/advisor/advisor-status.ts');
const range = { from: '2026-11-05', to: '2026-12-04' };
const GROUPS = ['Ads', 'Products', 'Money', 'Delivery', 'Customers', 'Data quality'];

test('every finding carries the fields the Advisor shows, with sourced evidence and a valid group', async () => {
  for (const scenario of ['no-courier', 'bosta']) {
    const { data } = await createDemoClient(scenario, '2026-12-04').advisor(range);
    assert.ok(data.findings.length >= 6);
    const ids = new Set();
    for (const f of data.findings) {
      assert.ok(!ids.has(f.id)); ids.add(f.id);
      assert.ok(GROUPS.includes(f.group), f.id);
      assert.ok(f.title && f.why && f.nextCheck && f.suggestion, f.id);
      assert.ok(['high', 'medium', 'low'].includes(f.confidence));
      assert.ok(!Number.isNaN(Date.parse(f.freshness)));
      assert.ok(f.evidenceRows.length > 0 && f.href.startsWith('/app/'));
      assert.ok(['estimated', 'unknown'].includes(f.impact.kind), 'impact is an estimate or Unknown, never actual data');
      for (const r of f.evidenceRows) assert.ok(r.source || r.sourceLabel || r.value.kind !== 'number', `${f.id}/${r.label} has no source`);
    }
  }
});

test('courier-only findings appear only with Bosta; Store A has one finding about connecting a courier', async () => {
  const a = (await createDemoClient('no-courier', '2026-12-04').advisor(range)).data.findings;
  const b = (await createDemoClient('bosta', '2026-12-04').advisor(range)).data.findings;
  assert.equal(a.filter((f) => f.id === 'connect-courier').length, 1);
  assert.ok(!a.some((f) => f.id === 'refusals' || f.group === 'Delivery' && f.id !== 'connect-courier'));
  assert.ok(b.some((f) => f.id === 'refusals' && f.group === 'Delivery'));
  assert.ok(!b.some((f) => f.id === 'connect-courier'));
  assert.ok(b.find((f) => f.id === 'refusals').evidenceRows.every((r) => r.value.kind === 'courier-confirmed'));
});

test('no finding promises to change ads, orders or shipments', async () => {
  for (const scenario of ['no-courier', 'bosta']) {
    const text = JSON.stringify((await createDemoClient(scenario, '2026-12-04').advisor(range)).data.findings);
    assert.ok(!/\b(pause|apply|auto-?|we will (change|move|pause))\b/i.test(text));
  }
});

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
