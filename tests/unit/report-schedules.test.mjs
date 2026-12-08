import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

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
const calls = [], sent = [];
const api = (path, init) => { calls.push({ path, init }); return Promise.resolve({}); };
const sendRequest = (path, init, token) => { sent.push({ path, init, token }); return Promise.resolve({ unsubscribed: true }); };
const a = load('src/modules/reports/report-schedules.api.ts', { '@/shared/lib/api': { api }, '@/shared/lib/api-core': { sendRequest } });
const m = load('src/modules/reports/report-schedules.model.ts', {});

test('schedule calls use the documented routes and methods', async () => {
  await a.listSchedules('s1'); await a.createSchedule('s1', { x: 1 }); await a.updateSchedule('s1', 'a/b', { enabled: false }); await a.deleteSchedule('s1', 'i1'); await a.runScheduleNow('s1', 'i1'); await a.listDeliveries('s1', 'i1');
  assert.deepEqual(calls.map((c) => [c.init?.method ?? 'GET', c.path]), [
    ['GET', '/v1/stores/s1/report-schedules'], ['POST', '/v1/stores/s1/report-schedules'], ['PATCH', '/v1/stores/s1/report-schedules/a%2Fb'],
    ['DELETE', '/v1/stores/s1/report-schedules/i1'], ['POST', '/v1/stores/s1/report-schedules/i1/run'], ['GET', '/v1/stores/s1/report-schedules/i1/deliveries?limit=25'],
  ]);
  assert.deepEqual(JSON.parse(calls[2].init.body), { enabled: false });
});

test('unsubscribing is a POST with no sign-in', async () => {
  assert.deepEqual(await a.unsubscribeFromReports('t/1'), { unsubscribed: true });
  assert.equal(sent[0].path, '/v1/public/report-schedules/unsubscribe/t%2F1');
  assert.equal(sent[0].init.method, 'POST');
  assert.equal(sent[0].token, null);
});

test('server errors become plain sentences, keeping the server reason when it gives one', () => {
  assert.equal(a.scheduleErrorText({ status: 403 }), 'Only owners and admins can change scheduled reports.');
  assert.equal(a.scheduleErrorText({ code: 'REPORT_SCHEDULE_INVALID', message: 'Use HH:MM' }), 'Use HH:MM');
  assert.match(a.scheduleErrorText({ code: 'REPORT_SCHEDULE_LIMIT' }), /most/);
  assert.match(a.scheduleErrorText({ status: 429 }), /Too many/);
  assert.equal(a.scheduleErrorText(null), 'Something went wrong. Try again.');
});

test('when text and results never invent a value', () => {
  assert.equal(m.whenText({ frequency: 'DAILY', weekday: null, dayOfMonth: null, sendTime: '08:00' }), 'Every day at 08:00');
  assert.equal(m.whenText({ frequency: 'WEEKLY', weekday: 7, dayOfMonth: null, sendTime: '08:00' }), 'Every Sunday at 08:00');
  assert.match(m.whenText({ frequency: 'WEEKLY', weekday: null, dayOfMonth: null, sendTime: '08:00' }), /Unknown/);
  assert.match(m.whenText({ frequency: 'MONTHLY', weekday: null, dayOfMonth: 31, sendTime: '09:00' }), /last day of shorter months/);
  assert.equal(m.resultView(null, null).text, 'Not sent yet');
  assert.deepEqual([m.resultView('FAILED', 'why').tone, m.resultView('FAILED', 'why').detail], ['danger', 'why']);
  assert.equal(m.resultView('FAILED', null).detail, 'The reason was not recorded.');
  assert.equal(m.resultView('SENT_PARTIAL', null).text, 'Partial');
  assert.equal(m.resultView('SKIPPED_BLOCKED', 'r').text, 'Skipped: not enough data');
  assert.equal(m.resultView('SENT', null).detail, null);
});

test('typed addresses are split, lower-cased and de-duplicated, and bad ones are named', () => {
  assert.deepEqual(m.parseEmails('A@x.co, a@x.co;b@y.org\nnope'), { emails: ['a@x.co', 'b@y.org'], invalid: ['nope'] });
  assert.deepEqual(m.parseEmails('  '), { emails: [], invalid: [] });
});

test('the form needs a time, valid addresses, at most ten, and someone to send to', () => {
  const f = { ...m.emptyForm(), emailsText: 'a@x.co' };
  assert.equal(m.validateForm(f), null);
  assert.match(m.validateForm({ ...f, sendTime: '' }), /send time/);
  assert.match(m.validateForm({ ...f, emailsText: 'bad' }), /bad/);
  assert.match(m.validateForm({ ...f, emailsText: '' }), /at least one person/);
  assert.equal(m.validateForm({ ...f, emailsText: '', memberUserIds: ['u1'] }), null);
  assert.match(m.validateForm({ ...f, emailsText: Array.from({ length: 11 }, (_, i) => `a${i}@x.co`).join(' ') }), /At most 10/);
});

test('the body keeps only the day field that belongs to the frequency', () => {
  const f = { ...m.emptyForm(), emailsText: 'a@x.co', weekday: 3, dayOfMonth: 15 };
  assert.deepEqual(m.inputOf({ ...f, frequency: 'WEEKLY' }), { reportType: 'WEEKLY_BUSINESS_REVIEW', frequency: 'WEEKLY', weekday: 3, dayOfMonth: null, sendTime: '08:00', format: 'EMAIL_PDF', memberUserIds: [], externalEmails: ['a@x.co'] });
  assert.deepEqual([m.inputOf({ ...f, frequency: 'MONTHLY' }).weekday, m.inputOf({ ...f, frequency: 'MONTHLY' }).dayOfMonth], [null, 15]);
  assert.deepEqual([m.inputOf({ ...f, frequency: 'DAILY' }).weekday, m.inputOf({ ...f, frequency: 'DAILY' }).dayOfMonth], [null, null]);
});

test('recipients read as names with their address, and unsubscribed ones say so', () => {
  assert.equal(m.recipientLabel({ kind: 'MEMBER', name: 'Mona', email: 'm@x.co', unsubscribed: false }), 'Mona (m@x.co)');
  assert.equal(m.recipientLabel({ kind: 'EXTERNAL', name: null, email: 'o@x.co', unsubscribed: true }), 'o@x.co · unsubscribed');
  assert.equal(m.recipientLabel({ kind: 'EXTERNAL', name: null, email: null, unsubscribed: false }), 'Unknown recipient');
  assert.equal(m.recipientSummary([]), 'No recipients');
  assert.equal(m.recipientSummary([{ kind: 'MEMBER' }, { kind: 'EXTERNAL' }, { kind: 'EXTERNAL' }]), '1 member, 2 outside addresses');
  assert.equal(m.attemptsText(1), '1 attempt'); assert.equal(m.attemptsText(5), '5 attempts');
});
