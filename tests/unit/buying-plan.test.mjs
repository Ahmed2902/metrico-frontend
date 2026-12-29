import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const costs = load('src/modules/settings/costs-live.model.ts', { '@/shared/lib/store-time': load('src/shared/lib/store-time.ts'), '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });
const m = load('src/modules/products/buying-plan.model.ts', { '@/modules/settings/costs-live.model': costs, '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });

test('an amount shows two decimals or none', () => {
  assert.deepEqual([743.4, 1008, 0, 3902.85].map((n) => m.money(n, 'EGP')), ['EGP 743.40', 'EGP 1,008', 'EGP 0', 'EGP 3,902.85']);
});

const item = (over) => ({ variantId: 'v1', productId: 'p1', productTitle: 'Linen shirt', variantTitle: 'Small', sku: null, available: 4, incoming: 0, onOrder: 0, unitsPerDay: 2, stockOutDate: '2026-12-25', status: 'REORDER_NOW', orderBy: '2026-12-20', arrivesBy: '2027-01-03', suggestedUnits: 40, unitCost: 100, lineCost: 4000, reason: 'x', ...over });
const terms = (over) => ({ supplierName: 'Nile', depositPercent: 30, balanceDue: 'ON_ARRIVAL', balanceDays: null, ...over });
const purchase = (over) => ({ id: 'a', supplierName: 'Nile', status: 'ORDERED', orderDate: '2026-12-10', expectedArrivalDate: null, receivedDate: null, notes: null, currency: 'EGP', lines: [{ variantId: 'v1', title: 'Linen shirt', units: 5, unitCost: null, lineCost: null }], total: null, payments: [{ id: 'pay', label: 'DEPOSIT', dueDate: '2026-12-01', amount: 500, paidDate: '2026-12-02', fromTerms: true }], createdAt: '', updatedAt: '', ...over });

test('items to order come first, most urgent on top, and only a covered item with nothing to order is calm', () => {
  const r = m.splitItems([item({ variantId: 'ok', status: 'OK', suggestedUnits: 0 }), item({ variantId: 'soon', status: 'REORDER_SOON' }), item({ variantId: 'later', orderBy: null }), item({ variantId: 'now' }), item({ variantId: 'okBuy', status: 'OK', suggestedUnits: 3 })]);
  assert.deepEqual(r.act.map((i) => i.variantId), ['now', 'later', 'soon', 'okBuy']);
  assert.deepEqual(r.calm.map((i) => i.variantId), ['ok']);
});

test('dates and names in words', () => {
  assert.deepEqual(['2026-12-23', '2026-12-24', '2026-12-22', '2026-12-29', '2026-12-13'].map((d) => m.whenText(d, '2026-12-23')), ['today', 'tomorrow', 'yesterday', 'in 6 days', '10 days ago']);
  assert.equal(m.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(m.itemName({ productTitle: 'Tote', variantTitle: 'Default Title' }), 'Tote');
});

test('supplier terms are one plain sentence', () => {
  assert.equal(m.termsSentence(terms({})), 'You pay a 30% deposit when you order and the rest when the stock arrives.');
  assert.equal(m.termsSentence(terms({ balanceDue: 'DAYS_AFTER_ARRIVAL', balanceDays: 1 })), 'You pay a 30% deposit when you order and the rest 1 day after the stock arrives.');
  assert.equal(m.termsSentence(terms({ depositPercent: 0, balanceDue: 'DAYS_AFTER_ARRIVAL', balanceDays: 30 })), 'You pay everything 30 days after the stock arrives.');
  assert.equal(m.termsSentence(terms({ depositPercent: 100 })), 'You pay everything when you order.');
  assert.equal(m.termsSentence(terms({ balanceDue: 'ON_ORDER' })), 'You pay everything when you order.');
});

test('a payment is overdue only when unpaid, dated in the past and not on a cancelled purchase', () => {
  const pay = { id: 'x', label: 'BALANCE', dueDate: '2026-12-22', amount: 1, paidDate: null };
  const state = (p, status = 'ORDERED') => m.paymentState({ ...pay, ...p }, { status }, '2026-12-23');
  assert.equal(state({}), 'OVERDUE');
  assert.equal(state({}, 'RECEIVED'), 'OVERDUE');
  assert.equal(state({}, 'CANCELLED'), 'UNPAID');
  assert.equal(state({ dueDate: '2026-12-23' }), 'UNPAID');
  assert.equal(state({ dueDate: null }), 'UNPAID');
  assert.equal(state({ paidDate: '2026-12-22' }), 'PAID');
  assert.match(m.noDueDateReason({ expectedArrivalDate: null }), /no arrival date/);
  assert.match(m.totalReason(purchase()), /No cost is entered for Linen shirt/);
});

test('a purchase starts from what the plan suggests: only items to order, an unknown cost stays empty, arrival follows the longest lead time', () => {
  const d = m.draftFromGroup({ supplierName: 'Nile', terms: null, orderBy: '2026-12-20', suggestedCost: null, knownCost: 0, unitsWithoutCost: 1, items: [item({}), item({ variantId: 'v2', unitCost: null, arrivesBy: '2027-01-10' }), item({ variantId: 'v3', status: 'OK', suggestedUnits: 0 })] }, '2026-12-23');
  assert.deepEqual(d.lines.map((l) => [l.variantId, l.title, l.units, l.unitCost]), [['v1', 'Linen shirt (Small)', '40', '100'], ['v2', 'Linen shirt (Small)', '40', '']]);
  assert.equal(d.orderDate, '2026-12-23');
  assert.equal(d.expectedArrivalDate, '2027-01-13');
  const { value } = m.checkDraft(d, '2026-12-23');
  assert.equal(value.lines[1].unitCost, null);
  assert.equal('payments' in value, false);
});

test('items to order later are left out of an order placed now, unless nothing is more urgent', () => {
  const later = item({ variantId: 'v4', status: 'OK', orderBy: '2027-01-12', arrivesBy: '2027-01-26', suggestedUnits: 11 });
  const g = (items) => ({ supplierName: 'Nile', terms: null, orderBy: items[0].orderBy, suggestedCost: null, knownCost: 0, unitsWithoutCost: 0, items });
  assert.deepEqual(m.draftFromGroup(g([item({}), later]), '2026-12-23').lines.map((l) => l.variantId), ['v1']);
  assert.deepEqual(m.laterItems(g([item({}), later])).map((i) => i.variantId), ['v4']);
  const only = m.draftFromGroup(g([later]), '2026-12-23');
  assert.deepEqual([only.lines.map((l) => l.variantId), only.orderDate], [['v4'], '2027-01-12']);
  assert.deepEqual(m.laterItems(g([later])), []);
  assert.equal('orderBy' in m.checkDraft(only, '2026-12-23').value.lines[0], false);
});

test('an edit sends payments only when they really changed; the last unpaid one can go, a create cannot be empty', () => {
  const T = '2026-12-23', p = purchase(), d = m.draftFromPurchase(p);
  assert.equal('payments' in m.checkDraft(d, T, p).value, false);
  assert.equal('payments' in m.checkDraft({ ...d, ownPayments: true }, T, p).value, false);
  assert.deepEqual(m.checkDraft({ ...d, ownPayments: true, payments: [{ ...d.payments[0], amount: '600' }] }, T, p).value.payments, [{ id: 'pay', label: 'DEPOSIT', dueDate: '2026-12-01', amount: 600 }]);
  assert.deepEqual(m.checkDraft({ ...d, ownPayments: true, payments: [], nothingToPay: true }, T, p).value.payments, []);
  assert.match(m.checkDraft({ ...d, ownPayments: true, payments: [] }, T).errors[0], /Add a payment/);
});

test('something already ordered cannot have a later order date, and the arrival follows the order date until it is typed over', () => {
  const T = '2026-12-23';
  const d = { ...m.blankDraft(T), orderDate: '2027-01-05', expectedArrivalDate: '2027-01-12', leadDays: 7, lines: [m.chosenLine({ variantId: 'v', productTitle: 'Tote', variantTitle: null, suggestedUnits: 5 })] };
  const o = m.withStatus(d, 'ORDERED', T);
  assert.deepEqual([o.status, o.orderDate, o.expectedArrivalDate], ['ORDERED', T, '2026-12-30']);
  assert.equal(m.withStatus({ ...d, orderDate: '2026-12-10' }, 'ORDERED', T).orderDate, '2026-12-10');
  assert.equal(m.withOrderDate({ ...d, expectedArrivalDate: '2027-02-01' }, T).expectedArrivalDate, '2027-02-01');
  assert.match(m.checkDraft({ ...o, orderDate: '2026-12-24', expectedArrivalDate: '' }, T).errors[0], /must be today or earlier/);
  assert.deepEqual([m.pastDateError('', T), m.pastDateError(T, T), m.pastDateError('2026-12-24', T)], ['Choose a date.', null, 'The date must be today or earlier.']);
});

test('every variant of the plan can be chosen once, planned or not', () => {
  const list = m.planChoices({ suppliers: [{ items: [item({})] }, { items: [item({ variantId: 'v2', productTitle: 'Belt', variantTitle: null })] }], notPlanned: [{ variantId: 'v9', productTitle: 'Gift card', variantTitle: null, reason: 'x' }] });
  assert.deepEqual(list.map((c) => c.variantId), ['v2', 'v9', 'v1']);
  assert.deepEqual([m.chosenLine(list[1]).units, m.chosenLine(list[1]).unitCost, m.chosenLine(list[2]).units], ['', '', '40']);
});

test('units to buy by a later date are not called enough stock', () => {
  assert.equal(m.itemBadge({ status: 'OK', suggestedUnits: 11 }).text, 'Order later');
  assert.equal(m.itemBadge({ status: 'OK', suggestedUnits: 0 }).text, 'Enough stock');
  assert.equal(m.itemBadge({ status: 'REORDER_NOW', suggestedUnits: 0 }).text, 'Order now');
});

test('an edit says there is nothing to pay only when the person said so', () => {
  const none = { id: 'p', supplierName: null, status: 'PLANNED', orderDate: '2026-12-23', expectedArrivalDate: null, notes: null, total: 50, lines: [{ variantId: 'v1', title: 'Shirt', units: 5, unitCost: 10 }], payments: [] };
  const d = m.draftFromPurchase(none), sent = (over) => m.checkDraft({ ...d, ...over }, '2026-12-23', none).value;
  assert.equal('payments' in sent({ notes: 'Call first' }), false);
  assert.equal(sent({ ownPayments: true, payments: [] }), undefined);
  assert.deepEqual(sent({ ownPayments: true, payments: [], nothingToPay: true }).payments, []);
  const some = { ...none, payments: [{ id: 'a', label: 'DEPOSIT', dueDate: '2026-12-23', amount: 15, paidDate: null }] };
  assert.equal('payments' in m.checkDraft({ ...m.draftFromPurchase(some), ownPayments: true }, '2026-12-23', some).value, false);
});

test('no cost at all is said in words, never as a 0 amount', () => {
  assert.equal(m.knownCostText({ knownCost: 0, unitsWithoutCost: 40 }, [item({ unitCost: null })], 'EGP'), 'None of these items has a cost yet.');
  assert.equal(m.knownCostText({ knownCost: 100, unitsWithoutCost: 1 }, [item({}), item({ unitCost: null })], 'EGP'), 'EGP 100 for the items with a cost, 1 unit has no cost.');
});

test('what is wrong is said before anything is sent', () => {
  const line = { ...m.blankLine(), title: 'Box', units: '2.5', unitCost: 'ten' };
  const bad = m.checkDraft({ ...m.blankDraft('2026-12-23'), expectedArrivalDate: '2026-12-01', lines: [line], ownPayments: true, payments: [{ ...m.blankPayment(), amount: '0' }] }, '2026-12-23').errors.join(' ');
  for (const text of [/cannot be before the order date/, /Box: units must be a whole number/, /Box: the unit cost must be a number/, /Payment 1: enter an amount above 0/]) assert.match(bad, text);
  assert.match(m.checkDraft({ ...m.blankDraft('2026-12-23'), lines: [] }, '2026-12-23').errors[0], /at least one item/);
  assert.deepEqual(m.checkTerms({ supplierName: 'Nile', depositPercent: '30', balanceDue: 'ON_ARRIVAL', balanceDays: '9' }).value, terms({}));
  assert.equal(m.checkTerms({ supplierName: 'Nile', depositPercent: '101', balanceDue: 'DAYS_AFTER_ARRIVAL', balanceDays: '' }).errors.length, 2);
});

test('a decimal comma is refused, never read as a bigger number', () => {
  const check = (units, unitCost) => m.checkDraft({ ...m.blankDraft('2026-12-23'), lines: [{ ...m.blankLine(), title: 'Box', units, unitCost }] }, '2026-12-23');
  assert.match(check('1,5', '5').errors.join(' '), /units must be a whole number/);
  assert.match(check('5', '12,50').errors.join(' '), /unit cost must be a number/);
  const ok = check('1,250', '1,250.50').value.lines[0];
  assert.deepEqual([ok.units, ok.unitCost], [1250, 1250.5]);
});

test('a retry answered with the first save is noticed when something was changed in between', () => {
  const sent = { supplierName: 'Nile', status: 'PLANNED', orderDate: '2026-12-23', expectedArrivalDate: null, notes: null, lines: [{ variantId: 'v1', title: 'Shirt', units: 5, unitCost: 10 }] };
  const back = { ...sent, id: 'p', notes: '', currency: 'EGP', total: 50, lines: [{ ...sent.lines[0], lineCost: 50 }], payments: [{ id: 'a', label: 'DEPOSIT', dueDate: '2026-12-23', amount: 15, paidDate: null, fromTerms: true }] };
  assert.equal(m.savedDiffers(sent, back), false);
  // VAT typed after a first try that was saved is noticed too; a VAT that was not sent is not compared.
  assert.equal(m.savedDiffers({ ...sent, vatAmount: 7 }, back), true);
  assert.equal(m.savedDiffers({ ...sent, vatAmount: 7 }, { ...back, vatAmount: 7 }), false);
  assert.equal(m.savedDiffers(sent, { ...back, vatAmount: 7 }), false);
  assert.equal(m.savedDiffers({ ...sent, lines: [{ ...sent.lines[0], units: 6 }] }, back), true);
  assert.equal(m.savedDiffers({ ...sent, payments: [{ label: 'DEPOSIT', dueDate: '2026-12-23', amount: 15 }] }, back), false);
  assert.equal(m.savedDiffers({ ...sent, payments: [{ label: 'DEPOSIT', dueDate: '2026-12-23', amount: 20 }] }, back), true);
});

test('the form says what will happen to the payments', () => {
  const suppliers = [{ supplierName: 'Nile', terms: terms({}), variants: 2 }, { supplierName: 'Delta', terms: null, variants: 1 }];
  const line = (unitCost) => [{ ...m.blankLine(), title: 'Box', units: '1', unitCost }];
  assert.match(m.paymentsNote({ supplierName: 'Nile', lines: line('5') }, suppliers), /added from this supplier's terms/);
  assert.match(m.paymentsNote({ supplierName: 'Nile', lines: line('') }, suppliers), /no unit cost, so the total is not known and no payments/);
  assert.match(m.paymentsNote({ supplierName: 'Delta', lines: line('5') }, suppliers), /No payment terms are set for Delta/);
  assert.match(m.paymentsNote({ supplierName: '', lines: line('5') }, suppliers), /Without a supplier/);
  const nile = { supplierName: 'Nile', lines: line('5') };
  assert.match(m.paymentsNote(nile, null), /^If this supplier has payment terms/);
  assert.match(m.paymentsNote(nile, null, { supplierName: 'Nile', terms: terms({}) }), /30% deposit/);
  assert.match(m.refusedText(new Error('Failed')), /may or may not have been saved/);
  assert.equal(m.refusedText({ status: 409, message: 'Mark it unpaid first.' }), 'Mark it unpaid first.');
  assert.match(m.refusedText({ status: 403, message: 'Forbidden' }), /Only owners and admins/);
});

test('payments of a received purchase: the full list with known ids, and empty only when the person said so', () => {
  const p = purchase({ status: 'RECEIVED', payments: [{ id: 'a', label: 'DEPOSIT', dueDate: '2026-12-10', amount: 15, paidDate: '2026-12-10', fromTerms: true }] });
  const d = m.draftFromPurchase(p), extra = { ...m.blankPayment(), amount: '1,250.50', dueDate: '2027-01-05' };
  assert.deepEqual(m.checkPayments({ ...d, payments: [...d.payments, extra] }, p).value, [{ id: 'a', label: 'DEPOSIT', dueDate: '2026-12-10', amount: 15 }, { label: 'OTHER', dueDate: '2027-01-05', amount: 1250.5 }]);
  assert.deepEqual(m.checkPayments(d, p).errors, ['Nothing has changed yet.']);
  const none = purchase({ status: 'RECEIVED', payments: [] }), e = m.draftFromPurchase(none);
  assert.deepEqual(m.checkPayments(e, none).errors, ['Add a payment, or tick that there is nothing to pay.']);
  assert.deepEqual(m.checkPayments({ ...e, nothingToPay: true }, none).value, []);
  assert.match(m.checkPayments({ ...e, payments: [m.blankPayment()] }, none).errors[0], /amount above 0/);
});

test('the difference the server sends between payments and total is said in words, and never worked out here', () => {
  const gap = (paymentsDifference, payments = [{ amount: 300 }]) => m.gapText({ total: 1000, currency: 'EGP', paymentsDifference, payments });
  assert.equal(gap(200), 'EGP 200 of the total has no payment.');
  assert.equal(gap(-50.5), 'The payments are EGP 50.50 more than the total.');
  // Even when the payments do not add up, no figure from the server means nothing is said. An empty list with a difference is "nothing to pay".
  for (const none of [gap(0), gap(null), gap(undefined), gap(1000, [])]) assert.equal(none, null);
});

test('the costs of an order: only what changed is sent, empty is not said, and a wrong number is named', () => {
  const p = { currency: 'EGP', status: 'RECEIVED', receivedDate: '2026-12-15', freightAmount: 500, customsAmount: null, setsProductCost: false, lines: [{ variantId: 'v1', title: 'Shirt', units: 5, unitCost: null }, { variantId: null, title: 'Tags', units: 1, unitCost: 5 }] };
  const d = m.costsDraft(p);
  assert.deepEqual(d, { freight: '500', customs: '', prices: ['', '5'] });
  assert.deepEqual(m.checkCosts(d, p).errors, ['Nothing has changed yet.']);
  assert.deepEqual(m.checkCosts({ freight: '', customs: '0', prices: ['0', '5.00'] }, p).value, { freightAmount: null, customsAmount: 0, prices: [{ line: 0, unitCost: 0 }] });
  assert.deepEqual(m.checkCosts({ freight: '-1', customs: '', prices: ['x', ''] }, p).errors, ['Freight must be a number. Leave it empty if you do not know it yet.', 'Shirt: the price must be a number. Leave it empty if you do not know it.']);
});

test('what an order does to the profit is said only once it arrived and the server says it', () => {
  const day = (d) => d, l = (unitCost, variantId = 'v1') => ({ variantId, title: 'x', units: 1, unitCost });
  const p = (over) => ({ status: 'RECEIVED', receivedDate: '2026-12-15', freightAmount: null, customsAmount: null, setsProductCost: true, lines: [l(5)], ...over });
  const used = 'Used in your profit since 2026-12-15, averaged with the stock you had left.', add = 'Add the price so your profit can use it.';
  assert.deepEqual(m.profitUse(p({}), day), [used]);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, lines: [l(null)] }), day), [add]);
  assert.deepEqual(m.profitUse(p({ lines: [l(5), l(null)] }), day), [used, add]);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, canSetProductCost: true, lines: [l(null)] }), day), [add]);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, canSetProductCost: false, lines: [l(null)] }), day), []);
  // Boxes without a price matter only when there is freight to share.
  assert.deepEqual(m.profitUse(p({ lines: [l(5), l(null, null)] }), day), [used]);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, freightAmount: 10, lines: [l(5), l(null, null)] }), day), [add]);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, lines: [l(null, null)] }), day), []);
  assert.deepEqual(m.profitUse(p({ setsProductCost: false, status: 'ORDERED', lines: [l(null)] }), day), []);
  assert.deepEqual(m.profitUse(p({ setsProductCost: undefined, lines: [l(null)] }), day), []);
});
