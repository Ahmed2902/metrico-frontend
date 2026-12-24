import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const c = load('src/modules/business/cash-forecast.model.ts', { '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });
const stored = { codPayoutDelayDays: 7, cardPayoutDelayDays: null, lowCashLevel: 20000 };

test('a negative amount keeps its minus, and 0 is 0', () => {
  assert.equal(c.cashAmount(-12500, 'EGP'), '-EGP 12,500');
  assert.equal(c.exactAmount(-12500.55, 'EGP'), '-EGP 12,500.55');
  assert.equal(c.plainAmount(-40.5), '-40.5');
  assert.equal(c.plainAmount(0), '0');
});

test('a balance: overdrawn is allowed, empty is not 0, and a date after today is refused', () => {
  const today = '2026-12-23', d = { amount: '-1,250.50', date: today, note: '  ' };
  assert.deepEqual(c.buildBalance(d, today), { value: { amount: -1250.5, asOfDate: today, note: null } });
  assert.deepEqual(c.buildBalance({ ...d, amount: '0', note: ' bank ' }, today).value, { amount: 0, asOfDate: today, note: 'bank' });
  assert.equal(c.parseSigned('\u2212500'), -500);
  for (const amount of ['', ' ', '-', '12a', '1.2.3']) assert.match(c.buildBalance({ ...d, amount }, today).errors[0], /Enter the amount as a number/);
  assert.deepEqual(c.buildBalance({ ...d, date: '2026-12-24' }, today).errors, ['The date cannot be after today.']);
  assert.deepEqual(c.buildBalance({ ...d, date: '' }, today).errors, ['Choose the date of this balance.']);
});

test('settings send only what changed; an emptied box clears with null; 0 is a real value', () => {
  assert.deepEqual(c.settingsChange({}, stored), { errors: [], change: {} });
  assert.deepEqual(c.settingsChange({ codPayoutDelayDays: '7', cardPayoutDelayDays: '0', lowCashLevel: '' }, stored).change, { cardPayoutDelayDays: 0, lowCashLevel: null });
  assert.equal(c.settingsChange({ codPayoutDelayDays: '2.5' }, stored).errors.length, 1);
  assert.equal(c.settingsChange({ lowCashLevel: '-5' }, stored).errors.length, 1);
});

test('the two choices are read from the address and written back, and a wrong value is ignored', () => {
  const p = new URLSearchParams('tab=cash&suggested=1&adSpend=-50');
  assert.deepEqual(c.readScenario(p), { includeSuggested: true, adSpendChange: -50 });
  for (const v of ['201', '-101', 'x', '1.5', '']) assert.equal(c.readScenario(new URLSearchParams({ adSpend: v })).adSpendChange, 0);
  assert.equal(c.writeScenario(p, { includeSuggested: false, adSpendChange: 0 }), 'tab=cash');
  assert.equal(c.writeScenario(p, { includeSuggested: true, adSpendChange: 20 }), 'tab=cash&suggested=1&adSpend=20');
  assert.equal(c.scenarioText({ includeSuggested: true, adSpendChange: -50 }), 'With suggested stock orders, ad spend down 50%');
});

test('the first thing to fill in is the balance while there is none, then what the server lists first', () => {
  const known = { warning: { state: 'UNKNOWN' }, lowest: null };
  const missing = [{ key: 'opening_balance_note', text: 'a', fixPath: null }, { key: 'balance', text: 'b', fixPath: null }];
  assert.equal(c.firstMissing({ ...known, balance: null, missing }).text, 'b');
  assert.equal(c.firstMissing({ ...known, balance: {}, missing }).text, 'a');
  assert.equal(c.firstMissing({ ...known, balance: null, missing: [] }), null);
});

test('a missing item goes to its box by its key; any other link stays in the app', () => {
  const to = (key, fixPath = null) => c.fixTarget({ key, fixPath });
  assert.deepEqual(to('balance', '/app/finance?tab=cash'), { field: 'cash-balance-amount' });
  assert.deepEqual(['cod_payout_delay', 'card_payout_delay', 'low_cash_level'].map((k) => to(k).field), ['cash-codPayoutDelayDays', 'cash-cardPayoutDelayDays', 'cash-lowCashLevel']);
  assert.deepEqual(to('new_key', '/app/finance?tab=cash'), { field: 'cash-setup' });
  assert.deepEqual(to('purchases', '/app/business?tab=products'), { href: '/app/business?tab=products' });
  // The server sends a path only for the costs and integrations pages: we know the way to the others.
  for (const k of ['purchases', 'payment_date', 'purchase_total', 'supplier_terms']) assert.deepEqual(to(k), { href: '/app/business?tab=products&view=buying-plan' });
  assert.deepEqual(to('courier_fee', '/app/finance?tab=costs'), { href: '/app/finance?tab=costs' });
  assert.deepEqual(to('payment_method'), { href: '/app/integrations#shopify-integration' });
  assert.deepEqual(['balance_currency', 'payment_currency_paid'].map((k) => to(k).field), ['cash-balance-amount', 'cash-balance-amount']);
  assert.equal(to('new_key'), null);
  for (const p of [null, 'https://x.test', '//x.test', '/app//x.test']) assert.equal(to('toString', p), null);
});

test('a comma counts only between thousands, and Arabic digits are read', () => {
  for (const [text, n] of [['1,250', 1250], ['1,250,000.5', 1250000.5], ['-12,500', -12500], ['1250.50', 1250.5], ['\u0661\u0662\u0665\u0660\u066b\u0665', 1250.5], ['-\u0661\u066c\u0662\u0665\u0660', -1250]]) assert.equal(c.parseSigned(text), n, text);
  for (const text of ['1250,50', '1.250,50', '1,5', '1,25', '12,3456', ',500', '1,,250', '1,250,5']) assert.equal(c.parseSigned(text), null, text);
  assert.equal(c.settingsChange({ codPayoutDelayDays: '1,5' }, stored).errors.length, 1);
});

test('a write on demo data is refused before any request', async () => {
  const sent = [], a = load('src/modules/business/cash-forecast.api.ts', { '@/shared/lib/api': { api: async (...x) => { sent.push(x); return {}; } } });
  await assert.rejects(a.addCashBalance('s1', { amount: 1, asOfDate: '2026-12-23', note: null }, true), /Demo data cannot be changed/);
  await assert.rejects(a.saveCashSettings('s1', { lowCashLevel: 1 }, true), /Demo data cannot be changed/);
  assert.equal(sent.length, 0);
  await a.saveCashSettings('s1', { lowCashLevel: 1 });
  assert.equal(sent.length, 1);
});

test('weeks, labels and the sales sentence', () => {
  const weeks = [{ from: '2026-12-23', to: '2026-12-26' }, { from: '2026-12-27', to: '2027-01-02' }];
  assert.equal(c.weekText(weeks[1]), 'Dec 27 to Jan 2');
  assert.equal(c.weekIndex(weeks, '2026-12-27'), 1);
  assert.equal(c.weekIndex(weeks, '2026-12-20'), -1);
  assert.equal(c.weekIndex(weeks, null), -1);
  assert.equal(c.paymentLabel('DEPOSIT'), 'Deposit');
  assert.equal(c.paymentLabel('FIRST_HALF'), 'First half');
  assert.equal(c.salesNote([{ key: 'ad_spend_change', text: 'Sales are kept as they are when ad spend changes.' }]), 'Sales are kept as they are when ad spend changes.');
  assert.match(c.salesNote([{ key: 'pace', text: 'Sales and ads follow the last 28 days.' }]), /^Sales stay the same/);
});

test('the axis holds every value, always has a zero line and goes below it when needed', () => {
  for (const values of [[], [0], [90000, 12000], [-4000, 52000], [-300, -20]]) {
    const a = c.axis(values);
    assert.ok(a.ticks.includes(0) || a.ticks.some((t) => t === 0), `${values}`);
    for (const v of values) assert.ok(v >= a.min && v <= a.max);
    assert.ok(a.max > a.min && a.ticks.length <= 8);
  }
});

test('weeks that are worked out but may miss a payment are not certain, and that payment comes first', () => {
  const f = { balance: { amount: 1 }, lowest: { week: '2026-12-23', closing: 5 }, warning: { state: 'UNKNOWN' }, missing: [{ key: 'fixed_costs' }, { key: 'purchase_total' }] };
  assert.deepEqual(c.stateWords(f), { label: 'Not certain', tone: 'warning' });
  assert.equal(c.firstMissing(f).key, 'purchase_total');
  assert.equal(c.stateWords({ ...f, lowest: null }).label, 'Not known yet');
  assert.equal(c.firstMissing({ ...f, lowest: null }).key, 'fixed_costs');
  assert.equal(c.stateWords({ ...f, warning: { state: 'OK' } }).label, 'OK');
});
