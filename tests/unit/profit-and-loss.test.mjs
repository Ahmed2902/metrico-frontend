import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const access = load('src/shared/lib/money-access.ts');
const cash = load('src/modules/business/cash-forecast.model.ts', { '@/shared/lib/money-access': access });
const x = load('src/modules/profit-and-loss/profit-and-loss.model.ts', { '@/shared/lib/money-access': access, '@/modules/business-performance/ad-freshness.model': load('src/modules/business-performance/ad-freshness.model.ts'), '@/modules/expenses/expenses.model': load('src/modules/expenses/expenses.model.ts', { '@/modules/business/cash-forecast.model': cash }) });
const line = (over) => ({ key: 'k', label: 'K', section: 'SALES', kind: 'LINE', sign: 1, id: null, amount: 10, knownAmount: 10, state: 'KNOWN', previous: 5, change: 5, changePercent: 100, missing: [], hasDetail: true, ...over });

test('an amount: exact, below zero, and never a guess', () => {
  assert.equal(x.amountText(line({ amount: -1200 }), 0), '-1,200');
  assert.equal(x.amountText(line({ amount: 0, knownAmount: 0 }), 0), '0');
  assert.equal(x.amountText(line({ amount: null, knownAmount: 33400, state: 'PARTIAL' }), 0), 'At least 33,400');
  assert.equal(x.amountText(line({ amount: null, knownAmount: 0, state: 'PARTIAL' }), 0), 'Unknown');
  assert.equal(x.amountText(line({ amount: null, knownAmount: 33400, state: 'UNKNOWN' }), 0), 'Unknown');
});
test('a total that is not known never shows its known part', () => {
  assert.equal(x.amountText(line({ kind: 'TOTAL', amount: null, knownAmount: 99999, state: 'PARTIAL' }), 0), 'Unknown');
});
test('cents show on every line as soon as one line has them', () => {
  assert.equal(x.statementDecimals([line(), line({ previous: 1.5 })]), 2);
  assert.equal(x.statementDecimals([line(), line({ amount: null })]), 0);
  assert.equal(x.amount(10, 2), '10.00');
});
test('the month before: none is not the same as unknown', () => {
  assert.equal(x.previousText(line({ previous: 0 }), 0), '0');
  assert.equal(x.previousText(line({ previous: null, previousState: 'NONE' }), 0), 'None');
  assert.equal(x.previousText(line({ previous: null, previousState: 'PARTIAL' }), 0), 'Unknown');
  assert.equal(x.previousText(line({ previous: null }), 0), 'Unknown');
});
test('a change: the server\'s, and a cost that rises is not good', () => {
  assert.deepEqual(x.changeOf(line({}), 0), { text: '+5', percent: '+100%', tone: 'good' });
  assert.deepEqual(x.changeOf(line({ sign: -1 }), 0), { text: '+5', percent: '+100%', tone: 'bad' });
  assert.deepEqual(x.changeOf(line({ sign: -1, change: -3, changePercent: -12.34 }), 0), { text: '-3', percent: '-12.3%', tone: 'good' });
  assert.equal(x.changeOf(line({ kind: 'TOTAL', sign: 0, change: -3, changePercent: null }), 0).tone, 'bad');
  assert.equal(x.changeOf(line({ kind: 'INFO', sign: 0 }), 0).tone, 'same');
  assert.deepEqual(x.changeOf(line({ change: 0, changePercent: 0 }), 0), { text: 'No change', percent: null, tone: 'same' });
  assert.equal(x.changeOf(line({ change: null }), 0), null);
});
test('sections keep the server\'s order, and one the app does not know keeps its lines', () => {
  const s = x.sectionsOf([line({}), line({ section: 'constructor' }), line({ section: 'EXPENSES' }), line({ section: 'x', kind: 'INFO' })]);
  assert.deepEqual(s.map((i) => i.title), ['Sales', null, 'Expenses', 'Outside the profit']);
  const e = [line({ category: 'OPERATIONS' }), line({ category: 'OPERATIONS' }), line({ category: 'OTHER' }), line({ category: null })];
  assert.deepEqual(e.map((_, i) => x.categoryAbove(e, i)), ['Operations', null, 'Other', null]);
});
test('what is missing: counted in words, with a link inside the app only', () => {
  assert.deepEqual(x.missingView({ code: 'PRODUCT_COST', count: 1, fixPath: null }), { code: 'PRODUCT_COST', id: 'PRODUCT_COST ', text: '1 sold unit has no product cost.', short: 'product costs', fix: { label: 'Add product costs', href: '/app/finance?tab=expenses&view=settings' } });
  assert.match(x.missingView({ code: 'PRODUCT_COST', count: null, fixPath: null }).text, /^Some sold units have/);
  assert.equal(x.missingView({ code: 'EXCHANGE_RATE', count: 2, fixPath: '/app/finance?tab=expenses&month=2026-03' }).fix.href, '/app/finance?tab=expenses&month=2026-03');
  assert.equal(x.missingView({ code: 'TOO_MANY_ORDERS', count: null, fixPath: null }).fix, null);
  for (const code of ['NEW_CODE', 'toString']) for (const fixPath of ['https://example.com', '//example.com', '/app//example.com', 'javascript:1']) assert.deepEqual(x.missingView({ code, count: 3, fixPath }), { code, id: `${code} ${fixPath}`, text: 'Something this line needs is missing.', short: 'some details', fix: null });
  assert.equal(x.missingWords([{ code: 'ADS_STOPPED', count: 1, fixPath: null }, { code: 'ADS_OTHER_CURRENCY', count: 1, fixPath: null }, { code: 'PRODUCT_COST', count: 1, fixPath: null }]), 'Missing: ad spend and product costs');
  assert.equal(x.missingWords([]), null);
});
test('notes say what is left out, and skip a code the app does not know', () => {
  assert.deepEqual(x.noteTexts({ notes: [{ code: 'RETURNS_NOT_CONFIRMED', amount: 350.5 }, { code: 'ADS_KNOWN_UP_TO', date: '2026-03-29' }, { code: 'ADS_DISCONNECTED', date: '2026-03-10' }, { code: 'VAT_IN_SALES', amount: 1250.5, count: 12 }, { code: 'VAT_IN_SALES', amount: 900, count: 3, atLeast: true }, { code: 'VAT_IN_SALES', amount: null, count: 1 }, { code: 'NEW' }] }, 'EGP', '2026-03-31'), ['EGP 350.50 of return costs is not confirmed yet, so it is not counted.', 'Ad spend known up to Mar 29.', 'This channel was disconnected. Spend after Mar 10 is not counted.', 'VAT of EGP 1,250.50 is still inside sales and profit, on 12 orders, because your prices include it.', 'VAT of at least EGP 900 is still inside sales and profit, on 3 orders, because your prices include it.', 'VAT is still inside sales and profit, on 1 order, because your prices include it.']);
});
test('months: a whole one by name, a part by its days', () => {
  assert.equal(x.rangeText({ from: '2028-02-01', to: '2028-02-29' }), 'February 2028');
  assert.equal(x.rangeText({ from: '2026-04-01', to: '2026-04-15' }), 'Apr 1 to 15, 2026');
  assert.equal(x.rangeText({ from: '2026-04-01', to: '2026-04-01' }), 'Apr 1, 2026');
  assert.equal(x.ordersText({ counted: 1, cancelled: 2, otherCurrency: 1 }), '1 order counted. Left out: 2 cancelled and 1 in another currency.');
  assert.equal(x.ordersText({ counted: 5, cancelled: 0, otherCurrency: 0, notDelivered: 1 }), '5 orders counted. 1 order was not delivered, so only what it cost counts.');
});

