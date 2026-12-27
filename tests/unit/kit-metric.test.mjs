import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/* The metric shape the kit renders (backend AHM-315). The kit only reads it: these tests pin the rules for colouring a change by goodWhen, the words for a change,
   and that nothing turns an unknown or missing number into 0. */
const load = (path) => {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(() => ({}), m, m.exports);
  return m.exports;
};
const { changeTone, changeText, changeLabel, isUnknown, knownPoints, sourceName } = load('src/shared/design-system/kit/metric.ts');
const { groupSlices } = load('src/shared/design-system/kit/slices.ts');
const money = (n) => `EGP ${Math.round(n).toLocaleString('en-US')}`;
const metric = (absolute, percent, goodWhen) => ({ change: absolute === null ? null : { absolute, percent }, goodWhen });

test('a revenue metric (up is good): up is green, down is red', () => {
  assert.equal(changeTone(metric(22_230, 13.9, 'up')), 'good');
  assert.equal(changeTone(metric(-5_000, -3.1, 'up')), 'bad');
});

test('a cost metric (down is good): up is red, down is green', () => {
  assert.equal(changeTone(metric(5_280, 14.7, 'down')), 'bad');
  assert.equal(changeTone(metric(-1_450, -8.5, 'down')), 'good');
});

test('flat, unknown or no previous period is neutral, never green or red', () => {
  assert.equal(changeTone(metric(0, 0, 'up')), 'flat');
  assert.equal(changeTone(metric(0, 0, 'down')), 'flat');
  assert.equal(changeTone(metric(null, null, 'up')), 'flat', 'no change object: no previous period');
  assert.equal(changeTone(metric(null, null, 'down')), 'flat');
});

test('the change is rendered as the API sent it: the percent, or the absolute change when there is no percent, never 0%', () => {
  assert.equal(changeText({ absolute: 22_230, percent: 13.9 }, money), '+13.9%');
  assert.equal(changeText({ absolute: -5_000, percent: -3.14 }, money), '−3.1%');
  // Previous was 0: the API sends no percent, so the chip falls back to the absolute change instead of inventing one.
  assert.equal(changeText({ absolute: 900, percent: null }, money), '+EGP 900');
});

test('the spoken change says the direction, the amount and whether it is better or worse, and says so when there is no previous period', () => {
  assert.equal(changeLabel(metric(5_280, 14.7, 'down'), money), 'Up 14.7% compared with the previous period, worse');
  assert.equal(changeLabel(metric(-1_450, -8.5, 'down'), money), 'Down 8.5% compared with the previous period, better');
  assert.equal(changeLabel(metric(0, 0, 'up'), money), 'No change compared with the previous period');
  assert.equal(changeLabel(metric(-1_450, -8.5, 'down'), money, 'the same dates last year'), 'Down 8.5% compared with the same dates last year, better');
  assert.equal(changeLabel(metric(null, null, 'up'), money), 'No previous period to compare with');
});

test('a null value or an UNKNOWN state is unknown, and 0 is a real value', () => {
  assert.equal(isUnknown({ value: null, state: 'UNKNOWN' }), true);
  assert.equal(isUnknown({ value: null, state: 'MEASURED' }), true);
  assert.equal(isUnknown({ value: 5, state: 'UNKNOWN' }), true);
  assert.equal(isUnknown({ value: 0, state: 'MEASURED' }), false, 'a measured zero is not unknown');
});

test('a sparkline skips days with no value instead of drawing them as 0', () => {
  assert.deepEqual(knownPoints([{ date: 'a', value: 3 }, { date: 'b', value: null }, { date: 'c', value: 0 }, { date: 'd', value: 7 }]), [3, 0, 7]);
});

test('source names are the connection names the merchant knows', () => {
  assert.equal(sourceName('GOOGLE_ADS'), 'Google Ads');
  assert.equal(sourceName('BOSTA'), 'Bosta');
  assert.equal(sourceName('MANUAL'), 'Manual');
});

test('a donut has at most six slices: the biggest five, the rest grouped as Other with their summed value and share', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((key, i) => ({ key, label: key, value: 100 - i * 10, share: 10 - i, display: String(100 - i * 10) }));
  const slices = groupSlices(items);
  assert.equal(slices.length, 6);
  assert.deepEqual(slices.slice(0, 5).map((s) => s.key), ['a', 'b', 'c', 'd', 'e']);
  const other = slices[5];
  assert.equal(other.key, 'other');
  assert.equal(other.value, 50 + 40);
  assert.equal(other.share, 5 + 4);
  assert.equal(groupSlices(items.slice(0, 6)).length, 6, 'six slices stay six');
  assert.equal(groupSlices(items.slice(0, 3)).length, 3);
  // A share the API did not send is not invented for Other.
  const noShare = groupSlices(items.map((i) => ({ ...i, share: null })));
  assert.equal(noShare[5].share, null);
});
