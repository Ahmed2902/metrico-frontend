import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

let moneyAccessModule;
function moneyAccess() {
  if (!moneyAccessModule) {
    const mm = { exports: {} };
    new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/lib/money-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
    moneyAccessModule = mm.exports;
  }
  return moneyAccessModule;
}
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const model = load('src/modules/products/product-ads.model.ts', { './unknown-reason': load('src/modules/products/unknown-reason.ts') });
const known = (over = {}) => ({ state: 'KNOWN', totalSpend: 1000, mapped: { label: 'Mapped', spend: 700, share: 0.7 }, unmapped: { label: 'Unmapped', spend: 300, share: 0.3, byReason: { shared: 150, ambiguous: 100, noMapping: 50 } }, reconciles: true, ...over });

test('a reconciled split shows mapped and unmapped with the reasons', () => {
  const v = model.describeReconciliation(known(), 'EGP');
  assert.equal(v.split, true);
  assert.equal(v.total, 'EGP 1,000');
  assert.deepEqual(v.mapped, { text: 'EGP 700', share: '70%' });
  assert.equal(v.unmapped.text, 'EGP 300');
  assert.deepEqual(v.unmapped.reasons.map((r) => [r.key, r.text]), [['shared', 'EGP 150'], ['ambiguous', 'EGP 100'], ['noMapping', 'EGP 50.00']]);
  assert.equal(v.problem, null);
});

test('an unknown total reads Unknown everywhere, never 0, and says why', () => {
  const v = model.describeReconciliation({ state: 'UNKNOWN', totalSpend: null, mapped: { label: 'Mapped', spend: null, share: null }, unmapped: { label: 'Unmapped', spend: null, share: null, byReason: { shared: null, ambiguous: null, noMapping: null } }, reconciles: false }, 'EGP');
  assert.equal(v.split, false);
  assert.equal(v.total, 'Unknown');
  assert.equal(v.mapped.text, 'Unknown');
  assert.ok(v.unmapped.reasons.every((r) => r.text === 'Unknown'));
  assert.match(v.problem, /Total ad spend is not known/);
});

test('numbers that do not add up are not split, even if the server sent parts', () => {
  const v = model.describeReconciliation(known({ state: 'UNKNOWN', reconciles: false }), 'EGP');
  assert.equal(v.split, false);
  assert.equal(v.mapped.text, 'Unknown');
  assert.equal(v.total, 'EGP 1,000');
  assert.match(v.problem, /do not add up/);
});

test('an older server without the split says so', () => {
  const v = model.describeReconciliation(undefined, 'EGP');
  assert.equal(v.split, false);
  assert.match(v.problem, /does not send the mapped and unmapped split/);
});

test('contribution: null is Unknown with what to do; a value including a loss is shown', () => {
  assert.deepEqual(model.describeContribution(null, 'EGP', 'before'), { text: 'Unknown', known: false, hint: 'Needs a cost for every unit sold. Add costs in Settings → Costs.' });
  assert.equal(model.describeContribution(null, 'EGP', 'after').known, false);
  assert.equal(model.describeContribution(-250, 'EGP', 'after').text, 'EGP -250');
  assert.equal(model.describeContribution(0, 'EGP', 'after').text, 'EGP 0.00');
});

test('mapping methods read as a short list', () => {
  assert.equal(model.describeMethods(undefined, 'EGP'), '');
  assert.equal(model.describeMethods([], 'EGP'), '');
  assert.equal(model.describeMethods([{ method: 'MANUAL', label: 'x', spend: 400, ads: 2 }, { method: 'CATALOG', label: 'y', spend: 150, ads: 1 }], 'EGP'), 'Confirmed by you: EGP 400 (2 ads) · Catalog or product set: EGP 150 (1 ad)');
});

test('contribution says the server\'s reason, and only a missing cost asks for costs', () => {
  const of = (reason, lines) => model.describeContribution(null, 'EGP', 'before', reason, lines);
  assert.deepEqual([of('RECALCULATING').text, model.contributionTag('before', 'RECALCULATING')], ['Being recalculated', null]);
  assert.deepEqual([of('UNREADABLE_LINES', 3).text, model.contributionTag('before', 'UNREADABLE_LINES')], ['Unknown', 'Order lines not readable']);
  assert.match(of('UNREADABLE_LINES', 3).hint, /^3 order lines/);
  for (const r of ['MISSING_COST', undefined]) assert.equal(model.contributionTag('before', r), 'Add costs');
});
