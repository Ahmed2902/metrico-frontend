import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path, init) => { calls.push({ path, init }); return path.includes("/top") ? { items: [{ rank: 1, finding: { id: "f", impact: null } }] } : { items: [{ kind: "FINDING", id: "f", impact: null }, { kind: "COURIER_PROMPT", id: "c" }], impact: null }; };
let moneyAccessModule;
function moneyAccess() {
  if (!moneyAccessModule) {
    const mm = { exports: {} };
    new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/lib/money-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
    moneyAccessModule = mm.exports;
  }
  return moneyAccessModule;
}
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const feed = load('src/modules/advisor/advisor-feed.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/advisor/advisor-feed.model.ts', { './advisor-feed.api': feed });

test('feed and status requests use the backend paths, methods and bodies', async () => {
  await feed.getFindingsFeed('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings');
  await feed.getFindingsFeed('s1', { area: 'ADS', status: 'ALL', page: 2, pageSize: 20 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings?area=ADS&status=ALL&page=2&pageSize=20');
  await feed.getFindingDetail('s1', 'fnd_abc');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings/fnd_abc');
  await feed.changeFindingStatus('s1', 'fnd_abc', { status: 'DISMISSED', reason: 'DISAGREE' });
  const c = calls.at(-1);
  assert.equal(c.path, '/v1/stores/s1/findings/fnd_abc/status');
  assert.equal(c.init.method, 'POST');
  assert.deepEqual(JSON.parse(c.init.body), { status: 'DISMISSED', reason: 'DISAGREE' });
  await feed.dismissCourierPrompt('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings/courier-prompt/dismiss');
  assert.equal(calls.at(-1).init.method, 'POST');
});

test('errors are told apart: resolved, gone, forbidden', () => {
  assert.equal(feed.isFindingResolved({ status: 409, code: 'FINDING_RESOLVED' }), true);
  assert.equal(feed.isFindingResolved({ status: 409, code: 'OTHER' }), false);
  assert.equal(feed.isFindingGone({ status: 404 }), true);
  assert.equal(feed.isForbidden({ status: 403 }), true);
});

test('impact is Unknown when the rule could not compute it, never 0', () => {
  assert.deepEqual(model.formatImpact({ amount: null, currency: null, state: 'UNKNOWN' }, 'EGP'), { known: false, text: 'Unknown' });
  assert.deepEqual(model.formatImpact({ amount: 0, currency: 'EGP', state: 'UNKNOWN' }, 'EGP'), { known: false, text: 'Unknown' });
  assert.equal(model.formatImpact({ amount: 1250.4, currency: 'EGP', state: 'KNOWN' }, 'USD').text, 'EGP 1,250');
  assert.equal(model.formatImpact({ amount: 800, currency: null, state: 'PARTIAL' }, 'EGP').text, 'At least EGP 800');
});

test('evidence values: null is Unknown, ratios are percentages, units are spelled out', () => {
  const f = (value, unit, state = 'KNOWN') => model.formatEvidence({ value, unit, state }, 'EGP');
  assert.equal(f(null, 'NUMBER', 'UNKNOWN'), 'Unknown');
  assert.equal(f(12, 'COUNT', 'UNKNOWN'), 'Unknown');
  assert.equal(f(0.123, 'RATIO'), '12.3%');
  assert.equal(f(1234, 'CURRENCY'), 'EGP 1,234');
  assert.equal(f(12.5, 'CURRENCY'), 'EGP 12.50');
  assert.equal(f(4, 'DAYS'), '4 days');
  assert.equal(f(1500, 'COUNT'), '1,500');
  assert.equal(f('Meta', 'TEXT'), 'Meta');
  assert.equal(f(true, 'TEXT'), 'Yes');
  assert.equal(model.formatEvidence({ value: 9, unit: 'CURRENCY', state: 'KNOWN' }, 'EGP', 'USD'), 'USD 9.00');
});

test('status changes: dismiss needs a reason, snooze needs a future date within a year', () => {
  const today = '2026-12-06';
  const now = new Date('2026-12-06T10:00:00Z');
  assert.match(model.buildStatusChange('DISMISSED', { reason: '' }, today, now).error, /why/);
  assert.deepEqual(model.buildStatusChange('DISMISSED', { reason: 'OTHER', note: ' too early ' }, today, now).change, { status: 'DISMISSED', reason: 'OTHER', note: 'too early' });
  assert.match(model.buildStatusChange('DISMISSED', { reason: 'OTHER', note: 'x'.repeat(301) }, today, now).error, /300/);
  assert.match(model.buildStatusChange('SNOOZED', { snoozeUntil: '' }, today, now).error, /date/);
  assert.match(model.buildStatusChange('SNOOZED', { snoozeUntil: '2026-12-06' }, today, now).error, /future/);
  assert.match(model.buildStatusChange('SNOOZED', { snoozeUntil: '2028-01-01' }, today, now).error, /365/);
  assert.deepEqual(model.buildStatusChange('SNOOZED', { snoozeUntil: '2026-12-20' }, today, now).change, { status: 'SNOOZED', snoozedUntil: '2026-12-20T00:00:00.000Z' });
  // Done and New carry no reason or date, even if the form still holds some.
  assert.deepEqual(model.buildStatusChange('DONE', { reason: 'OTHER', snoozeUntil: '2026-12-20' }, today, now).change, { status: 'DONE' });
});

test('history reads as who and what; the system is Metrico; resolved is read only', () => {
  assert.equal(model.describeEvent({ fromStatus: 'DONE', toStatus: 'NEW', reason: null, actorUserId: null }), 'Metrico changed it from Done to New.');
  assert.equal(model.describeEvent({ fromStatus: 'NEW', toStatus: 'DISMISSED', reason: 'DISAGREE', actorUserId: 'u1' }), 'A team member changed it from New to Dismissed (I disagree with the evidence).');
  assert.equal(model.isReadOnly('RESOLVED'), true);
  assert.equal(model.isReadOnly('DONE'), false);
  assert.equal(model.iconSeverity('CRITICAL'), 'high');
});

test('an Unknown contribution says to add costs and shows the coverage when the server sends it', () => {
  const all = [{ key: 'current.contributionBeforeAds', value: null, unit: 'CURRENCY', state: 'UNKNOWN' }, { key: 'current.costCoverage', value: 0.85, unit: 'RATIO', state: 'KNOWN' }];
  assert.match(model.evidenceHint(all[0], all), /Add product costs in Settings → Costs\. 85% of units have a cost\./);
  assert.match(model.evidenceHint(all[0], all.slice(0, 1)), /^Unknown until every unit has a cost\. Add product costs in Settings → Costs\.$/);
  assert.equal(model.evidenceHint({ key: 'current.contributionBeforeAds', value: 120, state: 'KNOWN' }, all), null);
  assert.equal(model.evidenceHint({ key: 'current.spend', value: null, state: 'UNKNOWN' }, all), null);
});

test('a DATE evidence value reads as a date, and a partial slow-moving value says only the known-cost part is valued', () => {
  assert.equal(model.formatEvidence({ value: '2026-12-08', unit: 'DATE', state: 'KNOWN' }, 'EGP'), 'Dec 8, 2026');
  assert.equal(model.formatEvidence({ value: 'MEDIUM', unit: 'TEXT', state: 'KNOWN' }, 'EGP'), 'MEDIUM');
  assert.equal(model.formatEvidence({ value: 'SLOW_MEANS_LONG_COVER', unit: 'TEXT', state: 'KNOWN' }, 'EGP'), 'Slow means long cover');
  assert.equal(model.formatEvidence({ value: null, unit: 'DATE', state: 'UNKNOWN' }, 'EGP'), 'Unknown');
  const all = [{ key: 'slowMovingValue', value: 1200, unit: 'CURRENCY', state: 'PARTIAL' }, { key: 'costCoverage', value: 0.75, unit: 'RATIO', state: 'KNOWN' }];
  assert.match(model.evidenceHint(all[0], all), /Only units with a known cost are valued \(75% of units have a cost\)/);
  assert.equal(model.evidenceHint({ key: 'slowMovingValue', value: 1200, state: 'KNOWN' }, all), null);
});

test('inventory findings link to the forecast, Product x Ads and stock value, and never to lead-time settings', () => {
  const f = (ruleId, subject, codes = []) => ({ ruleId, subject, confidence: { limitations: codes.map((code) => ({ code })) } });
  assert.deepEqual(model.findingLinks(f('inventory_stockout_before_restock', { type: 'VARIANT', id: 'v 1' })).map((l) => l.href), ['/app/business?tab=products&view=inventory&forecast=v%201']);
  assert.equal(model.findingLinks(f('inventory_reorder_now', { type: 'VARIANT', id: 'v1' }))[0].label, 'Open the forecast');
  assert.equal(model.findingLinks(f('inventory_sold_out', { type: 'VARIANT', id: 'v1' }))[0].label, 'Open the forecast');
  assert.equal(model.findingLinks(f('inventory_reorder_now', { type: 'VARIANT', id: null })).length, 0);
  assert.equal(model.findingLinks(f('inventory_ads_on_low_stock', { type: 'PRODUCT', id: 'p1' }))[0].href, '/app/business?tab=products&view=ads');
  assert.equal(model.findingLinks(f('inventory_slow_moving_value', { type: 'STORE', id: null }))[0].href, '/app/business?tab=products&view=inventory#stock-value');
  const withLead = model.findingLinks(f('inventory_reorder_now', { type: 'VARIANT', id: 'v1' }, ['LEAD_TIME_NOT_CONFIRMED']));
  assert.deepEqual(withLead.map((l) => l.label), ['Open the forecast', 'Set the days for stock to arrive']);
  assert.equal(model.findingLinks(f('product_sold_at_loss', { type: 'PRODUCT', id: 'p 1' }))[0].href, '/app/business?tab=products&productId=p%201&productSource=server');
  assert.equal(model.findingLinks(f('money_month_behind_target', { type: 'STORE', id: null }))[0].label, 'Open Money in and out');
  assert.deepEqual(model.findingLinks(f('provider_roas_margin_trap', { type: 'CAMPAIGN', id: 'c1' })), []);
});

test('periods: what a finding looked at and, when it has one, what it compared with', () => {
  const f = (over = {}) => ({ freshness: { observationStart: '2026-11-29', observationEnd: '2026-12-05', comparisonStart: null, comparisonEnd: null, evaluatedAt: 'x', ...over } });
  assert.deepEqual(model.periodLines(f()), [{ label: 'Looked at', text: 'Nov 29, 2026 to Dec 5, 2026' }]);
  assert.deepEqual(model.periodLines(f({ comparisonStart: '2026-11-22', comparisonEnd: '2026-11-28' })).map((l) => l.label), ['Looked at', 'Compared with']);
  assert.equal(model.periodLines(f({ observationEnd: '2026-11-29' }))[0].text, 'Nov 29, 2026');
});

test('sources are listed once each, in the order they appear', () => {
  assert.deepEqual(model.sourceList([{ source: 'B' }, { source: 'A' }, { source: 'B' }, { source: '' }]), ['B', 'A']);
});

test('a figure moved: computed from the two numbers, never from a missing, unknown or 0 earlier value', () => {
  assert.deepEqual(model.evidenceMove({ value: 150, previous: { value: 100, state: 'KNOWN' } }), { text: '+50%', direction: 'up' });
  assert.deepEqual(model.evidenceMove({ value: 60, previous: { value: 100, state: 'KNOWN' } }), { text: '-40%', direction: 'down' });
  assert.equal(model.evidenceMove({ value: 100.2, previous: { value: 100, state: 'KNOWN' } }).direction, 'flat');
  assert.equal(model.evidenceMove({ value: 5, previous: { value: 0, state: 'KNOWN' } }), null);
  assert.equal(model.evidenceMove({ value: 5, previous: { value: null, state: 'UNKNOWN' } }), null);
  assert.equal(model.evidenceMove({ value: 5 }), null);
  assert.equal(model.evidenceMove({ value: null, previous: { value: 5, state: 'KNOWN' } }), null);
  assert.equal(model.evidenceMove({ value: 5, previous: { value: 3, state: 'UNKNOWN' } }), null);
});

test('how it was worked out: the server explanation as sent, else only what the finding itself proves', () => {
  const d = { freshness: { observationStart: '2026-11-29', observationEnd: '2026-12-05', comparisonStart: '2026-11-22', comparisonEnd: '2026-11-28' }, evidence: [{ source: 'Meta' }, { source: 'Shopify orders' }], confidence: { limitations: [{ message: 'Only some spend maps.' }] } };
  const own = model.howWorkedOut({ ...d, explanation: { summary: 'S', steps: ['one'] } });
  assert.deepEqual(own, { summary: 'S', steps: ['one'], fromServer: true });
  const fallback = model.howWorkedOut(d);
  assert.equal(fallback.fromServer, false);
  assert.match(fallback.steps[0], /Looked at Nov 29, 2026 to Dec 5, 2026, compared with Nov 22, 2026 to Nov 28, 2026/);
  assert.match(fallback.steps[1], /Meta, Shopify orders/);
  assert.match(fallback.steps[2], /Only some spend maps\./);
  assert.equal(model.howWorkedOut({ ...d, evidence: [], confidence: { limitations: [] } }).steps.length, 2);
});

test('top recommendations ask for 1 to 10 items on the backend path', async () => {
  await feed.getTopRecommendations('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings/top?limit=5');
  await feed.getTopRecommendations('s1', 99);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings/top?limit=10');
  await feed.getTopRecommendations('s1', 0);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/findings/top?limit=1');
});

test('a finding sent without its impact (a role that may not see money) reads as an unknown impact, not a crash', async () => {
  const none = { amount: null, currency: null, state: 'UNKNOWN', score: 0 };
  const list = await feed.getFindingsFeed('s1');
  assert.deepEqual(list.items[0].impact, none);
  assert.equal('impact' in list.items[1], false);
  assert.deepEqual((await feed.getTopRecommendations('s1')).items[0].finding.impact, none);
  assert.deepEqual((await feed.getFindingDetail('s1', 'f')).impact, none);
});

test('a decision reads as an action and its target; a budget change shows both figures and the move', () => {
  assert.equal(model.decisionHeadline({ action: 'CUT', target: { type: 'CAMPAIGN', id: 'c', name: 'Winter sale' } }), 'Cut: Winter sale');
  assert.equal(model.decisionHeadline({ action: 'FILL_COSTS', target: { type: 'STORE', id: null, name: null } }), 'Fill in costs');
  assert.equal(model.changeText({ metric: 'Daily budget', from: 500, to: 350, percent: -0.3, unit: 'CURRENCY', currency: 'EGP' }, 'USD'), 'Daily budget: EGP 500 to EGP 350 (-30%)');
  assert.equal(model.changeText({ metric: 'Daily budget', from: 120, to: 150, percent: 0.25, unit: 'CURRENCY', currency: null }, 'USD'), 'Daily budget: USD 120 to USD 150 (+25%)');
  assert.equal(model.changeText({ metric: 'Daily budget', from: null, to: null, percent: null, unit: 'CURRENCY', currency: null }, 'USD'), null);
  assert.equal(model.changeText(null, 'USD'), null);
});

test('money at stake: unknown is "Can\'t price this yet" (never 0), partial is "At least", a range shows only when it differs', () => {
  const ms = (o) => ({ low: null, expected: null, high: null, currency: 'EGP', state: 'UNKNOWN', horizonDays: null, basis: null, ...o });
  assert.deepEqual(model.moneyAtStakeText(ms({}), 'USD'), { known: false, text: "Can't price this yet", range: null });
  assert.equal(model.moneyAtStakeText(null, 'USD').text, "Can't price this yet");
  assert.equal(model.moneyAtStakeText(ms({ state: 'UNKNOWN', expected: 0 }), 'USD').known, false);
  assert.deepEqual(model.moneyAtStakeText(ms({ state: 'KNOWN', low: 900, expected: 1200, high: 1500, horizonDays: 7 }), 'USD'), { known: true, text: 'EGP 1,200 over 7 days', range: 'EGP 900 to EGP 1,500' });
  assert.equal(model.moneyAtStakeText(ms({ state: 'PARTIAL', low: 500, expected: 500, high: 500 }), 'USD').text, 'At least EGP 500');
  assert.equal(model.moneyAtStakeText(ms({ state: 'PARTIAL', low: 500, expected: 500, high: 500 }), 'USD').range, null);
});

test('a role that may not see money gets no money at stake and no money change', () => {
  const mm = moneyAccess();
  mm.setMoneyAllowed(false);
  try {
    assert.equal(model.moneyAtStakeText({ low: 1, expected: 2, high: 3, currency: 'EGP', state: 'KNOWN', horizonDays: 7, basis: null }, 'USD'), null);
    assert.equal(model.moneyAtStakeText(null, 'USD'), null);
    assert.equal(model.changeText({ metric: 'Daily budget', from: 500, to: 350, percent: -0.3, unit: 'CURRENCY', currency: 'EGP' }, 'USD'), null);
    assert.equal(model.changeText({ metric: 'Frequency', from: 4, to: 2, percent: -0.5, unit: 'NUMBER', currency: null }, 'USD'), 'Frequency: 4 to 2 (-50%)');
  } finally { mm.setMoneyAllowed(true); }
});

test('a tracking decision names the platform and comes first; held decisions are counted from the evidence', () => {
  const d = (id) => ({ action: 'FIX_TRACKING', target: { type: 'AD_ACCOUNT', id, name: 'Main account' } });
  assert.equal(model.decisionHeadline(d('AD_ACCOUNT:META')), 'Fix tracking first: Meta');
  assert.equal(model.decisionHeadline(d('AD_ACCOUNT:GOOGLE_ADS')), 'Fix tracking first: Google Ads');
  assert.equal(model.decisionHeadline(d('AD_ACCOUNT:TIKTOK')), 'Fix tracking first: TikTok');
  assert.equal(model.decisionHeadline(d('something-else')), 'Fix tracking: Main account');
  assert.equal(model.heldDecisionCount([{ key: 'heldDecisions', value: 3, state: 'KNOWN' }]), 3);
  assert.equal(model.heldDecisionCount([{ key: 'heldDecisions', value: 0, state: 'KNOWN' }]), null);
  assert.equal(model.heldDecisionCount([{ key: 'heldDecisions', value: null, state: 'UNKNOWN' }]), null);
  assert.equal(model.heldDecisionCount([]), null);
});

test('did the advice work: pending shows the review date, inconclusive is not a failure, no outcome shows nothing', () => {
  assert.equal(model.outcomeLine(null), null);
  assert.equal(model.outcomeLine(undefined), null);
  const o = (verdict, over = {}) => ({ verdict, summary: null, doneOn: '2026-12-01', reviewOn: '2026-12-15', windowDays: 14, action: 'CUT', ...over });
  const pending = model.outcomeLine(o('PENDING'));
  assert.equal(pending.label, 'Checking');
  assert.match(pending.text, /on Dec 15/);
  assert.equal(model.outcomeLine(o('WORKED', { summary: 'Spend fell 30% and sales held.' })).text, 'Spend fell 30% and sales held.');
  assert.equal(model.outcomeLine(o('WORKED')).tone, 'success');
  assert.equal(model.outcomeLine(o('DID_NOT_WORK')).tone, 'danger');
  const inc = model.outcomeLine(o('INCONCLUSIVE'));
  assert.equal(inc.label, 'Not enough data to tell');
  assert.equal(inc.tone, 'neutral');
});

test('a change with no suggested figure says where it stands now; units are plain numbers', () => {
  assert.equal(model.changeText({ metric: 'Ad spend on this product', from: 1200, to: null, percent: null, unit: 'CURRENCY', currency: 'EGP' }, 'USD'), 'Ad spend on this product: EGP 1,200 now');
  assert.equal(model.changeText({ metric: 'Units to order', from: 40, to: 120, percent: 2, unit: 'UNITS', currency: null }, 'USD'), 'Units to order: 40 to 120 (+200%)');
  assert.equal(model.changeText({ metric: 'Ad spend', from: null, to: null, percent: null, unit: 'NUMBER', currency: null }, 'USD'), null);
});

test('the 30-day total: a range when the ends differ, one amount when they do not, nothing when none is known', () => {
  const s = (low, expected, high) => model.impactRange({ low, expected, high, currency: 'EGP' });
  assert.equal(s(900.4, 1200, 1500), 'EGP 900 to 1,500');
  assert.equal(s(1200, 1200, 1200), 'EGP 1,200');
  assert.equal(s(null, null, null), null);
});

test('what is left out of the total is said, with a reason this version does not know still counted', () => {
  assert.deepEqual(model.notCountedLines([{ reason: 'TARGET_GAP', count: 1 }, { reason: 'NEW_ONE', count: 2 }, { reason: 'CASH', count: 0 }]), ['1 finding shows how far you are from a target: its causes are findings of their own.', '2 findings are left out.']);
});

test('advice followed: only what there is, and nothing before anything was marked done', () => {
  assert.equal(model.trackRecordText({ done: 0, waiting: 0, worked: 0, didNotWork: 0, unclear: 0 }), null);
  assert.equal(model.trackRecordText({ done: 2, waiting: 0, worked: 1, didNotWork: 0, unclear: 1 }), 'Advice you followed: 1 worked, 1 could not be told.');
});
