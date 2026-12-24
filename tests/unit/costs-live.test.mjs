import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = {};
const compile = (p, stubs) => {
  if (cache[p]) return cache[p];
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => {
    if (id in stubs) return stubs[id];
    if (id === '@/shared/lib/store-time') return compile('src/shared/lib/store-time.ts', {});
    if (id === '@/shared/lib/money-access') return compile('src/shared/lib/money-access.ts', {});
    throw new Error('unexpected import ' + id);
  }, m, m.exports);
  return (cache[p] = m.exports);
};
const m = compile('src/modules/settings/costs-live.model.ts', {});
const TZ = 'Africa/Cairo';
const today = '2026-12-08';
const ok = (b) => { assert.equal(b.errors, undefined, JSON.stringify(b.errors)); return b.value; };

test('an amount is a plain number: an empty box, text and a negative are not 0', () => {
  assert.equal(m.parseAmount('12'), 12);
  assert.equal(m.parseAmount(' 12.50 '), 12.5);
  assert.equal(m.parseAmount('1,200'), 1200);
  assert.equal(m.parseAmount('1,234,567.50'), 1234567.5);
  for (const bad of ['', '   ', 'abc', '-3', '1e3', '٣٠', '12.', '12,50', '1.250,50', '1,5', '12,3456']) assert.equal(m.parseAmount(bad), null, bad);
});

test('a date is the start of that day in the store timezone, not the browser', () => {
  assert.equal(m.startOfDay('2026-12-08', 'Africa/Cairo'), '2026-12-07T22:00:00.000Z');
  assert.equal(m.startOfDay('2026-12-08', 'UTC'), '2026-12-08T00:00:00.000Z');
});

test('override: needs a product and a real cost; a variant scopes it to that variant', () => {
  const draft = { productId: '', variantId: '', cost: '', effective: today, note: '' };
  assert.deepEqual(m.buildOverride(draft, 'EGP', today, TZ).errors.length, 2);
  const product = ok(m.buildOverride({ ...draft, productId: 'p1', cost: '40' }, 'EGP', today, TZ));
  assert.deepEqual(product, { scopeType: 'PRODUCT', scopeId: 'p1', amount: 40, currencyCode: 'EGP', effectiveFrom: '2026-12-07T22:00:00.000Z' });
  const variant = ok(m.buildOverride({ ...draft, productId: 'p1', variantId: 'v1', cost: '0', note: ' gift ' }, 'EGP', today, TZ));
  assert.equal(variant.scopeType, 'VARIANT');
  assert.equal(variant.scopeId, 'v1');
  assert.equal(variant.amount, 0);
  assert.equal(variant.note, 'gift');
  assert.match(m.buildOverride({ ...draft, productId: 'p1', cost: '5', effective: '2028-12-08' }, 'EGP', today, TZ).errors[0], /year ahead/);
  assert.match(m.buildOverride({ ...draft, productId: 'p1', cost: '5', effective: '2026-02-30' }, 'EGP', today, TZ).errors[0], /valid date/);
});

test('cost item: a percentage is 0 to 100 and has no currency; a product or variant scope names its target', () => {
  const draft = { ...m.blankItem(today), name: 'Packaging', amount: '5' };
  const flat = ok(m.buildCostItem({ ...draft, basis: 'PER_ORDER', category: 'COGS' }, 'EGP', today, TZ));
  assert.equal(flat.currencyCode, 'EGP');
  assert.equal(flat.scopeType, 'ALL_PRODUCTS');
  assert.equal('scopeId' in flat, false);
  const pct = ok(m.buildCostItem({ ...draft, basis: 'PERCENT_OF_REVENUE', amount: '2.5' }, 'EGP', today, TZ));
  assert.equal(pct.currencyCode, undefined);
  assert.match(m.buildCostItem({ ...draft, basis: 'PERCENT_OF_REVENUE', amount: '101' }, 'EGP', today, TZ).errors[0], /more than 100/);
  assert.match(m.buildCostItem({ ...draft, scopeType: 'PRODUCT' }, 'EGP', today, TZ).errors[0], /Choose the product/);
  assert.match(m.buildCostItem({ ...draft, scopeType: 'VARIANT', productId: 'p1' }, 'EGP', today, TZ).errors[0], /variant/);
  const variant = ok(m.buildCostItem({ ...draft, scopeType: 'VARIANT', productId: 'p1', variantId: 'v1' }, 'EGP', today, TZ));
  assert.equal(variant.scopeId, 'v1');
  assert.equal(m.buildCostItem({ ...draft, name: ' ', amount: '' }, 'EGP', today, TZ).errors.length, 2);
});

