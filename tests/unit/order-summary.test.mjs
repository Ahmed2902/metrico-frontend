import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = {};
const compile = (p) => {
  if (cache[p]) return cache[p];
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => {
    if (id === './order-detail.model') return compile('src/modules/orders/order-detail.model.ts');
    if (id === '@/shared/lib/money-access') return { guardMoney: (f) => f };
    throw new Error('unexpected import ' + id);
  }, m, m.exports);
  return (cache[p] = m.exports);
};
const m = compile('src/modules/orders/order-summary.model.ts');
const ok = (data) => ({ state: 'AVAILABLE', data });
const down = (reason) => ({ state: 'UNAVAILABLE', code: 'X', reason });
const base = (over = {}) => ({
  order: { currencyCode: 'EGP', shopifyCreatedAt: '2026-12-01T10:00:00Z', processedAt: null, cancelledAt: null, cancelReason: null, currentShippingAmount: '50', lineItems: [{ discountedTotal: '540' }, { discountedTotal: '300' }], refunds: [] },
  costs: ok({ totals: { cogs: { status: 'KNOWN', total: 300 }, otherByCategory: { OTHER: 12 } } }),
  shipping: ok({ cost: 40, reason: null }), paymentFees: ok({ total: 25 }), courier: ok({ shipments: [] }), ...over,
});

test('contribution adds the known parts: sales and shipping paid in, goods, shipping, fees and other costs out', () => {
  const c = m.contributionOf(base());
  assert.equal(c.contribution, 840 + 50 - 300 - 40 - 25 - 12);
  assert.deepEqual(c.missing, []);
  const withRefund = m.contributionOf(base({ order: { ...base().order, refunds: [{ lineItems: [{ subtotal: '270' }] }] } }));
  assert.equal(withRefund.contribution, 513 - 270);
});

test('no refunds is a known 0; a refund line with no amount makes the contribution Unknown', () => {
  assert.equal(m.contributionOf(base()).parts.find((p) => p.key === 'refunds').amount, 0);
  const c = m.contributionOf(base({ order: { ...base().order, refunds: [{ lineItems: [{ subtotal: null }] }] } }));
  assert.equal(c.contribution, null);
  assert.deepEqual(c.missing, ['Refunds']);
});

test('a part that could not be read is named, and nothing is added without it', () => {
  const c = m.contributionOf(base({ costs: down('Costs could not be read'), shipping: ok({ cost: null, reason: 'COURIER_FEE_MISSING' }), paymentFees: ok({ total: null }) }));
  assert.equal(c.contribution, null);
  assert.deepEqual(c.missing, ['Cost of goods', 'Shipping cost', 'Payment fees', 'Other costs']);
  assert.equal(c.parts.find((p) => p.key === 'shipping-cost').why, 'Courier fee missing');
  assert.equal(m.contributionOf(base({ costs: ok({ totals: { cogs: { status: 'INCOMPLETE', total: null }, otherByCategory: {} } }) })).parts.find((p) => p.key === 'cogs').amount, null);
});

test('timeline: oldest first, from Shopify and the courier, and a step with no date is left out', () => {
  const d = base({
    order: { ...base().order, processedAt: '2026-12-01T10:01:00Z', cancelledAt: null, refunds: [{ processedAt: '2026-12-03T10:00:00Z', shopifyCreatedAt: null, lineItems: [{ quantity: 2 }] }] },
    courier: ok({ shipments: [{ status: 'OUT_FOR_DELIVERY', statusOccurredAt: '2026-12-02T10:00:00Z', trackingNumber: 'T1', merchantReference: null }, { status: 'CREATED', statusOccurredAt: null, trackingNumber: 'T1', merchantReference: null }] }),
  });
  const t = m.timelineOf(d);
  assert.deepEqual(t.map((e) => e.label), ['Order placed', 'Payment processed', 'Out for delivery', 'Refund']);
  assert.deepEqual(t.map((e) => e.source), ['Shopify', 'Shopify', 'Courier', 'Shopify']);
  assert.equal(t[3].detail, '2 units');
  assert.equal(m.timelineOf(base({ courier: down('no') })).length, 1);
});

test('the Shopify admin link needs a store handle and an order id, from a gid or a number', () => {
  assert.equal(m.shopifyOrderUrl('stride-test-store.myshopify.com', 'gid://shopify/Order/9876'), 'https://admin.shopify.com/store/stride-test-store/orders/9876');
  assert.equal(m.shopifyOrderUrl('shop.myshopify.com', '123'), 'https://admin.shopify.com/store/shop/orders/123');
  assert.equal(m.shopifyOrderUrl('', 'gid://shopify/Order/1'), null);
  assert.equal(m.shopifyOrderUrl('shop.myshopify.com', null), null);
  assert.equal(m.shopifyOrderUrl('bad handle!.myshopify.com', '1'), null);
});

test('items count at their value after every discount, and one that could not be read makes the contribution Unknown', () => {
  const lines = (...lineItems) => m.contributionOf(base({ order: { ...base().order, lineItems } })).parts.find((p) => p.key === 'items').amount;
  assert.equal(lines({ discountedTotal: '540', netTotal: '486' }, { discountedTotal: '300', netTotal: 270 }), 756);
  assert.equal(lines({ discountedTotal: '540', netTotal: '486' }, { discountedTotal: '300', netTotal: null }), null);
  // An older server does not send it: today's number stays.
  assert.equal(lines({ discountedTotal: '540' }), 540);
});
