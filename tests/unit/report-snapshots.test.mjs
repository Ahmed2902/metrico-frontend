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
const calls = [];
const api = (path, init) => { calls.push({ path, init }); return Promise.resolve({}); };
const sent = [];
const sendRequest = (path, init, token) => { sent.push({ path, init, token }); return Promise.resolve({}); };
const snap = load('src/modules/reports/report-snapshots.api.ts', { '@/shared/lib/api': { api }, '@/shared/lib/api-core': { sendRequest } });
const model = load('src/modules/reports/report-snapshots.model.ts', {});

test('the list asks the server for the type, older versions and the next page', async () => {
  calls.length = 0;
  await snap.listReports('s1', { type: 'MONEY_SUMMARY', includeSuperseded: true, cursor: 'c1' });
  assert.equal(calls[0].path, '/v1/stores/s1/reports?type=MONEY_SUMMARY&includeSuperseded=true&cursor=c1&limit=25');
  await snap.listReports('s1');
  assert.equal(calls[1].path, '/v1/stores/s1/reports?limit=25');
});

test('creating, correcting and reading a report use the documented routes and bodies', async () => {
  calls.length = 0;
  await snap.getReadiness('s1', 'WEEKLY_BUSINESS_REVIEW', '2026-11-23', '2026-11-29');
  await snap.createReport('s1', { type: 'MONEY_SUMMARY', from: '2026-11-23', to: '2026-11-29' });
  await snap.correctReport('s1', 'r/1', 'added costs');
  await snap.getReport('s1', 'r/1');
  assert.equal(calls[0].path, '/v1/stores/s1/reports/readiness?type=WEEKLY_BUSINESS_REVIEW&from=2026-11-23&to=2026-11-29');
  assert.equal(calls[1].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].init.body), { type: 'MONEY_SUMMARY', from: '2026-11-23', to: '2026-11-29' });
  assert.equal(calls[2].path, '/v1/stores/s1/reports/r%2F1/corrections');
  assert.deepEqual(JSON.parse(calls[2].init.body), { reason: 'added costs' });
  assert.equal(calls[3].path, '/v1/stores/s1/reports/r%2F1');
});

test('the public report is read without signing in', async () => {
  sent.length = 0;
  await snap.getPublicReport('tok/1');
  assert.equal(sent[0].path, '/v1/public/reports/tok%2F1');
  assert.equal(sent[0].token, null);
});

test('error helpers read the server codes and nothing else', () => {
  assert.equal(snap.alreadyExistsId({ code: 'REPORT_ALREADY_EXISTS', details: { reportId: 'r2' } }), 'r2');
  assert.equal(snap.alreadyExistsId({ code: 'OTHER', details: { reportId: 'r2' } }), null);
  assert.equal(snap.latestIdOf({ code: 'REPORT_NOT_LATEST', details: { latestReportId: 'r9' } }), 'r9');
  const missing = [{ section: 'x' }];
  assert.deepEqual(snap.blockedMissing({ code: 'REPORT_BLOCKED', details: { missing } }), missing);
  assert.deepEqual(snap.blockedMissing(new Error('x')), []);
  assert.equal(snap.alreadyExistsId(null), null);
});

test('a report period is completed days only, in order, and at most 366 days', () => {
  assert.deepEqual(model.defaultPeriod('2026-12-06'), { from: '2026-11-29', to: '2026-12-05' });
  assert.equal(model.validatePeriod('2026-11-29', '2026-12-05', '2026-12-06'), null);
  assert.match(model.validatePeriod('2026-11-29', '2026-12-06', '2026-12-06'), /completed days only/);
  assert.match(model.validatePeriod('2026-12-03', '2026-12-01', '2026-12-06'), /starts after it ends/);
  assert.match(model.validatePeriod('', '2026-12-01', '2026-12-06'), /Choose a start/);
  assert.match(model.validatePeriod('2025-01-01', '2026-12-05', '2026-12-06'), /366/);
  assert.equal(model.validatePeriod('2025-12-05', '2026-12-05', '2026-12-06'), null);
});

test('a section left out says why and is never treated as present or 0', () => {
  const missing = [{ section: 'courierOutcomes', severity: 'WITHHELD', reason: 'No courier' }, { section: 'dataQuality', severity: 'DISCLOSED', reason: 'Sync is old' }];
  const rows = model.sectionStatus({ commerce: {}, dataQuality: {} }, missing);
  assert.deepEqual(rows.map((r) => [r.name, r.present]), [['commerce', true], ['courierOutcomes', false], ['dataQuality', true]]);
  assert.equal(model.notIncludedReason(missing, 'courierOutcomes'), 'No courier');
  assert.equal(model.notIncludedReason(missing, 'dataQuality'), null);
  assert.equal(model.sectionStatus({ commerce: null }, [])[0].present, false);
});

test('link bodies carry either a number of days or never', () => {
  assert.deepEqual(model.linkBody('r1', 'never'), { reportId: 'r1', neverExpires: true });
  assert.deepEqual(model.linkBody('r1', '30'), { reportId: 'r1', expiresInDays: 30 });
  assert.equal(model.EXPIRY_CHOICES.find((c) => c.value === '30').label, '30 days');
  assert.equal(model.expiryText({ expiresAt: null }), 'Never expires');
  assert.equal(model.expiryText({ expiresAt: '2027-01-01T00:00:00.000Z' }), 'Expires Jan 1, 2027');
  assert.match(model.COPY_ONCE, /only once/);
});

test('versions and periods read as words', () => {
  assert.equal(model.versionText({ version: 1, correctionReason: null }), 'Version 1');
  assert.equal(model.versionText({ version: 2, correctionReason: 'costs added' }), 'Version 2, corrected: costs added');
  assert.equal(model.periodText({ from: '2026-11-23', to: '2026-11-23' }), 'Nov 23, 2026');
  assert.equal(model.periodText({ from: '2026-11-23', to: '2026-11-29' }), 'Nov 23 to 29, 2026');
  assert.equal(model.periodText({ from: '2026-11-01', to: '2026-11-30' }), 'November 2026');
  assert.equal(model.periodText({ from: '2026-11-28', to: '2026-12-04' }), 'Nov 28 to Dec 4, 2026');
  assert.equal(model.periodText({ from: '2026-11-23T00:00:00.000Z', to: '2026-11-29T00:00:00.000Z' }), 'Nov 23 to 29, 2026');
  assert.equal(model.periodText({ from: '2025-12-29', to: '2026-01-04' }), 'Dec 29, 2025 to Jan 4, 2026');
});
