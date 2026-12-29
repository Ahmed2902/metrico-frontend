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
  const rows = metadataRows({ objective: 'OUTCOME_SALES', dailyBudget: 250, isActive: true, accessToken: 'x', previewUrl: 'https://x', nested: { a: 1 }, empty: '', note: null, startDate: '2026-12-01', createdAtProvider: '2026-10-30T00:00:00.000Z' }, 'EGP');
  assert.deepEqual(rows.map((r) => [r.label, r.value]), [['Objective', 'Outcome sales'], ['Daily budget', 'EGP 250'], ['Is active', 'Yes'], ['Start date', 'Dec 1, 2026'], ['Created', 'Oct 30, 2026']]);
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

const { breakEvenView } = m.exports;
const be = (over = {}, attributed = {}) => ({
  breakEven: { roas: 1.8, cpa: 22, marginRatio: 0.55, state: 'KNOWN', coveredSpendShare: 1, neverBreaksEven: false, missing: [], basis: null, ...over },
  attributed: { state: 'KNOWN', orders: 14, roas: 1.1, orderValueRoas: 1.2, providerRoas: 2.6, roasGap: 0.58, note: null, ...attributed },
  roasVsBreakEven: 0.6,
});

test('break-even: nothing from the server is nothing shown; Metrico ROAS is the headline and the verdict compares it with break-even', () => {
  assert.equal(breakEvenView(null), null);
  assert.equal(breakEvenView(undefined), null);
  const below = breakEvenView(be());
  assert.equal(below.verdict, 'below');
  assert.equal(below.metrico.text, '1.1x');
  assert.equal(below.platform.text, '2.6x');
  assert.equal(below.breakEvenRoas.text, '1.8x');
  assert.match(below.verdictText, /Below break-even: 1.1x against 1.8x needed/);
  assert.equal(breakEvenView(be({}, { roas: 2.4 })).verdict, 'above');
  assert.equal(breakEvenView(be({}, { roas: 1.8 })).verdict, 'above');
});

test('break-even: an unknown side is Unknown, never 0, and gives no verdict; never-breaks-even says so', () => {
  const noMine = breakEvenView(be({}, { roas: null }));
  assert.equal(noMine.verdict, 'unknown');
  assert.deepEqual(noMine.metrico, { text: 'Unknown', known: false, orders: 14 });
  const noBe = breakEvenView(be({ roas: null, state: 'UNKNOWN', missing: [{ code: 'NO_COST', message: 'Add product costs.' }] }));
  assert.equal(noBe.verdict, 'unknown');
  assert.equal(noBe.breakEvenRoas.known, false);
  assert.deepEqual(noBe.missing, ['Add product costs.']);
  assert.equal(breakEvenView(be({ neverBreaksEven: true, roas: null })).verdict, 'never');
});

test('break-even: a gap above 30% lowers confidence and says so; a smaller gap does not; partial coverage is stated', () => {
  assert.match(breakEvenView(be({}, { roasGap: 0.58 })).gapWarning, /differ by 58%/);
  assert.equal(breakEvenView(be({}, { roasGap: 0.3 })).gapWarning, null);
  assert.equal(breakEvenView(be({}, { roasGap: -0.4 })).gapWarning !== null, true);
  assert.equal(breakEvenView(be({}, { roasGap: null })).gapWarning, null);
  assert.match(breakEvenView(be({ state: 'PARTIAL', coveredSpendShare: 0.6 })).coverageText, /60% of the spend/);
  assert.equal(breakEvenView(be()).coverageText, null);
});

test('break-even: returned orders and orders still with the courier are said plainly, and only when there are some', () => {
  assert.equal(breakEvenView(be()).returnedText, null);
  assert.equal(breakEvenView(be({}, { returnedOrders: 0, stillMovingShare: null })).returnedText, null);
  assert.equal(breakEvenView(be({}, { returnedOrders: 0, stillMovingShare: 0 })).movingText, null);
  assert.match(breakEvenView(be({}, { returnedOrders: 3 })).returnedText, /^3 orders came back and are left out/);
  assert.match(breakEvenView(be({}, { returnedOrders: 1 })).returnedText, /^1 order came back and is left out/);
  assert.match(breakEvenView(be({}, { stillMovingShare: 0.25 })).movingText, /^25% of the counted orders are still with the courier/);
});

test('a channel is drawn in the store currency when the server converted it, one campaign in its own', () => {
  const day = (date, currency, spend) => ({ date, currency, spend, clicks: 1, impressions: 1, purchases: null, purchaseValue: null });
  const points = [day('2026-12-01', 'EGP', 100), day('2026-12-02', 'EGP', 100), day('2026-12-01', 'EUR', 1)];
  const converted = { currency: 'EGP', points: [day('2026-12-01', 'EGP', 155), day('2026-12-02', 'EGP', 100)], leftOut: [] };
  const channel = m.exports.chartDays({ points, converted }, false);
  assert.deepEqual([channel.series.currency, channel.series.spend, channel.note], ['EGP', [155, 100], null]);
  assert.match(m.exports.chartDays({ points, converted: { ...converted, leftOut: ['EUR', 'UNKNOWN'] } }, false).note, /^Some spend in EUR has no exchange rate.*Some spend has no known currency/);
  const one = m.exports.chartDays({ points: [day('2026-12-01', 'EUR', 1), day('2026-12-02', 'EUR', 2)], converted }, true);
  assert.deepEqual([one.series.currency, one.series.spend, one.note], ['EUR', [1, 2], null]);
  // An older server, or nothing to convert.
  for (const c of [undefined, null]) assert.equal(m.exports.chartDays({ points, converted: c }, false).note, 'This chart is in EGP only. Spend in another currency, on 1 day, is not in it.');
});
