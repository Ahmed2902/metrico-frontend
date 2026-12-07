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
const time = load('src/shared/lib/store-time.ts');
const exp = load('src/modules/exports/exports.model.ts');
const list = load('src/modules/orders/orders-list.model.ts', { '@/shared/lib/store-time': time });

test('a store day starts and ends at the store\'s own midnight, including across daylight saving', () => {
  assert.equal(time.storeDayBound('2026-12-06', 'start', 'UTC'), '2026-12-06T00:00:00.000Z');
  assert.equal(time.storeDayBound('2026-12-06', 'end', 'UTC'), '2026-12-06T23:59:59.999Z');
  assert.equal(time.storeDayBound('2026-12-06', 'start', 'America/New_York'), '2026-12-06T05:00:00.000Z');
  assert.equal(time.storeDayBound('2026-07-06', 'start', 'America/New_York'), '2026-07-06T04:00:00.000Z');
  assert.equal(time.storeDayBound('2026-12-06', 'end', 'America/New_York'), '2026-12-07T04:59:59.999Z');
  assert.equal(time.storeDayBound('2026-12-06', 'start', 'Africa/Cairo'), '2026-12-05T22:00:00.000Z');
  assert.equal(time.storeDayBound('2026-03-08', 'end', 'America/New_York'), '2026-03-09T03:59:59.999Z');
  assert.equal(time.storeDayBound('2026-12-06', 'start', 'Not/AZone'), '2026-12-06T00:00:00.000Z');
});

test('the export message carries the server count and says missing is Unknown, not 0', () => {
  assert.equal(exp.doneText(1230, 'orders', 'csv'), 'Exported 1,230 orders. Missing values are written as “Unknown”, not 0.');
  assert.match(exp.doneText(1, 'orders', 'xlsx'), /^Exported 1 order\./);
  assert.equal(exp.doneText(null, 'products', 'xlsx'), 'Your products Excel file is downloading.');
  assert.equal(exp.fileName('orders', 'xlsx'), 'orders.xlsx');
});

test('the list and the export send one query: filters, and the period as store days', () => {
  const f = { q: ' #10 ', payment: 'PAID', fulfilment: '', channel: ' web ', kind: 'test', period: '7' };
  const q = list.ordersQuery(f, '2026-12-06', 'UTC');
  assert.deepEqual(q, { q: '#10', financialStatus: 'PAID', sourceName: 'web', isTest: true, from: '2026-11-30T00:00:00.000Z', to: '2026-12-06T23:59:59.999Z' });
  assert.deepEqual(list.ordersQuery({ q: '', payment: '', fulfilment: '', channel: '', kind: '', period: 'all' }, '2026-12-06', 'UTC'), {});
  assert.equal(list.ordersQuery({ ...f, kind: 'real' }, '2026-12-06', 'UTC').isTest, false);
  assert.equal(list.ordersQuery({ ...f, period: '30' }, '2026-12-06', 'Africa/Cairo').from, '2026-11-06T22:00:00.000Z');
});

test('order list words: items after a refund, money Unknown when missing', () => {
  assert.equal(list.itemsText({ orderedQuantity: 3, currentQuantity: 3 }), '3 items');
  assert.equal(list.itemsText({ orderedQuantity: 1, currentQuantity: 1 }), '1 item');
  assert.equal(list.itemsText({ orderedQuantity: 3, currentQuantity: 2 }), '2 of 3 items');
  assert.equal(list.money(null, 'EGP'), 'Unknown');
  assert.equal(list.money('950.00', 'EGP'), 'EGP 950');
  assert.equal(list.money('12.50', 'EGP'), 'EGP 12.50');
  assert.equal(list.money('0', 'EGP'), 'EGP 0');
  assert.equal(list.statusLabel('PARTIALLY_REFUNDED'), 'Partially refunded');
  assert.equal(list.statusLabel(null), 'Unknown');
  assert.equal(list.hasRefund({ refundCount: 0 }), false);
});
