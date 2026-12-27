import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const answer = { period: { newCustomers: 3, netRevenue: null, aov: null }, previous: null, summary: { newCustomers: { value: 3, previous: null, change: null }, newSales: null }, breakdowns: { channel: { groups: [{ key: 'a', revenue: null, contribution: null }], otherGroups: 0 }, firstProduct: { groups: [], otherGroups: 0 } } };
const fakeApi = async (path, init) => { calls.push({ path, init }); return answer; };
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
const apiMod = load('src/modules/customers/customers.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/customers/customers.model.ts', { './customers.api': apiMod });
const sum = (amount, knownAmount, known, total) => ({ amount, knownAmount, state: amount !== null ? 'KNOWN' : known === 0 ? 'UNKNOWN' : 'PARTIAL', coverage: { known, total } });
const month = (k, over = {}) => ({ month: k, reached: true, complete: true, retention: 0.2, revenuePerCustomer: 100, contributionPerCustomer: 40, revenue: null, contribution: null, ...over });

test('the request uses the backend path with the range and compare', async () => {
  await apiMod.getCustomers('s1', { from: '2026-11-06', to: '2026-12-05', compare: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/customers?from=2026-11-06&to=2026-12-05&compare=true');
  await apiMod.getCustomers('s1', { days: 30, compare: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/customers?days=30&compare=false');
  await apiMod.getCustomers('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/customers');
});

test('last year is asked for by name', async () => {
  await apiMod.getCustomers('s1', { from: '2026-11-06', to: '2026-12-05', compare: true, compareWith: 'year' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/customers?from=2026-11-06&to=2026-12-05&compare=true&compareWith=year');
});

test('nothing to compare with: every earlier value and change goes, the period stays as it was', () => {
  const figure = { value: 3, previous: 2, change: { absolute: 1, percent: 50 } };
  const d = { period: { newCustomers: 3 }, previous: { newCustomers: 2 }, summary: { newCustomers: figure, newSales: figure, contributionCoverage: { known: 1, total: 2 }, repeatSplit: { current: { newCustomers: 3 }, previous: { newCustomers: 2 } }, series: { current: [{ date: 'a' }], previous: [{ date: 'b' }] } } };
  const out = model.withoutPreviousCustomers(d), bare = { value: 3, previous: null, change: null };
  assert.deepEqual(out, { period: { newCustomers: 3 }, previous: null, summary: { newCustomers: bare, newSales: bare, contributionCoverage: { known: 1, total: 2 }, repeatSplit: { current: { newCustomers: 3 }, previous: null }, series: { current: [{ date: 'a' }], previous: [] } } });
  assert.equal(d.summary.newCustomers.change.percent, 50);
});

test('a change names the period it is against', () => {
  assert.equal(model.changeText(3, 2, 'count').text, '50% vs previous period');
  assert.equal(model.changeText(3, 2, 'count', 'the same dates last year').text, '50% vs the same dates last year');
});

test('money blocks sent as null (a role that may not see money) become unknown amounts, and the counts stay', async () => {
  const r = await apiMod.getCustomers('s1');
  assert.equal(r.period.newCustomers, 3);
  assert.deepEqual([r.period.netRevenue.new.amount, r.period.netRevenue.new.state, r.period.aov.new], [null, 'UNKNOWN', null]);
  assert.equal(r.breakdowns.channel.groups[0].revenue.amount, null);
  assert.equal(r.summary.newSales.value, null);
  assert.equal(r.summary.newCustomers.value, 3);
});

test('a sum is a number only when fully known; a partial one is Unknown with the known part', () => {
  assert.deepEqual(model.describeSum(sum(1200, 1200, 5, 5), 'EGP'), { text: 'EGP 1,200', known: true, atLeast: null, coverage: null });
  assert.deepEqual(model.describeSum(sum(null, 800, 3, 5), 'EGP'), { text: 'Unknown', known: false, atLeast: 'At least EGP 800', coverage: '3 of 5 orders known' });
  assert.deepEqual(model.describeSum(sum(null, 0, 0, 4), 'EGP'), { text: 'Unknown', known: false, atLeast: null, coverage: '0 of 4 orders known' });
  assert.equal(model.describePer(null, 'EGP'), 'Unknown');
  assert.equal(model.describePer(0, 'EGP'), 'EGP 0.00');
});

test('changes against the previous period: missing sides give no change, points for rates', () => {
  assert.equal(model.changeText(null, 5, 'count'), null);
  assert.equal(model.changeText(5, 0, 'count'), null);
  assert.deepEqual(model.changeText(120, 100, 'count'), { text: '20% vs previous period', direction: 'up' });
  assert.deepEqual(model.changeText(0.18, 0.2, 'points'), { text: '2 points vs previous period', direction: 'down' });
  assert.equal(model.changeText(0.2, 0.2, 'points').direction, 'flat');
});

test('cohort cells: not reached is a dash (no value), Unknown stays null, heat is scaled per row', () => {
  assert.deepEqual(model.cohortCell(month(3, { reached: false, retention: null, revenuePerCustomer: null }), 'retention'), { reached: false, value: null });
  assert.deepEqual(model.cohortCell(month(1, { revenuePerCustomer: null }), 'revenue'), { reached: true, value: null });
  const cohort = { cohort: '2026-01', customers: 10, months: [month(0, { revenuePerCustomer: 50 }), month(1, { revenuePerCustomer: 100 }), month(2, { reached: false, revenuePerCustomer: null })] };
  assert.equal(model.cohortHeat(cohort, cohort.months[0], 'revenue'), 0.5);
  assert.equal(model.cohortHeat(cohort, cohort.months[2], 'revenue'), 0);
  assert.equal(model.cohortHeat(cohort, month(1, { retention: 1.4 }), 'retention'), 1);
});

test('average retention skips months no cohort has reached (null, not 0)', () => {
  const cohorts = [
    { cohort: '2026-01', customers: 10, months: [month(0, { retention: 1 }), month(1, { retention: 0.3 }), month(2, { reached: false, retention: null })] },
    { cohort: '2026-02', customers: 10, months: [month(0, { retention: 1 }), month(1, { retention: 0.1 }), month(2, { reached: false, retention: null })] },
  ];
  const avg = model.averageRetention(cohorts, 2);
  assert.equal(avg[0], 1);
  assert.ok(Math.abs(avg[1] - 0.2) < 1e-9);
  assert.equal(avg[2], null);
});