test('an item reads with its basis; a percentage has no money', () => {
  assert.equal(m.itemAmountText({ basis: 'PERCENT_OF_REVENUE', amount: 3, currencyCode: null }, 'EGP'), '3% of revenue');
  assert.equal(m.itemAmountText({ basis: 'PER_UNIT', amount: 12.5, currencyCode: 'EGP' }, 'USD'), 'EGP 12.5 per unit');
  assert.equal(m.itemAmountText({ basis: 'PER_ORDER', amount: 8, currencyCode: null }, 'EGP'), 'EGP 8 per order');
});

test('fee rule: an empty fixed fee means none, but an empty percent is an error', () => {
  const rule = ok(m.buildFeeRule({ gatewayName: ' Paymob ', percent: '2.5', fixedAmount: '', effective: today }, 'EGP', today, TZ));
  assert.deepEqual(rule, { gatewayName: 'Paymob', percent: 2.5, fixedAmount: 0, currencyCode: 'EGP', effectiveFrom: '2026-12-07T22:00:00.000Z' });
  assert.equal(m.buildFeeRule({ gatewayName: 'x', percent: '', fixedAmount: '', effective: today }, 'EGP', today, TZ).errors.length, 1);
  assert.match(m.buildFeeRule({ gatewayName: 'x', percent: '120', fixedAmount: '', effective: today }, 'EGP', today, TZ).errors[0], /0 to 100/);
  assert.match(m.buildFeeRule({ gatewayName: 'x', percent: '2', fixedAmount: 'abc', effective: today }, 'EGP', today, TZ).errors[0], /fixed fee/);
  assert.match(m.buildFeeRule({ gatewayName: ' ', percent: '2', fixedAmount: '', effective: today }, 'EGP', today, TZ).errors[0], /Name the payment method/);
});

test('fixed cost and one-off expense', () => {
  assert.deepEqual(ok(m.buildFixedCost({ name: 'Rent', amount: '9000', startMonth: '2026-12', endMonth: '' }, 'EGP')), { name: 'Rent', amount: 9000, currencyCode: 'EGP', startMonth: '2026-12' });
  assert.equal(ok(m.buildFixedCost({ name: 'Rent', amount: '9000', startMonth: '2026-12', endMonth: '2027-06' }, 'EGP')).endMonth, '2027-06');
  assert.match(m.buildFixedCost({ name: 'Rent', amount: '9000', startMonth: '2026-12', endMonth: '2026-06' }, 'EGP').errors[0], /not be before/);
  assert.match(m.buildFixedCost({ name: 'Rent', amount: '9000', startMonth: '2026-13', endMonth: '' }, 'EGP').errors[0], /start month/);
  assert.deepEqual(ok(m.buildOneOff({ name: 'Camera', amount: '15000', date: today }, 'EGP')), { name: 'Camera', amount: 15000, currencyCode: 'EGP', expenseDate: today });
  assert.equal(m.buildOneOff({ name: '', amount: '', date: '2026-02-31' }, 'EGP').errors.length, 3);
  assert.equal(m.monthOf('2026-12-08'), '2026-12');
});