test('returns counted by the setting are said, one or many, and never without a number', () => {
  assert.deepEqual(x.noteTexts({ notes: [{ code: 'RETURNS_BY_SETTING', count: 12 }] }, 'EGP', '2026-03-31'), ['12 returned orders count as back in stock because of your setting, not because anyone checked.']);
  assert.match(x.noteTexts({ notes: [{ code: 'RETURNS_BY_SETTING', count: 1 }] }, 'EGP', '2026-03-31')[0], /^1 returned order counts/);
  assert.deepEqual(x.noteTexts({ notes: [{ code: 'RETURNS_BY_SETTING' }] }, 'EGP', '2026-03-31'), []);
});

test('two channels with the same code read as two, each named and with its own place', () => {
  const meta = x.missingView({ code: 'ADS_STOPPED', count: null, fixPath: '/app/integrations#meta-integration' });
  const tiktok = x.missingView({ code: 'ADS_STOPPED', count: null, fixPath: '/app/integrations#tiktok-integration' });
  assert.notEqual(meta.id, tiktok.id);
  assert.equal(meta.text, 'Meta spend has not been read for several days.');
  assert.equal(tiktok.fix.label, 'Check TikTok');
  assert.equal(x.missingWords([{ code: 'ADS_STOPPED', count: null, fixPath: '/app/integrations#meta-integration' }, { code: 'ADS_STOPPED', count: null, fixPath: '/app/integrations#tiktok-integration' }]), 'Missing: Meta spend and TikTok spend');
  assert.match(x.missingView({ code: 'ADS_OTHER_CURRENCY', count: null, fixPath: '/app/integrations#google-ads-integration' }).text, /Google Ads ad account/);
  assert.match(x.missingView({ code: 'SHIPPING_CHARGE', count: 2, fixPath: null }).text, /shipping amount for 2 orders/);
  assert.match(x.missingView({ code: 'OTHER_COST', count: 1, fixPath: null }).text, /1 order has an extra cost/);
});

