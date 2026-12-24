import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return { guardMoney: (f) => f }; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
};
const perfApi = {};
const why = load('src/modules/products/unknown-reason.ts');
const perf = load('src/modules/products/product-performance.model.ts', { './product-performance.api': perfApi, './unknown-reason': why });
const m = load('src/modules/products/product-margin.model.ts', { './product-performance.model': perf, './unknown-reason': why });

const api = (id, title, over = {}) => ({ productId: id, title, unitsSold: 10, unitsRefunded: 0, unitsRestocked: 0, netRevenue: 1000, netRevenueKnownSubtotal: 1000, revenueStatus: 'KNOWN', netCogs: 400, netCogsKnownSubtotal: 400, cogsStatus: 'KNOWN', mixedCurrencies: false, ...over });
const rows = (...r) => r.map((x, i) => perf.rowOf(x, i));

test('margin is contribution over net revenue, and Unknown unless both are fully known and revenue is above 0', () => {
  assert.equal(m.marginOf(rows(api('a', 'A'))[0]), 0.6);
  assert.equal(m.marginText(0.6), '60%');
  assert.equal(m.marginText(0.1234), '12.3%');
  assert.equal(m.marginText(null), 'Unknown');
  assert.equal(m.marginOf(rows(api('a', 'A', { netCogs: null, netCogsKnownSubtotal: 200, cogsStatus: 'INCOMPLETE' }))[0]), null);
  assert.equal(m.marginOf(rows(api('a', 'A', { netRevenue: null, revenueStatus: 'INCOMPLETE' }))[0]), null);
  assert.equal(m.marginOf(rows(api('a', 'A', { netRevenue: 0, netRevenueKnownSubtotal: 0, netCogs: 0, netCogsKnownSubtotal: 0 }))[0]), null);
  assert.equal(m.marginOf(rows(api('a', 'A', { mixedCurrencies: true }))[0]), null);
  // A negative margin is real, not unknown.
  assert.ok(m.marginOf(rows(api('a', 'A', { netCogs: 1500, netCogsKnownSubtotal: 1500 }))[0]) < 0);
});

