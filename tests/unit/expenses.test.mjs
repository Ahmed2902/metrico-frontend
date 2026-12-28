import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const cash = load('src/modules/business/cash-forecast.model.ts', { '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });
const x = load('src/modules/expenses/expenses.model.ts', { '@/modules/business/cash-forecast.model': cash });
const TODAY = '2027-01-10', good = { ...x.blankExpense(TODAY, 'EGP'), name: ' Rent ', amount: '5,000', groupId: 'g1' };

test('months: names, steps over a year end, and the last day in a leap year', () => {
  assert.equal(x.addMonths('2026-12', 1), '2027-01');
  assert.equal(x.addMonths('2027-01', -13), '2025-12');
  assert.equal(x.lastDay('2028-02'), '2028-02-29');
  assert.equal(x.monthName('2027-03', TODAY), 'March');
  assert.equal(x.monthName('2026-12', TODAY), 'December 2026');
  assert.equal(x.isMonth('2027-13'), false);
  assert.equal(x.isMonth(null), false);
});

test('an expense: an empty or zero amount and a missing group are asked for, never sent as 0', () => {
  assert.deepEqual(x.buildExpense(good).value, { name: 'Rent', kind: 'EXPENSE', amount: 5000, currencyCode: 'EGP', groupId: 'g1', departmentId: null, paidTo: null, notes: null, repeat: 'MONTHLY', payDay: 10, coversMonth: 'SAME', startDate: TODAY, endDate: null, trackPayments: false });
  for (const amount of ['', '0', '-5', '12,50', '1000000001']) assert.deepEqual(x.buildExpense({ ...good, amount }).errors, [x.AMOUNT_ERROR]);
  assert.equal(x.buildExpense({ ...good, amount: '٥٠٠' }).value.amount, 500);
  assert.deepEqual(x.buildExpense({ ...good, groupId: '' }).errors, ['Choose a group.']);
  assert.equal(x.buildExpense({ ...good, end: '2027-01-09' }).errors.length, 1);
  assert.equal(x.buildExpense({ ...good, first: '2027-02-30' }).errors.length, 1);
});

test('what does not fit the choice is not sent: a loan has no group and no month, one payment has no end, a week has no payment day', () => {
  const loan = x.buildExpense({ ...good, kind: 'CASH_ONLY', covers: 'BEFORE' }).value;
  assert.deepEqual([loan.groupId, loan.coversMonth], [null, 'SAME']);
  const once = x.buildExpense({ ...good, repeat: 'ONCE', covers: 'BEFORE', end: '2020-01-01' }).value;
  assert.deepEqual([once.endDate, once.payDay, once.coversMonth], [null, null, 'SAME']);
  assert.equal(x.buildExpense({ ...good, repeat: 'WEEKLY' }).value.payDay, null);
});

test('a first date on the last day of a short month can mean every last day', () => {
  const d = { ...good, first: '2027-02-28' };
  assert.equal(x.asksLastDay(d), true);
  assert.equal(x.payDayOf(d), 31);
  assert.equal(x.payDayOf({ ...d, lastDayAlways: false }), 28);
  assert.equal(x.asksLastDay({ ...d, first: '2027-01-31' }), false);
  assert.equal(x.payDayOf({ ...d, first: '2027-01-31' }), 31);
  assert.equal(x.asksLastDay({ ...d, repeat: 'WEEKLY' }), false);
});

test('the words of a repeat, of the days it covers and of the last payment', () => {
  const e = (over) => x.repeatText({ repeat: 'MONTHLY', payDay: 28, startDate: '2027-01-13', coversMonth: 'SAME', ...over }, TODAY);
  assert.equal(e(), 'Every month on day 28');
  assert.equal(e({ payDay: 30 }), 'Every month on day 30, or the last day of a shorter month');
  assert.equal(e({ payDay: 31, repeat: 'YEARLY' }), 'Every year on the last day of the month');
  assert.equal(e({ payDay: 1, coversMonth: 'BEFORE' }), 'Every month on day 1, for the month before');
  assert.equal(e({ repeat: 'BIWEEKLY' }), 'Every 2 weeks on Wednesday');
  assert.equal(e({ repeat: 'ONCE' }), 'Once, on Jan 13');
  assert.equal(x.coversText({ from: '2027-01-01', to: '2027-01-31' }, TODAY), 'for January');
  assert.equal(x.coversText({ from: '2027-01-01', to: '2027-12-31' }, TODAY), 'for January to December');
  // A week that ends with the month is not the month.
  assert.equal(x.coversText({ from: '2027-01-25', to: '2027-01-31' }, TODAY), 'for Jan 25 to Jan 31');
  assert.equal(x.coversText({ from: '2027-01-05', to: '2027-01-05' }, TODAY), '');
  assert.equal(x.coversText(null, TODAY), '');
  assert.equal(x.lastPaymentText({ date: '2027-04-01', lastCoveredMonth: '2027-03' }, TODAY), 'Last payment: Apr 1, for March.');
  assert.equal(x.lastPaymentText({ date: '2027-04-01', lastCoveredMonth: null }, TODAY), 'Last payment: Apr 1.');
});

test('an end for the month before falls in the next month', () => {
  assert.equal(x.endDateFor({ coversMonth: 'SAME' }, '2027-03'), '2027-03-31');
  assert.equal(x.endDateFor({ coversMonth: 'BEFORE' }, '2027-03'), '2027-04-30');
});

test('an amount without a rate is said, and a total that leaves it out is never the total', () => {
  assert.equal(x.moneyText({ amount: 100, currency: 'USD', storeAmount: null, reason: 'NO_FX_RATE:USD->EGP' }, 'EGP'), 'USD 100 (no exchange rate yet)');
  assert.equal(x.moneyText({ amount: 100, currency: 'USD', storeAmount: 4850, reason: null }, 'EGP'), 'USD 100 (EGP 4,850)');
  assert.equal(x.sumText({ total: null, knownTotal: 300, notConverted: 1 }, 'EGP'), 'At least EGP 300');
  assert.equal(x.sumText({ total: null, knownTotal: 0, notConverted: 1 }, 'EGP'), 'Unknown');
  assert.equal(x.sumText({ total: 0, knownTotal: 0, notConverted: 0 }, 'EGP'), 'EGP 0');
});

test('removing an expense that came from a higher old cost raises past months', () => {
  assert.equal(x.removalText(9000, 'EGP'), 'EGP 9,000 less cost');
  assert.equal(x.removalText(-1000, 'EGP'), 'EGP 1,000 more cost');
  assert.equal(x.removalText(null, 'EGP'), 'amount not known');
});

test('a late payment of this month is listed once, and a warning this app does not know is not shown as a code', () => {
  const p = (date, status) => ({ expenseId: 'a', periodStart: date, date, status });
  const s = x.sections([p('2026-12-28', 'LATE'), p('2027-01-02', 'LATE')], [p('2027-01-02', 'LATE'), p('2027-01-12', 'DUE_SOON')]);
  assert.deepEqual(s.map((g) => [g.id, g.items.length]), [['LATE', 2], ['DUE_SOON', 1]]);
  assert.deepEqual(x.hintTexts(['SOMETHING_NEW', 'SAME_NAME_EXISTS']), ['You already have an expense with this name.']);
});

test('how to type an amount follows what was said about its VAT', () => {
  const e = (over) => ({ kind: 'EXPENSE', vatPercent: null, ...over });
  assert.equal(x.amountHint(null, true), 'If this has VAT in it, say so below.');
  assert.equal(x.amountHint(e({ vatPercent: 14, vatOnTop: false }), true), 'Enter it with its VAT, as before.');
  assert.equal(x.amountHint(e({ vatPercent: 14, vatOnTop: true }), true), 'Enter it without VAT, as before.');
  assert.equal(x.amountHint(e({}), true), 'If this has VAT in it, say so under VAT, here in this panel.');
  // Nowhere to say it: the only way is to leave it out by hand.
  assert.equal(x.amountHint(null, false), 'If you get VAT back, enter the amount without VAT.');
  assert.equal(x.amountHint(e({ vatPercent: 0 }), true), undefined);
  assert.equal(x.amountHint(e({ kind: 'CASH_ONLY' }), true), undefined);
});

test('a payment shows what leaves the bank; what was typed is named only when VAT comes on top of it', () => {
  const egp = (amount) => ({ amount, currency: 'EGP', storeAmount: amount, reason: null });
  const p = (over) => ({ planned: egp(1000), paid: null, paidAssumed: false, ...over });
  const planned = p({ toPay: egp(1140) }), paid = p({ paid: { ...egp(900), date: '2027-01-02' }, toPay: egp(1026) });
  assert.deepEqual([planned, paid].map((x_) => x.paymentAmount(x_).amount), [1140, 1026]);
  assert.equal(x.vatOnTopText(planned, 'EGP'), 'EGP 1,000 and the VAT on top');
  assert.equal(x.vatOnTopText(paid, 'EGP'), 'EGP 900 and the VAT on top');
  // Nothing on top, and an older server that does not send it.
  assert.equal(x.vatOnTopText(p({ toPay: egp(1000) }), 'EGP'), null);
  assert.equal(x.paymentAmount(p({})).amount, 1000);
  assert.equal(x.paymentAmount(p({ paid: { ...egp(900), date: '2027-01-02' } })).amount, 900);
  assert.equal(x.hasVatOnTop(p({})), false);
});
