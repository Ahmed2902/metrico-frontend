import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = {};
const compile = (p) => {
  if (cache[p]) return cache[p];
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id === '@/shared/lib/money-access') return compile('src/shared/lib/money-access.ts'); if (id === './unknown-reason') return compile('src/modules/products/unknown-reason.ts'); throw new Error('unexpected import ' + id); }, m, m.exports);
  return (cache[p] = m.exports);
};
const m = compile('src/modules/products/product-performance.model.ts');
const row = (over = {}) => ({ productId: 'p', title: 'T', unitsSold: 10, unitsRefunded: 1, unitsRestocked: 0, netRevenue: 1000, netRevenueKnownSubtotal: 1000, revenueStatus: 'KNOWN', netCogs: 400, netCogsKnownSubtotal: 400, cogsStatus: 'KNOWN', mixedCurrencies: false, ...over });

test('an amount is Unknown when the server could not finish it, At least when part of it is known', () => {
  assert.deepEqual(m.amountOf(100, 100, 'KNOWN'), { kind: 'known', value: 100 });
  assert.deepEqual(m.amountOf(0, 0, 'KNOWN'), { kind: 'known', value: 0 });
  assert.deepEqual(m.amountOf(null, 30, 'INCOMPLETE'), { kind: 'partial', value: 30 });
  assert.deepEqual(m.amountOf(null, 0, 'INCOMPLETE'), { kind: 'unknown' });
  assert.equal(m.amountText({ kind: 'partial', value: 30 }, 'EGP'), 'At least EGP 30');
  assert.equal(m.amountText({ kind: 'unknown' }, 'EGP'), 'Unknown');
  assert.equal(m.amountText({ kind: 'known', value: -1250.5 }, 'EGP'), '−EGP 1,251');
});

test('contribution needs revenue and cost both fully known', () => {
  assert.deepEqual(m.rowOf(row(), 0).contribution, { kind: 'known', value: 600 });
  assert.deepEqual(m.rowOf(row({ netCogs: null, netCogsKnownSubtotal: 300, cogsStatus: 'INCOMPLETE' }), 0).contribution, { kind: 'unknown' });
  assert.deepEqual(m.rowOf(row({ netRevenue: null, netRevenueKnownSubtotal: 900, revenueStatus: 'INCOMPLETE' }), 0).contribution, { kind: 'unknown' });
  assert.deepEqual(m.rowOf(row({ netCogs: 0, netCogsKnownSubtotal: 0 }), 0).contribution, { kind: 'known', value: 1000 });
});

test('mixed currencies are never summed or subtracted', () => {
  const r = m.rowOf(row({ mixedCurrencies: true }), 0);
  assert.deepEqual([r.revenue, r.cogs, r.contribution].map((a) => a.kind), ['unknown', 'unknown', 'unknown']);
});

test('refund rate is the share of units refunded, Unknown with no sales', () => {
  assert.equal(m.rowOf(row({ unitsSold: 8, unitsRefunded: 2 }), 0).returnRate, 0.25);
  assert.equal(m.rowOf(row({ unitsSold: 0, unitsRefunded: 0 }), 0).returnRate, null);
  assert.equal(m.returnRateText(0.1), '10.0%');
  assert.equal(m.returnRateText(null), 'Unknown');
  assert.equal(m.rowOf(row({ unitsSold: 3, unitsRefunded: 5 }), 0).netUnits, 0);
});

test('a product that is not in the catalogue is listed, not linked, and keyed uniquely', () => {
  const a = m.rowOf(row({ productId: null, title: '' }), 0);
  const b = m.rowOf(row({ productId: null, title: '' }), 1);
  assert.equal(a.linked, false);
  assert.equal(a.title, 'A product no longer in the catalogue');
  assert.notEqual(a.key, b.key);
});

