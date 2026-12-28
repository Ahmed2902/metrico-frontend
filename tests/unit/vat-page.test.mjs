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

test('a platform without a bill of its own this month says why', () => {
  const d = { adBills: [{ provider: 'META', name: 'Meta ads', vatPercent: 14 }, { provider: 'TIKTOK', name: 'TikTok ads', vatPercent: null }, { provider: 'GOOGLE_ADS', name: 'Google Ads', vatPercent: null }], paid: { ads: { items: [{ id: 'META' }] }, invoices: { items: [{ covers: 'TIKTOK' }] } } };
  assert.deepEqual(v.otherAdBills(d).map((b) => [b.provider, b.why]), [['TIKTOK', 'an invoice you added takes its place this month'], ['GOOGLE_ADS', 'no spend this month']]);
  assert.deepEqual(v.otherAdBills({ paid: d.paid }), []);
});
