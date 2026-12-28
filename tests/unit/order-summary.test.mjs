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
    if (id === '@/modules/profit-and-loss/profit-and-loss.model') return compile('src/modules/profit-and-loss/profit-and-loss.model.ts');
    if (id === '@/modules/expenses/expenses.model' || id === '@/modules/business-performance/ad-freshness.model') return {};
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

const profit = (over = {}, amounts = {}) => ({ currency: 'EGP', returnLoss: 0, row: { orderId: 'o1', date: '2026-12-04', delivery: 'DELIVERED', missing: [], returnNotChecked: false, amounts: { grossSales: 900, discounts: 60, refunds: 270, netSales: 570, productCosts: 300, shippingCharged: 50, shippingCost: 40, paymentFees: 25, otherOrderCosts: 12, profit: 999, ...amounts }, ...over } });

test('the steps are the server\'s amounts in the order of the statement, and nothing is added up here', () => {
  const steps = m.profitSteps(profit());
  assert.deepEqual(steps.map((s) => s.key), ['grossSales', 'discounts', 'refunds', 'netSales', 'productCosts', 'shippingCharged', 'shippingCost', 'paymentFees', 'otherOrderCosts', 'profit']);
  // 243 is what they come to: the page shows what the server says.
  assert.equal(steps.at(-1).amount, 999);
  assert.deepEqual(steps.filter((s) => s.kind === 'total').map((s) => s.label), ['Net sales', 'Profit of the order']);
  assert.deepEqual(steps.filter((s) => s.kind === 'plus').map((s) => s.key), ['grossSales', 'shippingCharged']);
});

test('VAT is a step only when the server sends it, and an Unknown amount stays Unknown', () => {
  assert.equal(m.profitSteps(profit({}, { taxInPrices: 0 }))[3].key, 'taxInPrices');
  const steps = m.profitSteps(profit({ missing: ['PRODUCT_COST'] }, { productCosts: null, profit: null }));
  assert.deepEqual(steps.filter((s) => s.amount === null).map((s) => s.key), ['productCosts', 'profit']);
});

test('what the delivery means is said, and an order on its way is never called a profit already made', () => {
  assert.equal(m.profitLabel(profit({ delivery: 'PENDING' })), 'Profit if it arrives');
  assert.equal(m.profitSteps(profit({ delivery: 'PENDING' })).at(-1).label, 'Profit if it arrives');
  assert.match(m.deliveryNote(profit({ delivery: 'PENDING' }), 'Dec 4'), /counts in no month yet/);
  assert.match(m.deliveryNote(profit({ delivery: 'NOT_DELIVERED' }), 'Dec 4'), /there is no sale\. Only what it cost counts, on Dec 4\./);
  assert.match(m.deliveryNote(profit({ delivery: 'ASSUMED' }), 'Dec 4'), /the sale is assumed/);
  assert.match(m.deliveryNote(profit(), 'Dec 4'), /^The courier delivered this order\./);
});

test('all amounts of an order have the same decimals, and a loss has its sign in front', () => {
  assert.equal(m.profitText(profit())(1200), 'EGP 1,200');
  assert.equal(m.profitText(profit({}, { paymentFees: 25.5 }))(1200), 'EGP 1,200.00');
  assert.equal(m.profitText(profit())(-83), '−EGP 83');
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