test('totals: known parts add up, an unknown part makes the total At least, a missing cost leaves contribution Unknown', () => {
  const all = m.totalsOf([row(), row({ productId: 'q', netRevenue: 500, netRevenueKnownSubtotal: 500, netCogs: 100, netCogsKnownSubtotal: 100 })].map(m.rowOf));
  assert.deepEqual([all.revenue, all.cogs, all.contribution], [{ kind: 'known', value: 1500 }, { kind: 'known', value: 500 }, { kind: 'known', value: 1000 }]);
  assert.equal(all.unitsSold, 20);
  const gap = m.totalsOf([row(), row({ productId: 'q', netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' })].map(m.rowOf));
  assert.deepEqual(gap.cogs, { kind: 'partial', value: 400 });
  assert.deepEqual(gap.contribution, { kind: 'unknown' });
  assert.equal(gap.unknownCogs, 1);
  const none = m.totalsOf([row({ netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' })].map(m.rowOf));
  assert.deepEqual(none.cogs, { kind: 'unknown' });
});

test('totals leave mixed-currency products out and count them', () => {
  const t = m.totalsOf([row(), row({ productId: 'q', mixedCurrencies: true })].map(m.rowOf));
  assert.equal(t.mixed, 1);
  assert.deepEqual(t.revenue, { kind: 'known', value: 1000 });
  assert.equal(t.unitsSold, 10);
});

test('notes say what the numbers do not cover, and say nothing when everything is covered', () => {
  const p = (over = {}) => ({ range: {}, basis: '', orders: 1, products: [], returnLoss: {}, unallocatedRefunds: 0, truncated: false, ...over });
  const totals = (rows) => m.totalsOf(rows.map(m.rowOf));
  assert.deepEqual(m.qualityNotes(p(), totals([row()])), []);
  const notes = m.qualityNotes(p({ unallocatedRefunds: 1, truncated: true }), totals([row({ netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' }), row({ productId: 'q', mixedCurrencies: true })]));
  assert.equal(notes.length, 4);
  assert.match(notes[0], /1 product has units with no cost/);
  assert.match(notes[1], /1 product has orders in more than one currency/);
  assert.match(notes[2], /1 refund carries money but no product lines/);
  assert.match(notes[3], /more orders than this view reads/);
});

test('rows keep their own currency; totals are shown only when every row shares one', () => {
  const rows = (...cs) => cs.map((c, i) => m.rowOf(row({ productId: `p${i}`, currency: c }), i));
  assert.equal(m.rowOf(row({ currency: 'USD' }), 0).currency, 'USD');
  assert.equal(m.rowOf(row(), 0).currency, null);
  assert.equal(m.sharedCurrency(rows('EGP', 'EGP'), 'EGP'), 'EGP');
  assert.equal(m.sharedCurrency(rows(undefined, 'EGP'), 'EGP'), 'EGP');
  assert.equal(m.sharedCurrency(rows('EGP', 'USD'), 'EGP'), null);
  assert.equal(m.sharedCurrency([], 'EGP'), 'EGP');
  const split = m.totalsOf(rows('EGP', 'USD'), 'EGP');
  assert.deepEqual([split.revenue, split.cogs, split.contribution].map((a) => a.kind), ['unknown', 'unknown', 'unknown']);
  assert.equal(split.otherCurrencies, true);
  assert.equal(m.totalsOf(rows('EGP', 'EGP'), 'EGP').revenue.value, 2000);
  assert.match(m.qualityNotes({ unallocatedRefunds: 0, truncated: false }, split).join(' '), /more than one currency, so totals are not shown/);
});

test('the server\'s totals are used as they are, and an older server\'s are added from the rows', () => {
  const rows = [m.rowOf(row(), 0)];
  const t = { netRevenue: null, netRevenueKnownSubtotal: 900, unknownRevenueLines: 3, netCogs: 400, netCogsKnownSubtotal: 400, unknownCostLines: 0, currency: 'EGP', mixedCurrencies: false };
  const totals = m.totalsFor({ totals: t }, rows, 'EGP');
  assert.deepEqual([totals.revenue, totals.cogs, totals.contribution], [{ kind: 'partial', value: 900 }, { kind: 'known', value: 400 }, { kind: 'unknown' }]);
  assert.match(m.contributionHint(totals), /^3 order lines could not be read/);
  assert.deepEqual(m.totalsFor({}, rows, 'EGP').revenue, { kind: 'known', value: 1000 });
  const mixed = m.totalsFor({ totals: { ...t, netRevenue: null, netRevenueKnownSubtotal: null, netCogs: null, netCogsKnownSubtotal: null, currency: null, unknownRevenueLines: 0, mixedCurrencies: true } }, rows, 'EGP');
  assert.deepEqual([mixed.revenue.kind, mixed.otherCurrencies], ['unknown', true]);
  assert.match(m.contributionHint(mixed), /more than one currency/);
});

test('one product sold in two currencies: every total says currencies, never unread lines, and the product is still counted as left out', () => {
  const t = { netRevenue: null, netRevenueKnownSubtotal: null, unknownRevenueLines: 0, netCogs: null, netCogsKnownSubtotal: null, unknownCostLines: 0, currency: null, mixedCurrencies: true };
  const totals = m.totalsFor({ totals: t }, [m.rowOf(row({ mixedCurrencies: true, netRevenue: null, netCogs: null }), 0), m.rowOf(row(), 1)], 'EGP');
  for (const hint of [m.contributionHint(totals), m.revenueHint(totals), m.cogsHint(totals, 2)]) assert.equal(hint, 'Products are in more than one currency');
  const notes = m.qualityNotes({ unallocatedRefunds: 0, truncated: false }, totals);
  assert.ok(notes.some((n) => /^1 product has orders in more than one currency/.test(n)), notes.join(' | '));
  assert.ok(!notes.some((n) => /order lines/.test(n)));
});

test('contribution waits for unread sales first, then for a missing cost', () => {
  const why = (over) => m.contributionReason(m.rowOf(row(over), 0));
  const noSales = { netRevenue: null, netRevenueKnownSubtotal: 0, revenueStatus: 'INCOMPLETE' }, noCost = { netCogs: null, netCogsKnownSubtotal: 0, cogsStatus: 'INCOMPLETE' };
  assert.deepEqual([why({}), why(noSales), why(noCost), why({ ...noSales, ...noCost }), why({ ...noCost, mixedCurrencies: true })], [null, 'UNREADABLE_LINES', 'MISSING_COST', 'UNREADABLE_LINES', null]);
});
