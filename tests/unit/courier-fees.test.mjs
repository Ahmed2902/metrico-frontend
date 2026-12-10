import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = {};
const compile = (p, stubs = {}) => {
  if (cache[p]) return cache[p];
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => {
    if (id in stubs) return stubs[id];
    if (id === '@/shared/lib/store-time') return compile('src/shared/lib/store-time.ts');
    if (id === '@/shared/lib/money-access') return compile('src/shared/lib/money-access.ts');
    if (id === './costs-live.model') return compile('src/modules/settings/costs-live.model.ts');
    throw new Error('unexpected import ' + id);
  }, m, m.exports);
  return (cache[p] = m.exports);
};
const m = compile('src/modules/settings/courier-fees.model.ts');
const TZ = 'Africa/Cairo';
const today = '2026-12-10';
const draft = (over = {}) => ({ defaults: m.blankFees(), regions: [], effective: today, ...over });
const ok = (b) => { assert.equal(b.errors, undefined, JSON.stringify(b.errors)); return b.value; };

test('an empty form is refused: at least one fee is needed, and an empty box is never sent as 0', () => {
  assert.match(m.buildRateCard(draft(), 'EGP', today, TZ).errors.join(' '), /at least one fee/i);
  const v = ok(m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '55' } }), 'EGP', today, TZ));
  assert.equal(v.deliveryFee, 55);
  assert.ok(!('returnFee' in v) && !('codFlat' in v) && !('codPercent' in v));
  assert.equal(v.currencyCode, 'EGP');
});

test('COD is a flat amount or a percent, never both: the form sends only the one chosen', () => {
  const flat = ok(m.buildRateCard(draft({ defaults: { deliveryFee: '50', returnFee: '', codMode: 'flat', cod: '12' } }), 'EGP', today, TZ));
  assert.equal(flat.codFlat, 12);
  assert.ok(!('codPercent' in flat));
  const pct = ok(m.buildRateCard(draft({ defaults: { deliveryFee: '50', returnFee: '', codMode: 'percent', cod: '2.5' } }), 'EGP', today, TZ));
  assert.equal(pct.codPercent, 2.5);
  assert.ok(!('codFlat' in pct));
});

test('amounts must be plain numbers of 0 or more, and a percent is 0 to 100', () => {
  assert.match(m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '-5' } }), 'EGP', today, TZ).errors.join(' '), /delivery fee/);
  assert.match(m.buildRateCard(draft({ defaults: { ...m.blankFees(), returnFee: 'abc' } }), 'EGP', today, TZ).errors.join(' '), /return fee/);
  assert.match(m.buildRateCard(draft({ defaults: { deliveryFee: '10', returnFee: '', codMode: 'percent', cod: '101' } }), 'EGP', today, TZ).errors.join(' '), /cannot be more than 100/);
  assert.equal(ok(m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '0' } }), 'EGP', today, TZ)).deliveryFee, 0);
});

test('a governorate with nothing typed is dropped, one row per governorate, and a region fee left empty is simply not sent', () => {
  const regions = [
    { regionKey: 'EG-C', deliveryFee: '45', returnFee: '', codMode: 'flat', cod: '' },
    { regionKey: 'EG-GZ', ...m.blankFees() },
    { regionKey: 'EG-ASN', deliveryFee: '80', returnFee: '40', codMode: 'percent', cod: '3' },
  ];
  const v = ok(m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '55' }, regions }), 'EGP', today, TZ));
  assert.deepEqual(v.regions, [{ regionKey: 'EG-C', deliveryFee: 45 }, { regionKey: 'EG-ASN', deliveryFee: 80, returnFee: 40, codPercent: 3 }]);
  const dup = m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '55' }, regions: [regions[0], { ...regions[0] }] }), 'EGP', today, TZ);
  assert.match(dup.errors.join(' '), /listed twice/);
});

test('fees for governorates alone are enough, and the date becomes the start of that store day', () => {
  const v = ok(m.buildRateCard(draft({ regions: [{ regionKey: 'EG-C', deliveryFee: '45', returnFee: '', codMode: 'flat', cod: '' }], effective: '2026-12-15' }), 'EGP', today, TZ));
  assert.equal(v.regions.length, 1);
  assert.match(v.effectiveFrom, /^2026-12-1[45]T/);
  assert.match(m.buildRateCard(draft({ defaults: { ...m.blankFees(), deliveryFee: '5' }, effective: '' }), 'EGP', today, TZ).errors.join(' '), /date/);
});