test('the closing checklist says which orders were still on their way, and never an amount that is not known', () => {
  const item = (count, amount) => x.itemView({ code: 'PENDING_DELIVERY', count, fixPath: null, amount }, 'EGP', '2026-03-31');
  assert.deepEqual(item(3, 900), { text: '3 orders were still on their way, EGP 900. They count in the month they are delivered.', fix: null });
  assert.equal(item(1).text, '1 order was still on its way. It counts in the month it is delivered.');
});

test('how the sales of several months count follows the basis', () => {
  assert.equal(x.countedText({ assumed: true }), ' Sales are assumed at order creation.');
  assert.equal(x.countedText({ basis: 'DELIVERED', assumed: false }), ' Sales count on the day the courier delivers the order.');
  assert.match(x.countedText({ basis: 'DELIVERED', assumed: true }), /assumed on the day they were placed/);
});

test('spend from before a channel was first read is named, with nothing to fix', () => {
  const view = x.missingView({ code: 'ADS_BEFORE_FIRST_READ', count: null, fixPath: '/app/integrations#tiktok-integration' });
  assert.deepEqual([view.text, view.short, view.fix], ['TikTok spend of the first days was never read by Metrico.', 'TikTok spend', null]);
  assert.equal(x.missingView({ code: 'ADS_BEFORE_FIRST_READ', count: null, fixPath: null }).text, 'Ad spend of the first days was never read by Metrico.');
});

test('a category of expenses is named once, and a note every ad channel has is said once', () => {
  const l = (key, category, kind = 'LINE') => line({ key, category, kind, section: 'EXPENSES' });
  const [s] = x.sectionsOf([l('a', 'OPERATIONS'), l('b', 'OTHER'), l('c', 'OPERATIONS'), l('t', null, 'TOTAL')]);
  assert.deepEqual(s.lines.map((i) => i.key), ['a', 'c', 'b', 't']);
  const note = { code: 'ADS_KNOWN_UP_TO', date: '2026-03-29' };
  assert.equal(x.noteTexts({ notes: [note, note, note] }, 'EGP', '2026-03-31').length, 1);
});