test('shipping source: courier needs Bosta, the others carry no amounts', () => {
  const avail = { COURIER: false, SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true };
  const draft = { source: 'COURIER', mode: 'flat', flat: '', rates: {}, effective: today };
  assert.match(m.buildShippingSetting(draft, avail, 'EGP', today, TZ).errors[0], /Connect Bosta/);
  assert.deepEqual(ok(m.buildShippingSetting({ ...draft, source: 'COURIER' }, { ...avail, COURIER: true }, 'EGP', today, TZ)), { source: 'COURIER', effectiveFrom: '2026-12-07T22:00:00.000Z' });
  assert.deepEqual(ok(m.buildShippingSetting({ ...draft, source: 'SHOPIFY_SHIPPING_CHARGE', flat: '48' }, avail, 'EGP', today, TZ)), { source: 'SHOPIFY_SHIPPING_CHARGE', effectiveFrom: '2026-12-07T22:00:00.000Z' });
});

test('shipping merchant rule: a flat cost, or governorate rates with a cost for the rest', () => {
  const avail = { COURIER: true, SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true };
  const draft = { source: 'MERCHANT_RULE', mode: 'flat', flat: '', rates: {}, effective: today };
  assert.match(m.buildShippingSetting(draft, avail, 'EGP', today, TZ).errors[0], /flat shipping cost/);
  const flat = ok(m.buildShippingSetting({ ...draft, flat: '48' }, avail, 'EGP', today, TZ));
  assert.equal(flat.defaultAmount, 48);
  assert.equal('rates' in flat, false);
  const region = ok(m.buildShippingSetting({ ...draft, mode: 'region', flat: '60', rates: { 'EG-C': '40', 'EG-GZ': '', 'EG-ALX': '50' } }, avail, 'EGP', today, TZ));
  assert.deepEqual(region.rates, [{ regionKey: 'EG-C', amount: 40 }, { regionKey: 'EG-ALX', amount: 50 }]);
  assert.equal(region.defaultAmount, 60);
  assert.match(m.buildShippingSetting({ ...draft, mode: 'region', flat: '60', rates: { 'EG-GZ': 'abc' } }, avail, 'EGP', today, TZ).errors[0], /Giza/);
  assert.match(m.buildShippingSetting({ ...draft, mode: 'region', flat: '60', rates: {} }, avail, 'EGP', today, TZ).errors[0], /at least one governorate/);
  assert.match(m.buildShippingSetting({ ...draft, mode: 'region', flat: '', rates: { 'EG-C': '40' } }, avail, 'EGP', today, TZ).errors[0], /any governorate you do not set/);
});

test('region keys match the server pattern, rates read from a map or a list, and a refusal reads as words', () => {
  for (const r of m.EG_REGIONS) assert.match(r.key, /^[A-Z]{2}-[A-Z0-9]{1,4}$/);
  assert.equal(new Set(m.EG_REGIONS.map((r) => r.key)).size, 27);
  assert.equal(m.regionName('EG-GZ'), 'Giza');
  assert.equal(m.regionName('EG-XX'), 'EG-XX');
  assert.deepEqual(m.ratesOf({ 'EG-C': 40 }), [{ regionKey: 'EG-C', amount: 40 }]);
  assert.deepEqual(m.ratesOf([{ regionKey: 'EG-C', amount: 40 }]), [{ regionKey: 'EG-C', amount: 40 }]);
  assert.deepEqual(m.ratesOf(undefined), []);
  assert.equal(m.failureText({ status: 403, message: 'no' }), 'Only owners and admins can change costs.');
  assert.equal(m.failureText({ status: 400, message: 'Use a region key such as EG-C' }), 'Use a region key such as EG-C');
  assert.equal(m.failureText(null), 'Could not save. Try again.');
});

test('the date note says when it applies', () => {
  assert.match(m.appliesFrom('2027-01-01', today), /keep their old values until then/);
  assert.match(m.appliesFrom('2026-12-01', today), /before that keep the values they were saved with/);
  assert.match(m.appliesFrom('nope', today), /Choose the date/);
});
