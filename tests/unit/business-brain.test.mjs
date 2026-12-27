import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
let reply = {};
const fakeApi = async (path, init) => { calls.push({ path, init }); return reply; };
let moneyAccessModule;
function moneyAccess() {
  if (!moneyAccessModule) {
    const mm = { exports: {} };
    new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/lib/money-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
    moneyAccessModule = mm.exports;
  }
  return moneyAccessModule;
}
let demoOn = false;
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); if (id === '@/shared/lib/demo-guard') return { demoDataOn: () => demoOn }; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const brain = load('src/modules/settings/business-brain.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const form = load('src/modules/settings/brain-form.ts', { './business-brain.api': brain });
const L = brain.DEFAULT_BRAIN_LIMITS;

test('a section that was never saved reads as empty at version 0, and the server limits win over the defaults', async () => {
  reply = { currencyCode: 'EGP', limits: { voice: 900 }, sections: { BRAND_VOICE: { slug: 'brand-voice', value: { voice: 'Warm', tone: '' }, version: 3, updatedAt: '2026-12-01T10:00:00Z', updatedByUserId: 'u1' } } };
  const b = await brain.getBusinessBrain('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/business-brain');
  assert.equal(b.sections['brand-voice'].version, 3);
  assert.equal(b.sections.goals.version, 0);
  assert.deepEqual(b.sections.goals.value, { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: null, monthlyRevenueTarget: null });
  assert.deepEqual(b.sections.rules.value, { items: [] });
  assert.equal(b.limits.voice, 900);
  assert.equal(b.limits.tone, 600);
});

test('saving sends the expected version in a PUT body to the section slug', async () => {
  reply = { changed: true };
  await brain.saveBrainSection('s1', 'ad-policy', { approvedClaims: ['Free returns'], bannedWords: [] }, 4);
  const c = calls.at(-1);
  assert.equal(c.path, '/v1/stores/s1/business-brain/ad-policy');
  assert.equal(c.init.method, 'PUT');
  assert.deepEqual(JSON.parse(c.init.body), { value: { approvedClaims: ['Free returns'], bannedWords: [] }, expectedVersion: 4 });
  await brain.getBrainHistory('s1', 'goals');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/business-brain/goals/history?limit=20');
});

test('errors are told apart: conflict, invalid value, forbidden', () => {
  assert.equal(brain.isVersionConflict({ status: 409, code: 'BRAIN_VERSION_CONFLICT' }), true);
  assert.equal(brain.isVersionConflict({ status: 409, code: 'DEMO_READ_ONLY' }), false);
  assert.equal(brain.isInvalidValue({ status: 400, code: 'BRAIN_INVALID_VALUE' }), true);
  assert.equal(brain.isForbidden({ status: 403 }), true);
  assert.equal(brain.isForbidden(new Error('x')), false);
  assert.equal(brain.canEditBrain('MEMBER'), false);
  assert.equal(brain.canEditBrain('ADMIN'), true);
  assert.equal(brain.canEditBrain(undefined), true);
});

test('goals: empty means no goal (null), never 0; bad numbers are explained', () => {
  const ok = form.buildGoals({ targetMarginPercent: '35', targetCostPerOrder: '', targetRoas: ' 2.5 ', monthlyRevenueTarget: '' });
  assert.deepEqual(ok.value, { targetMarginPercent: 35, targetCostPerOrder: null, targetRoas: 2.5, monthlyRevenueTarget: null });
  // A saved goal with no box on the screen goes back as it came; one with a box follows the box.
  const kept = form.buildGoals({ targetMarginPercent: '35', adFundsWarningDays: '' }, { targetMarginPercent: 20, unfulfilledAfterHours: 48, adFundsWarningDays: 5 }).value;
  assert.deepEqual([kept.targetMarginPercent, kept.unfulfilledAfterHours, kept.adFundsWarningDays], [35, 48, null]);
  const bad = form.buildGoals({ targetMarginPercent: '150', targetCostPerOrder: '-1', targetRoas: 'abc', monthlyRevenueTarget: '' });
  assert.equal(bad.errors.length, 3);
});

test('rules and notes drop blank rows and keep ids; stored author fields are not sent back', () => {
  const r = form.buildTextItems([{ id: 'a', text: ' Never discount ', authorName: 'Sam' }, { text: '  ' }, { text: 'No emojis' }], 'Rule', 300, 50);
  assert.deepEqual(r.value, { items: [{ id: 'a', text: 'Never discount' }, { text: 'No emojis' }] });
  assert.equal(form.buildTextItems([{ text: 'x'.repeat(301) }], 'Rule', 300, 50).errors.length, 1);
});

test('seasons need a real date range; competitors need an http(s) link', () => {
  assert.equal(form.buildSeasons([{ name: 'Ramadan', startDate: '2027-02-18', endDate: '2027-03-19', expectedEffect: 'Gifts up' }], L).value.items.length, 1);
  assert.match(form.buildSeasons([{ name: 'Sale', startDate: '2027-03-19', endDate: '2027-02-18', expectedEffect: '' }], L).errors[0], /end date must not be before/);
  assert.match(form.buildSeasons([{ name: 'Sale', startDate: '2027-02-30', endDate: '2027-03-01', expectedEffect: '' }], L).errors[0], /real start and end date/);
  assert.equal(form.buildSeasons([{ name: '', startDate: '', endDate: '', expectedEffect: '' }], L).value.items.length, 0);
  assert.match(form.buildCompetitors([{ name: 'Rival', website: 'ftp://rival', positioning: 'LOWER', note: '' }], L).errors[0], /http/);
  const c = form.buildCompetitors([{ name: 'Rival', website: ' https://rival.example ', positioning: 'LOWER', note: '' }], L);
  assert.equal(c.value.items[0].website, 'https://rival.example');
});

test('competitor Facebook page, page id and price notes are checked and kept', () => {
  const base = { name: 'Rival', website: '', positioning: 'LOWER', note: '' };
  const ok = form.buildCompetitors([{ ...base, facebookPage: 'https://facebook.com/rival', facebookPageId: '12345', priceNotes: [{ date: '2026-12-01', text: 'Cut to 900' }] }], L);
  assert.equal(ok.errors, undefined);
  assert.equal(ok.value.items[0].facebookPageId, '12345');
  assert.deepEqual(ok.value.items[0].priceNotes, [{ date: '2026-12-01', text: 'Cut to 900' }]);
  assert.ok(form.buildCompetitors([{ ...base, facebookPage: 'https://example.com/x' }], L).errors?.length);
  assert.ok(form.buildCompetitors([{ ...base, facebookPageId: '12' }], L).errors?.length);
  assert.ok(form.buildCompetitors([{ ...base, priceNotes: [{ date: 'soon', text: 'x' }] }], L).errors?.length);
});

test('ad policy splits lines and words, and removes repeated banned words', () => {
  const a = form.buildAdPolicy('Free returns\n\n 30-day guarantee ', 'cheap, Cheap\nmiracle', L);
  assert.deepEqual(a.value, { approvedClaims: ['Free returns', '30-day guarantee'], bannedWords: ['cheap', 'miracle'] });
});

test('personas are checked for emails and phone numbers before anything is sent', () => {
  assert.match(form.buildPersonas([{ name: 'Sara', description: 'Reach her at sara@example.com' }], L).errors[0], /Remove any email address or phone number/);
  assert.match(form.buildPersonas([{ name: 'Buyer', description: 'Call 0100 123 4567' }], L).errors[0], /phone/);
  assert.equal(form.buildPersonas([{ name: 'Gift buyers', description: 'Shop before holidays, 25 to 34' }], L).value.items.length, 1);
});
