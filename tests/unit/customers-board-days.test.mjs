import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => stubs[id] ?? {}, m, m.exports);
  return m.exports;
};
const filters = load('src/shared/filters/shared-filters.ts', { '@/shared/lib/store-time': {} });
const { customersBoardFromSummary } = load('src/modules/customers/customers-board.model.ts', { '@/shared/filters/shared-filters': filters });
const f = { value: 1, previous: null, change: null };
const summary = (current, previous) => ({ customers: f, newCustomers: f, salesPerCustomer: f, ordersPerCustomer: f, contributionPerCustomer: f, profitPerCustomer: f, costPerNewCustomer: f, costRatio: f, repeatRate: f, newSales: f, returningSales: f, repeatSplit: { current: { newCustomers: 1, returningCustomers: 0, newShare: 1, returningShare: 0 }, previous: null }, series: { current, previous } });
const day = (date, newSales) => ({ date, newSales, returningSales: 0 });

test('both lines have every day of their range, so a day stands against its own day', () => {
  const s = summary([day('2026-12-02', 50), day('2026-12-04', null)], [day('2026-11-26', 10), day('2026-11-30', 20)]);
  const { series } = customersBoardFromSummary(s, [], { current: { from: '2026-12-01', to: '2026-12-05' }, previous: { from: '2026-11-26', to: '2026-11-30' } }).newVsReturning.newSales;
  // A quiet day is 0, an unknown amount stays unknown, and nothing is drawn before the first or after the last day with orders.
  assert.deepEqual(series.current.map((p) => p.value), [null, 50, 0, null, null]);
  assert.deepEqual(series.previous.map((p) => p.value), [10, 0, 0, 0, 20]);
  assert.equal(series.current.length, series.previous.length);
});