const unknownCost = (id, title, rev = 500) => api(id, title, { netRevenue: rev, netRevenueKnownSubtotal: rev, netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' });
const list = () => rows(api('hi', 'High', { netCogs: 100, netCogsKnownSubtotal: 100 }), api('mid', 'Mid'), api('lo', 'Low', { netCogs: 900, netCogsKnownSubtotal: 900 }), unknownCost('u1', 'Unknown big', 5000), unknownCost('u2', 'Unknown small', 50));

test('sorting orders the known margins; unknown ones are grouped apart, never mixed in as 0', () => {
  const asc = m.arrange(list(), 'margin_low');
  assert.deepEqual(asc.known.map((r) => r.title), ['Low', 'Mid', 'High']);
  assert.deepEqual(m.arrange(list(), 'margin_high').known.map((r) => r.title), ['High', 'Mid', 'Low']);
  assert.deepEqual(m.arrange(list(), 'contribution').known.map((r) => r.title), ['High', 'Mid', 'Low']);
  assert.deepEqual(asc.unknown.map((r) => r.title), ['Unknown big', 'Unknown small']);
  assert.ok(!asc.known.some((r) => m.marginOf(r) === null));
  assert.deepEqual(m.arrange(list(), 'revenue').known.map((r) => r.title), ['High', 'Low', 'Mid']); // equal revenue: by name
});

test('filters: known, unknown and margin under a percent; unknown never counts as under', () => {
  assert.deepEqual(m.arrange(list(), 'margin_low', { kind: 'known' }).unknown, []);
  assert.deepEqual(m.arrange(list(), 'margin_low', { kind: 'unknown' }).known, []);
  assert.equal(m.arrange(list(), 'margin_low', { kind: 'unknown' }).unknown.length, 2);
  const below = m.arrange(list(), 'margin_low', { kind: 'below', belowPct: 50 });
  assert.deepEqual(below.known.map((r) => r.title), ['Low']);
  assert.deepEqual(below.unknown, []);
  assert.deepEqual(m.arrange(list(), 'margin_low', { kind: 'below', belowPct: 0 }).known, []);
  assert.equal(m.arrange(list(), 'margin_low', { kind: 'all' }).known.length, 3);
});

test('the breakdown adds up: revenue minus cost is the contribution, minus mapped ad spend is the contribution after ads', () => {
  const r = rows(api('a', 'A'))[0];
  const lines = m.breakdownOf(r, 150, 'USD');
  const v = (k) => lines.find((l) => l.key === k);
  assert.deepEqual(['revenue', 'cogs', 'contribution', 'adSpend', 'afterAds'].map((k) => v(k).state), ['KNOWN', 'KNOWN', 'KNOWN', 'KNOWN', 'KNOWN']);
  assert.equal(v('revenue').value - v('cogs').value, v('contribution').value);
  assert.equal(v('contribution').value - v('adSpend').value, v('afterAds').value);
  assert.equal(v('afterAds').value, 450);
  assert.equal(m.addsUp(lines), true);
  assert.deepEqual(lines.map((l) => l.sign), ['+', '−', '=', '−', '=']);
});

test('unknown lines say what is missing and where to add it; a result is never known when something feeding it is not', () => {
  const r = rows(unknownCost('a', 'A'))[0];
  const lines = m.breakdownOf(r, null, 'USD');
  const v = (k) => lines.find((l) => l.key === k);
  assert.equal(v('cogs').state, 'UNKNOWN');
  assert.equal(v('cogs').fixHref, '/app/settings?tab=costs');
  assert.match(v('cogs').note, /Add the product cost/);
  assert.equal(v('contribution').state, 'UNKNOWN');
  assert.equal(v('contribution').value, null);
  assert.equal(v('adSpend').state, 'UNKNOWN');
  assert.match(v('adSpend').note, /never spread across products/);
  assert.equal(v('afterAds').state, 'UNKNOWN');
  assert.equal(v('afterAds').text, 'Unknown');
  assert.equal(m.addsUp(lines), true);
  // Contribution known but ad spend unknown: after ads stays Unknown, not contribution.
  const part = m.breakdownOf(rows(api('a', 'A'))[0], null, 'USD');
  assert.equal(part.find((l) => l.key === 'afterAds').state, 'UNKNOWN');
  // A tampered set of lines does not add up.
  const bad = m.breakdownOf(rows(api('a', 'A'))[0], 100, 'USD').map((l) => (l.key === 'contribution' ? { ...l, value: 999 } : l));
  assert.equal(m.addsUp(bad), false);
});

test('a partly known revenue shows as partly known and makes the contribution Unknown', () => {
  const r = rows(api('a', 'A', { netRevenue: null, netRevenueKnownSubtotal: 700, revenueStatus: 'INCOMPLETE' }))[0];
  const lines = m.breakdownOf(r, null, 'USD');
  assert.equal(lines[0].state, 'PARTIAL');
  assert.equal(lines[0].value, 700);
  assert.equal(lines[0].text, 'At least USD 700');
  assert.equal(lines[2].state, 'UNKNOWN');
});

test('the margin definition is one plain sentence', () => {
  assert.equal(m.MARGIN_DEFINITION, 'Margin is product revenue minus product cost, before ads, fees and return loss.');
});

test('a breakdown names unread sales or a rebuild, and links to costs only when a cost is missing', () => {
  const lines = (over) => Object.fromEntries(m.breakdownOf(rows(api('a', 'A', over))[0], 10, 'EGP').map((l) => [l.key, l]));
  const unread = lines({ netRevenue: null, netRevenueKnownSubtotal: 0, revenueStatus: 'INCOMPLETE', unknownReasons: { netRevenue: 'UNREADABLE_LINES' }, unknownRevenueLines: 2 });
  assert.match(unread.revenue.note, /^2 order lines could not be read/);
  assert.deepEqual([unread.revenue.state, unread.contribution.state, unread.contribution.fixHref], ['UNKNOWN', 'UNKNOWN', null]);
  assert.ok(lines({ netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' }).contribution.fixHref);
  const rebuilt = m.rowFromLeaderboard({ rank: 1, product: { id: 'x', title: 'X' }, current: { orderCount: 1, soldUnits: 1, refundedUnits: 0, netUnits: 1, netProductRevenue: 100, cogs: null, contributionBeforeAds: null, marginPct: null, unknownReasons: { cogs: 'RECALCULATING', contributionBeforeAds: 'RECALCULATING', marginPct: 'RECALCULATING' } } }, 'EGP');
  const b = Object.fromEntries(m.breakdownOf(rebuilt, null, 'EGP').map((l) => [l.key, l]));
  assert.match(b.cogs.note, /recalculated/); assert.match(b.contribution.note, /recalculated/);
  assert.deepEqual([b.cogs.fixHref, b.contribution.fixHref], [null, null]);
});

test('products with unread sales sort last and break nothing', () => {
  const r = rows(api('a', 'A', { netRevenue: null, netRevenueKnownSubtotal: 0, revenueStatus: 'INCOMPLETE' }), api('b', 'B'), api('c', 'C', { netRevenue: 5000, netRevenueKnownSubtotal: 5000 }));
  for (const sort of m.MARGIN_SORTS) { const v = m.arrange(r, sort); assert.deepEqual(v.unknown.map((x) => x.key), ['a']); assert.equal(v.known.length, 2); }
});
