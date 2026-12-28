import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => ({}), m, m.exports); return m.exports; };
const c = load('src/modules/costs-expenses/costs-expenses.model.ts'), links = load('src/modules/business/finance-links.ts');
const egp = (n) => `EGP ${n}`;
const pay = (...statuses) => ({ payments: statuses.map((status) => ({ status })) });

test('the state of a cost is its most urgent payment, and says when a part is paid', () => {
  assert.equal(c.rowState(pay('PAID', 'LATE')).text, 'Late, part paid');
  assert.equal(c.rowState(pay('UPCOMING', 'DUE_SOON')).text, 'Due soon');
  assert.equal(c.rowState(pay('PAID', 'PAID')).text, 'Paid');
  assert.equal(c.rowState(pay('PAID', 'SKIPPED')).text, 'Paid');
  assert.equal(c.rowState(pay()), null);
});

test('VAT is said only when there is some, and one that is not known is not 0', () => {
  assert.equal(c.vatLine({ vat: null }, egp), null);
  assert.equal(c.vatLine({ vat: { amount: 0 } }, egp), null);
  assert.equal(c.vatLine({ vat: { amount: 14 } }, egp), 'incl. EGP 14 VAT');
  assert.equal(c.vatLine({ vat: { amount: null } }, egp), 'VAT not fully known');
});

test('an amount that is not fully known is at least or Unknown, never 0', () => {
  assert.equal(c.amountText({ amount: 0, knownAmount: 0 }, egp), 'EGP 0');
  assert.equal(c.amountText({ amount: null, knownAmount: 5 }, egp), 'At least EGP 5');
  assert.equal(c.amountText({ amount: null, knownAmount: 0 }, egp), 'Unknown');
});

test('every kind of the server is behind one filter, and a filter with nothing in it is not offered', () => {
  const all = c.FILTERS.flatMap((f) => f.kinds);
  assert.deepEqual([...all].sort(), Object.keys(c.KIND_LABEL).sort());
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(c.chips([{ kind: 'RENT', rows: 1 }, { kind: 'UTILITIES', rows: 2 }], 3, 'ads').map((x) => [x.id, x.count]), [['', 3], ['rent', 3], ['ads', 0]]);
  assert.equal(c.kindLabel('A_NEW_KIND'), 'Other');
});

test('the words under the bills leave out what the server does not know', () => {
  assert.deepEqual(c.billsText({ total: 0 }, egp), ['No payment this month.']);
  assert.deepEqual(c.billsText({ total: null, paid: null, stillToPay: null, late: 3, notConverted: 1 }, egp), ['EGP 3 of it is late.', '1 in another currency has no exchange rate yet and is left out.']);
});

test('every one of the nine old Finance pages still has a place, and an unknown one is the first page', () => {
  const at = (q) => links.financePlace(new URLSearchParams(q));
  assert.deepEqual(at('tab=entries'), { tab: 'expenses' });
  assert.deepEqual(at('tab=costs'), { tab: 'expenses', view: 'settings', part: 'costs' });
  assert.deepEqual(at('tab=vat'), { tab: 'expenses', view: 'settings', part: 'vat' });
  assert.deepEqual(at('tab=returns'), { tab: 'expenses', view: 'settings', part: 'returns' });
  assert.deepEqual(at('tab=who-owes-what'), { tab: 'money', open: 'owes' });
  assert.deepEqual(at('tab=cash'), { tab: 'money', view: 'cash' });
  for (const q of ['tab=economics', 'tab=nothing', '', 'view=settings']) assert.deepEqual(at(q), { tab: 'money' });
});

test('an address goes to its place and back, and keeps the dates', () => {
  for (const q of ['', 'open=owes', 'view=cash', 'tab=expenses', 'tab=expenses&view=order', 'tab=expenses&view=settings', 'tab=expenses&view=settings&part=all', 'tab=profit-and-loss'])
    assert.equal(links.financeHref(links.financePlace(new URLSearchParams(q))), `/app/finance${q ? `?${q}` : ''}`);
  assert.equal(links.financeHref({ tab: 'money' }, '?days=7&tab=expenses&view=settings&part=vat&month=2026-03'), '/app/finance?days=7');
  assert.equal(links.financeHref({ tab: 'expenses', view: 'settings', part: 'returns' }, '?tab=returns&month=2026-03'), '/app/finance?month=2026-03&tab=expenses&view=settings&part=returns');
});