test('the saved card fills the form again, with COD back as flat or percent', () => {
  const card = { current: { id: 'c', currencyCode: 'EGP', effectiveFrom: 'x', effectiveUntil: null, defaults: { deliveryFee: 55, returnFee: 30, codFlat: null, codPercent: 2.5 }, regions: { 'EG-C': { deliveryFee: 45, returnFee: null, codFlat: 10, codPercent: null } } } };
  const d = m.draftOf(card, today);
  assert.deepEqual(d.defaults, { deliveryFee: '55', returnFee: '30', codMode: 'percent', cod: '2.5' });
  assert.deepEqual(d.regions, [{ regionKey: 'EG-C', deliveryFee: '45', returnFee: '', codMode: 'flat', cod: '10' }]);
  assert.deepEqual(m.draftOf(null, today).defaults, m.blankFees());
});

test('a refused save says why in words', () => {
  assert.match(m.saveFailure({ status: 409, code: 'RATE_CARD_VERSION_ORDER' }, '2026-12-01T00:00:00Z'), /start after the current one \(2026-12-01\)/);
  assert.match(m.saveFailure({ status: 403 }), /owners and admins/);
  assert.equal(m.saveFailure({ message: 'Amounts must be 0 or more' }), 'Amounts must be 0 or more');
});

test('flags read as parcel, order, region, expected, charged and difference, and an unknown expected amount is Unknown, not 0', () => {
  const flag = (over = {}) => ({ id: 'f1', type: 'DELIVERY_FEE_ABOVE_RATE', shipmentId: 's1', trackingNumber: 'TRK1', orderId: 'o1', orderName: '#1001', regionKey: 'EG-C', regionName: 'Cairo', currencyCode: 'EGP', expected: 55, charged: 70, difference: 15, at: 'x', message: 'm', ...over });
  const [a, b] = m.flagRows([flag(), flag({ id: 'f2', expected: null, orderName: null, trackingNumber: null, regionName: null, type: 'DUPLICATE_RETURN_CHARGE' })]);
  assert.deepEqual([a.parcel, a.order, a.region, a.type, a.expected, a.charged, a.difference], ['TRK1', '#1001', 'Cairo', 'Delivery fee above your rate', 'EGP 55.00', 'EGP 70.00', '+EGP 15.00']);
  assert.equal(b.expected, 'Unknown');
  assert.equal(b.parcel, 's1');
  assert.equal(b.order, 'No linked order');
  assert.equal(b.region, 'Unknown region');
  assert.equal(b.type, 'Return charged twice');
});

test('totals stay per currency and are never added across currencies', () => {
  const lines = m.currencyTotals({ totals: { flags: 3, byType: {}, byCurrency: [{ currencyCode: 'EGP', flags: 2, overcharged: 40 }, { currencyCode: 'USD', flags: 1, overcharged: 3.5 }] } });
  assert.equal(lines.length, 2);
  assert.match(lines[0].text, /EGP 40\.00 over on 2 parcels/);
  assert.match(lines[1].text, /USD 3\.50 over on 1 parcel$/);
});

test('coverage says what was not checked, so a short list is not read as a clean one', () => {
  const t = m.coverageText({ coverage: { shipmentsRead: 120, checked: 100, notChecked: { noRateCard: 12, currencyUnknown: 3, currencyMismatch: 5 }, truncated: true } });
  assert.match(t[0], /100 of 120 parcels were checked/);
  assert.ok(t.some((x) => /12 could not be checked because no fee is set/.test(x)));
  assert.ok(t.some((x) => /3 could not be checked .* did not say which currency/.test(x)));
  assert.ok(t.some((x) => /5 could not be checked .* another currency/.test(x)));
  assert.ok(t.some((x) => /shorter period/.test(x)));
  assert.equal(m.coverageText({ coverage: { shipmentsRead: 5, checked: 5, notChecked: { noRateCard: 0, currencyUnknown: 0, currencyMismatch: 0 }, truncated: false } }).length, 1);
});
