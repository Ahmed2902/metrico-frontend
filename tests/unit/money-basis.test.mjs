import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)((n) => stubs[n] ?? {}, m, m.exports);
  return m.exports;
};
const m = load('src/modules/money/money-basis.model.ts');
const fmt = (n) => `EGP ${n}`;

test('Ordered, Delivered and Paid out can be asked for; anything else never is', () => {
  assert.equal(m.askable('ORDER_PLACED'), true);
  assert.equal(m.askable('DELIVERED'), true);
  assert.equal(m.askable('CASH_PAID_OUT'), true);
  assert.equal(m.askable(null), false);
  assert.equal(m.askable('nonsense'), false);
});

test('a saved choice is used when it is valid, otherwise the default', () => {
  assert.equal(m.chosenBasis('DELIVERED', 'ORDER_PLACED'), 'DELIVERED');
  assert.equal(m.chosenBasis(null, 'DELIVERED'), 'DELIVERED');
  assert.equal(m.chosenBasis('CASH_PAID_OUT', 'ORDER_PLACED'), 'CASH_PAID_OUT');
  assert.equal(m.chosenBasis('garbage', 'ORDER_PLACED'), 'ORDER_PLACED');
});

test('each store, and real data apart from each demo store, keeps its own choice', () => {
  assert.notEqual(m.storageKey('s1', 'live'), m.storageKey('s2', 'live'));
  assert.notEqual(m.storageKey('s1', 'live'), m.storageKey('s1', 'bosta'));
});

test('the labels are Ordered, Delivered and Paid out', () => {
  assert.deepEqual(m.BASIS_ORDER.map((k) => m.BASIS_LABEL[k]), ['Ordered', 'Delivered', 'Paid out']);
});

test('how delivery was read is named: Courier-confirmed, Partly courier-confirmed or Assumed, and nothing under Ordered', () => {
  assert.equal(m.deliveredByLabel('COURIER_CONFIRMED').label, 'Courier-confirmed');
  assert.equal(m.deliveredByLabel('MIXED').label, 'Partly courier-confirmed');
  assert.equal(m.deliveredByLabel('ASSUMED').label, 'Assumed');
  assert.equal(m.deliveredByLabel(null), null);
});

test('the pending delivery line counts the orders and their known revenue; an order with no known revenue is said so, never counted as 0', () => {
  assert.equal(m.pendingLine(null, fmt), null);
  assert.match(m.pendingLine({ orders: 0, netRevenue: 0, unknownOrders: 0 }, fmt).text, /No orders are waiting/);
  const some = m.pendingLine({ orders: 12, netRevenue: 5400, unknownOrders: 0 }, fmt);
  assert.match(some.text, /12 orders are waiting for delivery, EGP 5400 in net revenue/);
  assert.equal(some.unknownNote, null);
  const one = m.pendingLine({ orders: 1, netRevenue: 450, unknownOrders: 0 }, fmt);
  assert.match(one.text, /1 order is waiting/);
  const partial = m.pendingLine({ orders: 12, netRevenue: 5000, unknownOrders: 3 }, fmt);
  assert.match(partial.text, /at least EGP 5000/);
  assert.match(partial.unknownNote, /3 of them have no known revenue yet, so that amount is Unknown/);
});

test('Paid out says what is assumed in the server\'s words, and never reads as a confirmed transfer when the server sent none', () => {
  assert.equal(m.paidOutAssumption({ assumption: { text: ' Assumed: 3 days after delivery. ' } }), 'Assumed: 3 days after delivery.');
  for (const none of [{}, { assumption: null }, { assumption: { text: '  ' } }]) {
    const text = m.paidOutAssumption(none);
    assert.match(text, /^Assumed/);
    assert.match(text, /not a confirmed bank transfer/);
  }
});
