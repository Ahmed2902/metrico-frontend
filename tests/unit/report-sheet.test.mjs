import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => ({}), m, m.exports); return m.exports; };
const x = load('src/modules/reports/sheet.model.ts');
const day = (d) => `day ${d}`;

test('a value is written by its unit; null is not known and never 0, and words are left as they are', () => {
  const t = (v, unit) => x.cellText(v, unit, 'EGP', day);
  assert.deepEqual([t(1234.56, 'MONEY'), t(12.345, 'MONEY'), t(-1500, 'MONEY'), t(0, 'MONEY')], ['EGP 1,235', 'EGP 12.35', 'EGP -1,500', 'EGP 0']);
  assert.equal(t(679.9, 'MONEY'), 'EGP 679.90');
  assert.equal(x.withDates('Entered on 2026-12-29, for 12 months.', day), 'Entered on day 2026-12-29, for 12 months.');
  assert.deepEqual([t(12.34, 'PERCENT'), t(1.7, 'RATIO'), t(1200, 'COUNT'), t('2026-12-01', 'DATE'), t('-', 'MONEY'), t('Order now', 'TEXT')], ['12.3%', '1.70x', '1,200', 'day 2026-12-01', '-', 'Order now']);
  for (const v of [null, undefined, NaN]) assert.equal(t(v, 'MONEY'), null);
});

test('a change is said only against a whole period, and is good or bad by the way the figure should move', () => {
  const f = (changePct, goodWhen = 'UP') => ({ changePct, goodWhen }), whole = { complete: true };
  assert.deepEqual(x.figureChange(f(5), whole), { text: '+5%', tone: 'good' });
  assert.deepEqual(x.figureChange(f(5, 'DOWN'), whole), { text: '+5%', tone: 'bad' });
  assert.deepEqual(x.figureChange(f(-5, 'NONE'), whole), { text: '-5%', tone: 'flat' });
  assert.deepEqual(x.figureChange(f(null), whole), { text: 'No comparison', tone: 'flat' });
  assert.equal(x.figureChange(f(5), { complete: false }), null);
  assert.equal(x.figureChange(f(5), null), null);
  // A share is shown alone, not with "No comparison".
  assert.equal(x.figureChange({ ...f(null), unit: 'PERCENT' }, whole), null);
});

test('only an object that says it is a sheet is one', () => {
  assert.equal(x.isSheet({ sheet: 1, figures: [], tables: [] }), true);
  for (const v of [null, 1, {}, { sheet: 2, figures: [], tables: [] }, { sheet: 1 }]) assert.equal(x.isSheet(v), false);
});
