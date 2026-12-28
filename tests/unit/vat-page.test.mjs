import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in stubs) return stubs[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const v = load('src/modules/vat/vat.model.ts', { '@/modules/business-performance/ad-freshness.model': { dayText: (d) => d }, '@/modules/expenses/expenses.model': { monthName: (m) => m }, '@/modules/profit-and-loss/profit-and-loss.model': { amount: String, decimalsOf: () => 0 } });

test('a rate that was not said stays not said, and 0 is no VAT', () => {
  assert.equal(v.rateText(null, 'on top'), 'VAT not said');
  assert.equal(v.rateText(0, 'on top'), 'No VAT');
  assert.equal(v.rateText(14, 'on top'), '14% on top');
  assert.match(v.productCostText({ vatPercent: null, vatOnTop: false }), /not said it yet, so product costs count as you entered them/);
  assert.match(v.productCostText({ vatPercent: 14, vatOnTop: true }), /14% VAT comes on top of your product costs/);
  assert.match(v.productCostText({ vatPercent: 14, vatOnTop: false }), /14% VAT is inside your product costs/);
});

test('every connected ad company is asked about, and an older server that sends none asks nothing', () => {
  const bills = [{ provider: 'META', name: 'Meta ads', vatPercent: 14 }, { provider: 'TIKTOK', name: 'TikTok ads', vatPercent: null }];
  assert.deepEqual(v.adBills({ adBills: bills }), bills);
  assert.deepEqual(v.adBills({}), []);
});
