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
let demoOn = false;
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); if (id === '@/shared/lib/demo-guard') return { demoDataOn: () => demoOn }; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const calls = [];
const roles = load('src/modules/team/roles.ts');
const api = load('src/modules/team/team.api.ts', { '@/shared/lib/api': { api: (path, init) => { calls.push({ path, init }); return Promise.resolve({}); } } });
const model = load('src/modules/team/team.model.ts', { './roles': roles });

test('roles: the four roles and what each may do, MEMBER is an Analyst, unknown may try', () => {
  assert.equal(roles.normalizeRole('MEMBER'), 'ANALYST');
  assert.equal(roles.normalizeRole('viewer'), 'VIEWER');
  assert.equal(roles.normalizeRole('weird'), null);
  assert.equal(roles.can('VIEWER', 'viewStore'), true);
  assert.equal(roles.can('VIEWER', 'exportData'), false);
  assert.equal(roles.can('ANALYST', 'createReports'), true);
  assert.equal(roles.can('ANALYST', 'shareReports'), false);
  assert.equal(roles.can('ANALYST', 'editCosts'), false);
  assert.equal(roles.can('ADMIN', 'manageTeam'), true);
  assert.equal(roles.can('ADMIN', 'manageAdmins'), false);
  assert.equal(roles.can('OWNER', 'manageSeats'), true);
  assert.equal(roles.can(null, 'editCosts'), true);
  assert.equal(roles.can('mystery', 'editCosts'), true);
});

test('team calls use the documented routes and bodies', async () => {
  await api.getTeam('s1'); await api.listMembers('s1'); await api.inviteMember('s1', { email: 'a@x.co', role: 'VIEWER' });
  await api.resendInvitation('s1', 'i/1'); await api.cancelInvitation('s1', 'i1'); await api.changeMemberRole('s1', 'u1', 'ADMIN');
  await api.removeMember('s1', 'u1'); await api.restoreMember('s1', 'u1'); await api.restoreMember('s1', 'u1', 'VIEWER'); await api.keepSeats('s1', ['u1']);
  assert.deepEqual(calls.map((c) => [c.init?.method ?? 'GET', c.path]), [
    ['GET', '/v1/stores/s1/team'], ['GET', '/v1/stores/s1/members'], ['POST', '/v1/stores/s1/team/invitations'], ['POST', '/v1/stores/s1/team/invitations/i%2F1/resend'],
    ['DELETE', '/v1/stores/s1/team/invitations/i1'], ['PATCH', '/v1/stores/s1/team/members/u1'], ['DELETE', '/v1/stores/s1/team/members/u1'],
    ['POST', '/v1/stores/s1/team/members/u1/restore'], ['POST', '/v1/stores/s1/team/members/u1/restore'], ['POST', '/v1/stores/s1/team/seats'],
  ]);
  assert.deepEqual(JSON.parse(calls[2].init.body), { email: 'a@x.co', role: 'VIEWER' });
  assert.deepEqual(JSON.parse(calls[5].init.body), { role: 'ADMIN' });
  assert.deepEqual(JSON.parse(calls[7].init.body), {});
  assert.deepEqual(JSON.parse(calls[8].init.body), { role: 'VIEWER' });
  assert.deepEqual(JSON.parse(calls[9].init.body), { keepUserIds: ['u1'] });
});

test('error text keeps the server message and falls back to a fixed sentence for known codes', () => {
  assert.equal(api.teamErrorText({ code: 'SEAT_LIMIT_REACHED', message: 'All 3 seats are used.' }), 'All 3 seats are used.');
  assert.match(api.teamErrorText({ code: 'SEAT_LIMIT_REACHED' }), /no free seat/);
  assert.equal(api.teamErrorText({ code: 'OWNER_PROTECTED' }), 'The Shopify account owner cannot be changed or removed.');
  assert.equal(api.teamErrorText({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' }), 'Only owners and admins can change the team.');
  assert.match(api.teamErrorText({ status: 429 }), /Too many/);
});

test('who can change whom: not yourself, not the owner, and only the owner changes an admin', () => {
  const m = (userId, role) => ({ userId, role });
  assert.equal(model.canManageMember('OWNER', 'me', m('u2', 'ADMIN')), true);
  assert.equal(model.canManageMember('ADMIN', 'me', m('u2', 'ADMIN')), false);
  assert.equal(model.canManageMember('ADMIN', 'me', m('u2', 'ANALYST')), true);
  assert.equal(model.canManageMember('OWNER', 'me', m('me', 'OWNER')), false);
  assert.equal(model.canManageMember('ADMIN', 'me', m('o', 'OWNER')), false);
  assert.equal(model.canManageMember('ANALYST', 'me', m('u2', 'VIEWER')), false);
  assert.deepEqual(model.assignableRoles('OWNER'), ['ADMIN', 'ANALYST', 'VIEWER']);
  assert.deepEqual(model.assignableRoles('ADMIN'), ['ANALYST', 'VIEWER']);
  assert.equal(model.canManageInvitation('ADMIN', { role: 'ADMIN' }), false);
  assert.equal(model.canManageInvitation('OWNER', { role: 'ADMIN' }), true);
});

test('invite validation and words never invent a value', () => {
  assert.equal(model.validateInvite('', [], []), 'Enter an email address.');
  assert.equal(model.validateInvite('nope', [], []), 'Enter a valid email address.');
  assert.match(model.validateInvite('A@x.co', [{ email: 'a@x.co' }], []), /already on this store/);
  assert.match(model.validateInvite('a@x.co', [], [{ email: 'A@X.co' }]), /pending invitation/);
  assert.equal(model.validateInvite('a@x.co', [], []), null);
  assert.equal(model.memberName({ name: null, email: null }), 'Unknown person');
  assert.equal(model.memberLine({ name: 'Ann', email: 'a@x.co' }), 'Ann (a@x.co)');
  assert.equal(model.seatsText({ limit: 3, used: 2 }), '2 of 3 seats used');
  assert.equal(model.seatsText({ limit: null, used: 1 }), '1 seat used');
  assert.equal(model.disabledText('SEAT_LIMIT'), 'Removed when the plan was downgraded');
  assert.match(model.inviteDone('a@x.co', false), /did not go out/);
});

test('in the demo store nobody can change anything, and the reason says why', () => {
  try {
    demoOn = true;
    for (const c of ['editCosts', 'editSettings', 'shareReports', 'createReports', 'exportData', 'manageTeam']) assert.equal(roles.can('OWNER', c), false, c);
    assert.equal(roles.can('OWNER', 'viewMoney'), true);
    assert.equal(roles.can('VIEWER', 'viewMoney'), false);
    assert.equal(roles.lockedReason(), 'Demo data cannot be changed.');
  } finally { demoOn = false; }
  assert.equal(roles.can('OWNER', 'editCosts'), true);
  assert.equal(roles.lockedReason(), 'Only owners and admins can change this.');
});
