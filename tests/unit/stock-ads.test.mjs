import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in stubs) return stubs[id]; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
};
const m = load('src/modules/products/stock-ads.model.ts', { './planning.model': { SOURCE_LABEL: { VARIANT: 'Set for this variant', PRODUCT: 'From its product', STORE: 'Store default', NONE: 'Not set' } } });

const item = (variantId, name, f = {}, sources = {}, supplier = 'Nile Co') => ({
  variantId, variant: { title: name, displayName: null, sku: null }, supplier, planningSources: { leadTimeDays: 'PRODUCT', safetyBufferDays: 'STORE', supplierName: 'PRODUCT', ...sources },
  forecast: { state: 'FORECAST', reason: null, status: 'OK', daysOfCover: 10, planning: { leadTimeDays: 14, merchantConfirmed: true }, ...f },
});

test('cover is the least of the variants that have a forecast, and names the variant', () => {
  const c = m.coverOf([item('a', 'Small', { daysOfCover: 12 }), item('b', 'Large', { daysOfCover: 4.5, status: 'REORDER_NOW' })]);
  assert.equal(c.days, 4.5);
  assert.equal(c.text, '4.5 days');
  assert.equal(c.worst, 'Large');
  assert.equal(c.missing, null);
  assert.equal(c.variants.find((v) => v.id === 'b').reorder, 'Reorder now');
  assert.equal(m.coverOf([item('a', 'Only', { daysOfCover: 1 })]).text, '1 day');
  assert.equal(m.coverOf([item('a', 'Only', { daysOfCover: 3 })]).worst, null);
});

test('out of stock is a real zero the forecast states; unknown cover is Unknown with the reason, never 0', () => {
  const out = m.coverOf([item('a', 'Small', { state: 'OUT_OF_STOCK', daysOfCover: null }), item('b', 'Large', { daysOfCover: 9 })]);
  assert.equal(out.days, 0);
  assert.equal(out.text, 'Out of stock now');
  const unknown = m.coverOf([item('a', 'Small', { state: 'NOT_ENOUGH_HISTORY', reason: 'Only 5 days of sales.', daysOfCover: null })]);
  assert.equal(unknown.days, null);
  assert.equal(unknown.text, 'Unknown');
  assert.equal(unknown.missing, 'Only 5 days of sales.');
  assert.match(m.coverOf([item('a', 'Small', { state: 'NO_DEMAND', reason: null, daysOfCover: null })]).missing, /No sales/);
  assert.match(m.coverOf([]).missing, /no variants/);
  assert.equal(m.coverOf([item('a', 'Small', { state: 'NO_DEMAND', reason: null, daysOfCover: null })]).variants[0].cover, 'No sales');
});

