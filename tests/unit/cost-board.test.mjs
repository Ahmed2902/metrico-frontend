import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/* The live Money cost cards read the server's own metrics: nothing is added or divided, an Unknown total stays Unknown, and an older server has no board. */
const load = (path) => {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(() => ({}), m, m.exports);
  return m.exports;
};
const { costBoardFromMetrics } = load('src/modules/money/cost-board.model.ts');
const metric = (value, over = {}) => ({ value, knownValue: null, state: value === null ? 'UNKNOWN' : 'MEASURED', previous: value === null ? null : value * 0.9, change: null, goodWhen: 'down', series: null, share: value === null ? null : 10, sources: [], coverage: null, ...over });

test('the board is the server\'s metrics: total, share of sales, parts, return losses apart and per order', () => {
  const m = { totalCosts: metric(1000), totalCostsShareOfSales: metric(80), cogs: metric(400), adSpend: metric(300), shippingCost: metric(100), paymentFees: metric(50), otherCosts: metric(50), fixedCosts: metric(60), oneOffExpenses: metric(40), returnLoss: metric(25), costPerOrder: metric(10), cogsPerOrder: metric(4), adSpendPerOrder: metric(3), shippingPerOrder: metric(1), otherCostsPerOrder: metric(2) };
  const b = costBoardFromMetrics(m);
  assert.equal(b.total, m.totalCosts);
  assert.equal(b.shareOfSales, m.totalCostsShareOfSales);
  assert.deepEqual(b.parts.map((p) => p.key), ['cogs', 'adSpend', 'shippingCost', 'paymentFees', 'otherCosts', 'fixedCosts', 'oneOffExpenses']);
  assert.equal(b.parts.reduce((t, p) => t + p.metric.value, 0), b.total.value, 'the parts add up to the server\'s total');
  assert.equal(b.returnFees, m.returnLoss, 'return losses stay apart from the parts');
  assert.deepEqual(b.perOrder.parts.map((p) => p.key), ['cogs', 'ads', 'shipping', 'other']);
  // A server that sends every part of the cost per order: all are shown, VAT on ad bills only when there is some.
  const every = costBoardFromMetrics({ ...m, adVatPerOrder: metric(4), paymentFeesPerOrder: metric(3), fixedCostsPerOrder: metric(2), oneOffExpensesPerOrder: metric(1) });
  assert.deepEqual(every.perOrder.parts.map((p) => p.label), ['Product cost', 'Ads', 'VAT on ad bills', 'Shipping', 'Payment fees', 'Other', 'Fixed costs', 'One-off expenses']);
  assert.equal(b.perOrder.parts.reduce((t, p) => t + p.metric.value, 0), b.perOrder.total.value);
  assert.ok(b.parts.every((p) => p.metric.goodWhen === 'down'));
});

test('an Unknown total stays Unknown, never a smaller sum; an older server has no board', () => {
  const b = costBoardFromMetrics({ totalCosts: metric(null), cogs: metric(400), adSpend: metric(null), costPerOrder: metric(null) });
  assert.equal(b.total.value, null);
  assert.equal(b.total.state, 'UNKNOWN');
  assert.equal(b.perOrder.total.value, null);
  assert.equal(b.parts.find((p) => p.key === 'adSpend').metric.value, null);
  assert.equal(b.returnFees, null, 'no courier: no return losses');
  assert.equal(costBoardFromMetrics({ cogs: metric(1) }), undefined);
  assert.equal(costBoardFromMetrics(undefined), undefined);
});

test('VAT on ad bills is a part after ads, and is left out when it is 0', () => {
  const parts = (adVat) => costBoardFromMetrics({ totalCosts: metric(350), adSpend: metric(300), adVat, shippingCost: metric(8) }).parts.map((p) => p.key);
  assert.deepEqual(parts(metric(42)), ['adSpend', 'adVat', 'shippingCost']);
  assert.deepEqual(parts(metric(null)), ['adSpend', 'adVat', 'shippingCost']);
  assert.deepEqual(parts(metric(0)), ['adSpend', 'shippingCost']);
});
