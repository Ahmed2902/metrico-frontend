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

test('Ordered and Delivered can be asked for; the removed Paid out and anything else never are', () => {
  assert.equal(m.askable('ORDER_PLACED'), true);
  assert.equal(m.askable('DELIVERED'), true);
  assert.equal(m.askable('CASH_PAID_OUT'), false);
  assert.equal(m.askable(null), false);
  assert.equal(m.askable('nonsense'), false);
});

test('a saved choice is used when it is valid, otherwise the default', () => {
  assert.equal(m.chosenBasis('DELIVERED', 'ORDER_PLACED'), 'DELIVERED');
  assert.equal(m.chosenBasis(null, 'DELIVERED'), 'DELIVERED');
  // A Paid out saved before it was removed (2026-12-12) opens on the default instead of an error.
  assert.equal(m.chosenBasis('CASH_PAID_OUT', 'ORDER_PLACED'), 'ORDER_PLACED');
  assert.equal(m.chosenBasis('garbage', 'ORDER_PLACED'), 'ORDER_PLACED');
  // Real data has no default of its own: with nothing chosen the server decides.
  assert.equal(m.chosenBasis(null, null), null);
});

test('each store, and real data apart from each demo store, keeps its own choice', () => {
  assert.notEqual(m.storageKey('s1', 'live'), m.storageKey('s2', 'live'));
  assert.notEqual(m.storageKey('s1', 'live'), m.storageKey('s1', 'bosta'));
});

test('the labels are Ordered and Delivered, with no assumed Paid out', () => {
  assert.deepEqual(m.BASIS_ORDER.map((k) => m.BASIS_LABEL[k]), ['Ordered', 'Delivered']);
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
  assert.match(some.text, /^12 orders on their way, EGP 5400\. They count when they are delivered\.$/);
  assert.equal(some.unknownNote, null);
  const one = m.pendingLine({ orders: 1, netRevenue: 450, unknownOrders: 0 }, fmt);
  assert.match(one.text, /^1 order on its way, EGP 450\. It counts when it is delivered\.$/);
  const partial = m.pendingLine({ orders: 12, netRevenue: 5000, unknownOrders: 3 }, fmt);
  assert.match(partial.text, /at least EGP 5000/);
  assert.match(partial.unknownNote, /3 of them have no known revenue yet, so that amount is Unknown/);
});
