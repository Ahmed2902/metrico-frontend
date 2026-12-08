import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
const fmt = { money: (n, c) => `${c} ${n}`, count: (n) => String(n), percent: (n) => `${(n * 100).toFixed(1)}%`, ratio: (n) => `${n}x` };
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('src/modules/ads/ads-detail.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id === './ads-read.model') return fmt; throw new Error(id); }, m, m.exports);
const { changeOf, metricRows, metadataRows, dailySeries } = m.exports;

test('a change needs both figures and a previous one that is not 0; a fall in cost reads as good', () => {
  assert.equal(changeOf(null, 5), null);
  assert.equal(changeOf(5, null), null);
  assert.equal(changeOf(5, 0), null);
  assert.deepEqual(changeOf(120, 100), { text: '+20% vs previous period', direction: 'up', good: true });
  assert.deepEqual(changeOf(80, 100, true), { text: '-20% vs previous period', direction: 'down', good: true });
  assert.equal(changeOf(100.2, 100).direction, 'flat');
  assert.equal(changeOf(100.2, 100).good, null);
});

test('metric rows: every figure, Unknown when the platform sent none, never 0', () => {
  const rows = metricRows({ current: { spend: 100, impressions: 1000, clicks: 50, ctr: 0.05, cpc: 2, cpm: 100, providerConversions: null, providerConversionValue: null, providerRoas: null }, comparison: { spend: 50, clicks: 50 } }, 'EGP');
  assert.equal(rows.length, 9);
  assert.equal(rows[0].value, 'EGP 100');
  assert.equal(rows[0].change.text, '+100% vs previous period');
  assert.equal(rows.find((r) => r.key === 'providerConversions').value, 'Unknown');
  assert.equal(rows.find((r) => r.key === 'providerConversions').known, false);
  assert.equal(rows.find((r) => r.key === 'clicks').change.direction, 'flat');
});

test('platform facts: plain values only; secrets, links and nested data are left out', () => {
  const rows = metadataRows({ objective: 'OUTCOME_SALES', dailyBudget: 250, isActive: true, accessToken: 'x', previewUrl: 'https://x', nested: { a: 1 }, empty: '', note: null, startDate: '2026-12-01' }, 'EGP');
  assert.deepEqual(rows.map((r) => [r.label, r.value]), [['Objective', 'Outcome sales'], ['Daily budget', 'EGP 250'], ['Is active', 'Yes'], ['Start date', '2026-12-01']]);
  assert.deepEqual(metadataRows(null, 'EGP'), []);
});

test('daily series: the main currency only, other days counted and not converted, purchases null when never reported', () => {
  const p = (date, currency, spend, purchases = null) => ({ date, currency, spend, purchaseValue: purchases === null ? null : purchases * 10, purchases, impressions: 10, clicks: 2 });
  assert.equal(dailySeries([]), null);
  const s = dailySeries([p('2026-12-02', 'EGP', 5), p('2026-12-01', 'EGP', 4), p('2026-12-01', 'USD', 1)]);
  assert.deepEqual(s.dates, ['2026-12-01', '2026-12-02']);
  assert.equal(s.currency, 'EGP');
  assert.equal(s.otherCurrencyDays, 1);
  assert.equal(s.purchases, null);
  assert.equal(s.purchaseValue, null);
  const t = dailySeries([p('2026-12-01', 'EGP', 4, 2), p('2026-12-02', 'EGP', 5, null)]);
  assert.deepEqual(t.purchases, [2, 0]);
});
