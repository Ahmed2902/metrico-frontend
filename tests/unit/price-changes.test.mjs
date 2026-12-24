import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const access = load('src/shared/lib/money-access.ts');
const { VERDICT, amount, compareRows, pageBack, profitBars, profitChip, signedAmount, signedPercent, totalLabel } = load('src/modules/products/price-changes.model.ts', { '@/shared/lib/money-access': access });
const side = (over) => ({ from: '2026-11-01', to: '2026-11-14', units: 70, inStockDays: 14, unitsPerDay: 5, netRevenue: 35000, profitPerUnit: 120.5, profitPerDay: 602.5, ...over });
const change = (over) => ({ id: 'c', windowDays: 14, before: side({}), after: side({ inStockDays: 12, profitPerDay: 700 }), change: { unitsPerDayPercent: 8, profitPerDay: 97.5, profitTotal: 1365 }, verdict: 'BETTER', alsoChanged: [], message: 'm', ...over });

test('only better and worse have a colour', () => {
  assert.deepEqual(Object.entries(VERDICT).filter(([, v]) => v.tone !== 'neutral').map(([k, v]) => [k, v.tone]), [['BETTER', 'success'], ['WORSE', 'danger']]);
  assert.equal(profitChip(change({})).change.absolute, 97.5);
  for (const verdict of ['NO_CLEAR_CHANGE', 'TOO_EARLY', 'NOT_ENOUGH_SALES', 'COST_UNKNOWN']) assert.equal(profitChip(change({ verdict })), null);
  assert.equal(profitChip(change({ change: { unitsPerDayPercent: null, profitPerDay: null, profitTotal: null } })), null);
});

test('amounts keep their cents and their sign, and a role that may not see money gets none', () => {
  assert.equal(amount(149.5, 'EGP'), 'EGP 149.50');
  assert.equal(amount(1500, 'EGP'), 'EGP 1,500');
  assert.equal(signedAmount(-40, 'EGP'), '−EGP 40');
  assert.equal(signedAmount(40, 'EGP'), '+EGP 40');
  assert.equal(signedPercent(-10.04), '−10%');
  assert.equal(signedPercent(12.5), '+12.5%');
  access.setMoneyAllowed(false);
  assert.equal(amount(10, 'EGP'), access.RESTRICTED_TEXT);
  assert.equal(signedAmount(-10, 'EGP').includes('10'), false);
  access.setMoneyAllowed(true);
});

test('the two sides are shown as sent, and null stays unknown', () => {
  const rows = compareRows(change({ after: side({ inStockDays: 12, profitPerUnit: null, profitPerDay: null }) }), 'EGP');
  assert.deepEqual(rows.map((r) => [r.key, r.before, r.after]), [['units', '5', '5'], ['unit-profit', 'EGP 120.50', null], ['profit', 'EGP 602.50', null], ['sales', 'EGP 35,000', 'EGP 35,000'], ['stock', '14 of 14', '12 of 14']]);
});

test('no bars for an unknown side or a loss', () => {
  assert.deepEqual(profitBars(change({})).map((r) => r.metric.value), [602.5, 700]);
  assert.equal(profitBars(change({ after: side({ profitPerDay: null }) })), null);
  assert.equal(profitBars(change({ after: side({ profitPerDay: -5 }) })), null);
});

test('on the day of the change nothing is known yet, never 0', () => {
  const day0 = side({ units: 0, inStockDays: 0, unitsPerDay: null, netRevenue: null, profitPerUnit: null, profitPerDay: null });
  for (const s of [day0, null]) {
    const c = change({ windowDays: 0, before: s, after: s, verdict: 'TOO_EARLY' });
    assert.ok(compareRows(c, 'EGP').every((r) => r.before === null && r.after === null));
    assert.equal(profitBars(c), null);
    assert.equal(profitChip(c), null);
  }
});

test('the total says how many days it covers', () => {
  assert.equal(totalLabel(21), 'Over 21 days on sale');
  assert.equal(totalLabel(1), 'Over 1 day on sale');
});

test('an empty page past the end goes back to the last one', () => {
  const answer = (items, total) => ({ items, pagination: { page: 3, limit: 5, total } });
  assert.equal(pageBack(answer([], 7), 4), 2);
  assert.equal(pageBack(answer([], 20), 3), 2);
  assert.equal(pageBack(answer([], 0), 3), null);
  assert.equal(pageBack(answer([], 7), 1), null);
  assert.equal(pageBack(answer([change({})], 11), 3), null);
});