test('lead time says where it came from and when it is only a default; none is Unknown, never 0', () => {
  const ok = m.leadTimeOf(item('a', 'S'));
  assert.deepEqual([ok.days, ok.text, ok.source, ok.confirmed, ok.supplier, ok.supplierSource, ok.missing], [14, '14 days', 'From its product', true, 'Nile Co', 'From its product', null]);
  const guess = m.leadTimeOf(item('a', 'S', { planning: { leadTimeDays: 21, merchantConfirmed: false } }, { leadTimeDays: 'STORE' }));
  assert.equal(guess.source, 'Store default');
  assert.match(guess.missing, /21 days is Metrico's starting value.*Type your own days below/);
  const none = m.leadTimeOf(item('a', 'S', { planning: { leadTimeDays: 0, merchantConfirmed: false } }, { leadTimeDays: 'NONE' }));
  assert.equal(none.days, null);
  assert.equal(none.text, 'Unknown');
  assert.match(none.missing, /No lead time is saved/);
  assert.equal(m.leadTimeOf(null).days, null);
  assert.equal(m.leadTimeOf(item('a', 'S', {}, {}, null)).supplier, null);
});

test('an out-of-stock variant sets the advice before one that still has stock', () => {
  assert.equal(m.coverDays(item('a', 'S', { state: 'OUT_OF_STOCK', daysOfCover: null })), 0);
  assert.equal(m.coverDays(item('a', 'S', { state: 'NOT_ENOUGH_HISTORY', daysOfCover: null })), Infinity);
  assert.equal(m.coverDays(item('a', 'S', { daysOfCover: 4 })), 4);
});

test('the order advice says when to order in time, and nothing when the forecast gives none', () => {
  const day = (d) => `day ${d}`;
  assert.deepEqual(m.orderAdvice(item('a', 'S', { status: 'REORDER_NOW', reorderDate: '2026-12-01', stockOutBeforeRestock: true }), day), { label: 'Order now', text: 'The last day to order in time: day 2026-12-01. Stock is expected to run out before a new order could arrive.', tone: 'danger' });
  assert.deepEqual(m.orderAdvice(item('a', 'S', { status: 'OK', reorderDate: null, stockOutBeforeRestock: null }), day), { label: 'Enough stock for now', text: '', tone: 'success' });
  assert.equal(m.orderAdvice(item('a', 'S', { status: null }), day), null);
  assert.equal(m.orderAdvice(null, day), null);
});

const ev = (campaign, type = 'EXACT', provider = 'META') => ({ provider, mappingType: type, campaign });
test('only exact mappings give a product its campaigns, counted by ad; shared and ambiguous never do', () => {
  const d = { mapping: { evidence: [ev({ id: 'c1', name: 'Winter' }), ev({ id: 'c1', name: 'Winter' }), ev({ id: 'c2', name: 'Spring' }), ev({ id: 'c3', name: 'Shared' }, 'SHARED'), ev({ id: 'c4', name: 'Maybe' }, 'AMBIGUOUS'), ev(null)] } };
  const c = m.campaignsOf(d);
  assert.deepEqual(c.map((x) => [x.name, x.ads]), [['Winter', 2], ['Spring', 1]]);
  assert.deepEqual(m.campaignsOf(null), []);
});

test('spend share needs both figures and a mapped total above 0', () => {
  assert.equal(m.spendShare(400, 1000), 0.4);
  assert.equal(m.spendShare(null, 1000), null);
  assert.equal(m.spendShare(400, null), null);
  assert.equal(m.spendShare(400, 0), null);
  assert.equal(m.spendShare(1200, 1000), 1);
});

const f = (id, decision, subject = { type: 'CAMPAIGN', id: 'c' }) => ({ id, decision, subject });
const dec = (type, id) => ({ target: { type, id, name: 'x' }, because: [] });
test('decisions for a product are the open ones that target it or one of its variants', () => {
  const found = m.decisionsFor([f('1', dec('PRODUCT', 'p1')), f('2', dec('VARIANT', 'v1')), f('3', dec('PRODUCT', 'other')), f('4', dec('CAMPAIGN', 'p1')), f('5', null, { type: 'PRODUCT', id: 'p1' }), f('6', dec('PRODUCT', 'p1'), { type: 'PRODUCT', id: 'p1' })], 'p1', ['v1']);
  assert.deepEqual(found.map((x) => x.id), ['1', '2', '6']);
});

test('the stock numbers behind a decision come from the evidence its STOCK reasons point to; unknown reads Unknown', () => {
  const decision = { because: [{ domain: 'STOCK', summary: 's', evidenceKeys: ['coverDays', 'leadTimeDays', 'supplier', 'missing'] }, { domain: 'ADS', summary: 'a', evidenceKeys: ['adSpend'] }] };
  const evidence = [
    { key: 'coverDays', label: 'Days of cover', value: 6, unit: 'DAYS', state: 'KNOWN' },
    { key: 'leadTimeDays', label: 'Lead time', value: null, unit: 'DAYS', state: 'UNKNOWN' },
    { key: 'supplier', label: 'Supplier', value: 'Nile', unit: 'TEXT', state: 'KNOWN' },
    { key: 'adSpend', label: 'Stock of ads', value: 5, unit: 'NUMBER', state: 'KNOWN' },
  ];
  const lines = m.stockLines(decision, evidence, (e) => `${e.value} fmt`);
  assert.deepEqual(lines.map((l) => [l.label, l.text, l.unknown]), [['Days of cover', '6 fmt', false], ['Lead time', 'Unknown', true], ['Supplier', 'Nile fmt', false]]);
  assert.deepEqual(m.stockLines(null, evidence, String), []);
  assert.deepEqual(m.stockLines({ because: [{ domain: 'ADS', summary: 'a', evidenceKeys: ['coverDays'] }] }, evidence, String), []);
});
