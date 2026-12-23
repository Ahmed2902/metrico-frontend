import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const { daysText, fundsDetail, fundsFix, needsFunds } = load('src/modules/ads/ad-funds.model.ts', { '@/shared/lib/money-access': load('src/shared/lib/money-access.ts') });
const account = (over) => ({ id: 'a', providerEntityId: '1', provider: 'META', displayLabel: 'Meta', name: 'Main', currency: 'EGP', status: 'OK', limitedBy: 'SPEND_CAP', remaining: 5000, spendCap: 20000, averageDailySpend: 1000, daysLeft: 5, asOf: null, reason: null, ...over });

test('days of ad spend left: each status in words, and an amount not known is never 0', () => {
  assert.equal(daysText(account({})), '5 days');
  assert.equal(daysText(account({ daysLeft: 1 })), '1 day');
  assert.equal(daysText(account({ status: 'LOW', daysLeft: 0.4 })), 'Less than a day');
  assert.equal(daysText(account({ status: 'REACHED', daysLeft: 0, remaining: 0 })), 'Used up');
  assert.equal(daysText(account({ status: 'NO_RECENT_SPEND', daysLeft: null })), 'Not spending');
  assert.equal(daysText(account({ status: 'UNKNOWN', daysLeft: null, remaining: null })), 'Unknown');
});

test('the detail says what is left and how fast it goes, or the reason it is not known', () => {
  assert.equal(fundsDetail(account({})), 'EGP 5,000 left under the spending limit, about EGP 1,000 spent a day');
  assert.equal(fundsDetail(account({ provider: 'TIKTOK', limitedBy: 'BALANCE', remaining: 75.5 })), 'EGP 75.5 left in the balance, about EGP 1,000 spent a day');
  assert.match(fundsDetail(account({ status: 'REACHED', remaining: 0 })), /spending limit of EGP 20,000 is used up/);
  assert.equal(fundsDetail(account({ status: 'UNKNOWN', remaining: null, reason: 'Meta did not say.' })), 'Meta did not say.');
  assert.equal(fundsFix(account({ provider: 'TIKTOK', limitedBy: 'BALANCE' })), 'Top up in TikTok Ads Manager');
  assert.deepEqual(['OK', 'LOW', 'REACHED', 'NO_RECENT_SPEND', 'UNKNOWN'].filter((status) => needsFunds({ status })), ['LOW', 'REACHED']);
});
