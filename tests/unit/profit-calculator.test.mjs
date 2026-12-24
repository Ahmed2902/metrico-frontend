import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/marketing-site/profit-calculator.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { calculate, readNumber } = m.exports;
const base = { price: 600, productCost: 220, shippingCost: 65, shippingCharged: 50, paymentFee: 10, otherCost: 15, deliveryRate: 80, returnFee: 40, adCost: null };

test('break-even follows the server: 1 over (gross - variable costs - return loss) per 1 of sales', () => {
  const { result: r } = calculate(base);
  // The server's own steps, over 100 orders placed and 80 delivered.
  const sales = 80 * 600, gross = (sales - 80 * 220) / sales, variable = (80 * 65 + 80 * 10 + 80 * 15 - 80 * 50) / sales, loss = (20 * (65 + 40)) / sales;
  assert.ok(Math.abs(r.ratio - (gross - variable - loss)) < 0.0001);
  assert.equal(r.breakEvenRoas, Math.round((1 / r.ratio) * 100) / 100);
  assert.equal(r.per100.contribution, 48000 + 4000 - 17600 - 5200 - 800 - 1200 - 2100);
  assert.deepEqual([r.perDelivered, r.perPlaced, r.returnLossPerDelivered], [313.75, 251, 26.25]);
  assert.equal(r.profitPerPlaced, null);
});

test('spending the most allowed per order lands exactly on break-even, on delivered sales and in the ad account', () => {
  const { result: r } = calculate({ ...base, adCost: 251 });
  assert.equal(r.profitPerPlaced, 0);
  assert.ok(Math.abs(r.breakEvenRoas - (600 * 0.8) / 251) < 0.01);
  assert.ok(Math.abs(r.platformRoas - 600 / 251) < 0.01);
});

test('with every order delivered the two ROAS numbers are the same and nothing is lost on returns', () => {
  const { result: r, notCounted } = calculate({ ...base, deliveryRate: 100, returnFee: null });
  assert.equal(r.breakEvenRoas, r.platformRoas);
  assert.equal(r.returnLossPerDelivered, 0);
  assert.deepEqual(notCounted, []);
});

test('no margin gives no ROAS, not a huge or negative one', () => {
  const { result: r } = calculate({ ...base, price: 280 });
  assert.equal(r.breakEvenRoas, null);
  assert.equal(r.platformRoas, null);
});

test('an empty box is never read as 0: needed ones stop the result, empty costs are named', () => {
  assert.deepEqual(calculate({ ...base, price: null, deliveryRate: 0 }), { missing: ['price', 'deliveryRate'] });
  assert.deepEqual(calculate({ ...base, deliveryRate: 120 }), { missing: ['deliveryRate'] });
  assert.deepEqual(calculate({ ...base, shippingCost: null, returnFee: null }).notCounted, ['shippingCost', 'returnFee']);
});

test('number boxes read separators and Arabic digits, and refuse words and minus signs', () => {
  assert.deepEqual(['12,50', '1.250,50', '1 250', '12.', '.5', '.', '1,250,000'].map(readNumber), [null, null, 1250, 12, 0.5, null, 1250000]);
  assert.deepEqual(['1,250.5', '١٬٢٥٠٫٥', '٨٠', '', 'abc', '-5'].map(readNumber), [1250.5, 1250.5, 80, null, null, null]);
});
