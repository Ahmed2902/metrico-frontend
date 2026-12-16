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
    const map = { './world': 'demo-data/world', './aggregate': 'demo-data/aggregate', './advisor': 'demo-data/advisor', './client': 'demo-data/client', './sources': 'demo-data/sources', './products': 'demo-data/products', './customers': 'demo-data/customers', './money': 'demo-data/money', './cost-per-order': 'demo-data/cost-per-order', './money-basis': 'demo-data/money-basis', './money-flow': 'demo-data/money-flow', './orders': 'demo-data/orders', './reports': 'demo-data/reports', './tracking': 'demo-data/tracking', './setup': 'demo-data/setup', './mcp-sample': 'demo-data/mcp-sample', './home-metrics': 'demo-data/home-metrics' };
    if (map[id]) return load(`src/modules/${map[id]}.ts`);
    if (id === './types') return { FINDING_GROUPS: [] };
    if (id.startsWith('@/')) return {};
    throw new Error('unexpected import ' + id);
  };
  new Function('require', 'module', 'exports', code)(req, m, m.exports);
  cache.set(p, m.exports);
  return m.exports;
}
const reports = load('src/modules/demo-data/reports.ts');
const tools = load('src/modules/reports/report-tools.ts');
const { createDemoClient } = load('src/modules/demo-data/client.ts');

test('next send follows the frequency and never lands in the past', () => {
  // 2026-12-04 is a Friday.
  assert.deepEqual(reports.nextSend('daily', 0, 9, '2026-12-04', 8), { date: '2026-12-04', hour: 9 });
  assert.deepEqual(reports.nextSend('daily', 0, 9, '2026-12-04', 9), { date: '2026-12-05', hour: 9 });
  assert.equal(reports.nextSend('weekly', 1, 9, '2026-12-04').date, '2026-12-07');
  assert.equal(reports.nextSend('weekly', 5, 9, '2026-12-04', 8).date, '2026-12-04');
  assert.equal(reports.nextSend('weekly', 5, 9, '2026-12-04', 10).date, '2026-12-11');
  assert.equal(reports.nextSend('monthly', 1, 8, '2026-12-04').date, '2027-01-01');
  assert.equal(reports.nextSend('monthly', 31, 8, '2026-02-01').date, '2026-02-28');
});

test('schedule validation catches empty names, bad recipients and out-of-range days', () => {
  const ok = { name: 'Weekly', recipients: 'a@example.test, b@example.test', frequency: 'weekly', day: 1, hour: 9 };
  assert.deepEqual(tools.validateSchedule(ok), []);
  assert.ok(tools.validateSchedule({ ...ok, name: ' ' }).some((e) => /name/.test(e)));
  assert.ok(tools.validateSchedule({ ...ok, recipients: '' }).some((e) => /recipient/.test(e)));
  assert.ok(tools.validateSchedule({ ...ok, recipients: 'a@example.test, nope' }).some((e) => /nope/.test(e)));
  assert.ok(tools.validateSchedule({ ...ok, hour: 24 }).length);
  assert.ok(tools.validateSchedule({ ...ok, frequency: 'monthly', day: 31 }).length);
  assert.deepEqual(tools.parseRecipients('a@x.co; b@y.co\nbad').emails, ['a@x.co', 'b@y.co']);
});

test('CSV exports are aggregate-only, escape cells and neutralise formulas', async () => {
  for (const scenario of ['no-courier', 'bosta']) {
    const lib = (await createDemoClient(scenario, '2026-12-04').reportLibrary()).data;
    for (const r of lib) {
      const csv = tools.reportCsv(r);
      assert.match(csv, /Revenue \(EGP\)/);
      assert.ok(!/@|C-\d{5}/.test(csv), 'no customer data');
      assert.match(csv, scenario === 'bosta' ? /Courier-confirmed/ : /Assumed/);
    }
  }
  const tricky = tools.reportCsv({ name: '=HYPERLINK("x"),y', period: { from: 'a', to: 'b' }, completeness: 'complete', versions: [{ version: 2 }], revenue: { kind: 'unknown' }, orders: 1, adSpend: 2 });
  assert.ok(tricky.includes('"\'=HYPERLINK(""x""),y"'));
  assert.match(tricky, /Revenue \(EGP\),Unknown/);
});

test('public links are stable per report, aggregate-only URLs', () => {
  assert.equal(tools.shareToken('rep-weekly', 7), tools.shareToken('rep-weekly', 7));
  assert.notEqual(tools.shareToken('rep-weekly', 7), tools.shareToken('rep-ads', 7));
  assert.match(tools.shareUrl(tools.shareToken('rep-weekly', 7)), /^https:\/\/app\.metrico\.live\/r\/[a-z0-9]{9}$/);
});

test('Reports demo data: library versions and completeness, schedules, data gaps by scenario', async () => {
  const a = createDemoClient('no-courier', '2026-12-04');
  const b = createDemoClient('bosta', '2026-12-04');
  const libA = (await a.reportLibrary()).data;
  assert.ok(libA.some((r) => r.versions.length > 1), 'a correction adds a version');
  assert.ok(['complete', 'partial', 'estimated'].every((c) => libA.some((r) => r.completeness === c)));
  assert.ok(libA.every((r) => r.period.from <= r.period.to));
  const ids = (await a.schedules()).data.map((s) => s.reportId);
  assert.ok(ids.every((id) => libA.some((r) => r.id === id)));
  assert.ok((await a.schedules()).data.every((s) => s.recipients.every((e) => e.endsWith('@example.test'))));
  const gapsA = (await a.dataQuality()).data;
  const gapsB = (await b.dataQuality()).data;
  for (const kind of ['Missing cost', 'Unknown values', 'FX unavailable']) assert.ok(gapsA.some((g) => g.kind === kind) && gapsB.some((g) => g.kind === kind));
  assert.ok(gapsA.some((g) => g.kind === 'Missing source') && !gapsA.some((g) => g.kind === 'Unmatched shipments'));
  assert.ok(gapsB.some((g) => g.kind === 'Unmatched shipments') && gapsB.some((g) => g.kind === 'Stale sync'));
  assert.ok([...gapsA, ...gapsB].every((g) => g.fixHref.startsWith('/app/') && g.fixLabel));
  assert.equal((await a.savedViews()).data.filter((v) => v.scope === 'team').length >= 1, true);
});
