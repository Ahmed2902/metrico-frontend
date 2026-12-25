import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const cash = load('src/modules/business/cash-forecast.model.ts', { '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });
const x = load('src/modules/returns/returns.model.ts', { '@/modules/business/cash-forecast.model': cash });
const order = (over = {}) => ({ orderId: 'o1', name: '#1001', orderDate: '2026-03-02', lastRefundDate: '2026-03-09', currency: 'EGP', refundedAmount: 450.5, returnedUnits: 2, restockedUnits: 0, items: [], ...over });

test('an order in words: its days, and an amount nobody knows is never 0', () => {
  assert.equal(x.factsText(order()), 'Ordered Mar 2, 2026, refunded Mar 9. EGP 450.50 given back.');
  assert.equal(x.factsText(order({ orderDate: '2025-12-30', lastRefundDate: '2026-01-02', refundedAmount: 0 })), 'Ordered Dec 30, 2025, refunded Jan 2, 2026. EGP 0 given back.');
  assert.equal(x.factsText(order({ lastRefundDate: null, refundedAmount: null })), 'Ordered Mar 2, 2026. Amount given back: Unknown.');
});
test('what Shopify says about the stock', () => {
  assert.equal(x.shopifyText({ returnedUnits: 2, restockedUnits: 0 }), 'Shopify has not put them back in stock.');
  assert.equal(x.shopifyText({ returnedUnits: 3, restockedUnits: 1 }), 'Shopify put 1 of 3 items back in stock.');
  assert.equal(x.shopifyText({ returnedUnits: 1, restockedUnits: 1 }), 'Shopify already put it back in stock.');
});
test('after an answer it says what is left to do, only when Shopify disagrees', () => {
  assert.match(x.afterText('RECOVERABLE', order()), /Put them back in stock in Shopify too/);
  assert.equal(x.afterText('RECOVERABLE', order({ restockedUnits: 2 })), null);
  assert.match(x.afterText('LOST', order({ restockedUnits: 1 })), /Correct the stock in Shopify/);
  assert.equal(x.afterText('LOST', order()), null);
  assert.equal(x.afterText('RECOVERABLE', order({ returnedUnits: 1 })), 'Put it back in stock in Shopify too. Until then its product cost still counts.');
  // Only some are back in Shopify: cost goes unit by unit.
  assert.equal(x.afterText('RECOVERABLE', order({ returnedUnits: 3, restockedUnits: 1 })), 'Shopify put 1 of 3 items back in stock. Put the other 2 back in stock in Shopify too. Until then their product cost still counts.');
  assert.equal(x.afterText('LOST', order({ returnedUnits: 3, restockedUnits: 1 })), 'Shopify put 1 of 3 items back in stock, so the product cost of that one is not counted. Correct the stock in Shopify.');
});
test('show more asks for the page that comes after the open orders, and keeps no order twice', () => {
  assert.deepEqual([0, 24, 25, 30, 50].map((n) => x.nextPage(n, 25)), [1, 1, 2, 2, 3]);
  assert.deepEqual(x.addOrders([order()], [order({ name: 'again' }), order({ orderId: 'o2' })]).map((o) => o.orderId), ['o1', 'o2']);
});
test('a cost needs an amount above 0 and where it comes from; a comma that could mean cents is asked again', () => {
  const draft = { component: 'RETURN_SHIPPING', amount: ' 1,250.5 ', reference: ' INV-7 ' };
  assert.deepEqual(x.buildCost(draft, 'e1'), { value: { component: 'RETURN_SHIPPING', amount: 1250.5, reference: 'INV-7', eventId: 'e1' } });
  for (const amount of ['', '0', '-5', '1250,50', 'abc', '1000001']) assert.equal(x.buildCost({ ...draft, amount }, 'e1').errors.length, 1, amount);
  assert.equal(x.buildCost({ ...draft, amount: '', reference: ' ' }, 'e1').errors.length, 2);
});
test('every kind of cost the server takes can be chosen', () => {
  const source = readFileSync('src/modules/costs/returns.api.ts', 'utf8');
  assert.deepEqual(x.COST_KINDS.map((k) => k.id).sort(), [...source.match(/type ReturnCostComponent = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]).sort());
});
