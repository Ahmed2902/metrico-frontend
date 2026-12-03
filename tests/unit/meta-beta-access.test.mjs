import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(pathname, mocks = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(pathname, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => (id in mocks ? mocks[id] : require(id)), m, m.exports);
  return m.exports;
}

const { MetaBetaAccessView } = load('src/modules/integrations/components/MetaBetaAccessCard.tsx', {
  '@/modules/session/SessionProvider': { useSession: () => ({}) },
  '@/shared/components/ui/StatePanel': { StatePanel: ({ title, description }) => React.createElement('section', {}, title, description) },
  '@/shared/components/ui/StatusBadge': { StatusBadge: ({ status }) => React.createElement('span', {}, status) },
  '@/shared/hooks/useStoreResource': { useStoreResource: () => ({}) },
  '../meta-beta-access.api': {},
});

const render = (access, canManage = true, error = null) =>
  renderToStaticMarkup(
    React.createElement(MetaBetaAccessView, { access, canManage, busy: false, error, onSubmit() {}, onWithdraw() {}, connectAction: React.createElement('button', {}, 'Connect Meta Ads') }),
  );
const req = (status) => ({ mode: 'manual_beta', canConnect: status === 'ACCEPTED', request: { status, identifierKind: 'EMAIL', message: `msg-${status}`, submittedAt: '', updatedAt: '' } });

test('first visit shows the request form with consent and the manual-invite explanation', () => {
  const html = render({ mode: 'manual_beta', request: null, canConnect: false });
  assert.match(html, /Request Meta Ads beta access/);
  assert.match(html, /by hand/);
  assert.match(html, /does not give access to an ad account/);
  assert.match(html, /type="checkbox"/);
  assert.doesNotMatch(html, /Connect Meta Ads/);
});

test('Pending and Invitation sent hide Connect and offer withdrawal', () => {
  for (const status of ['PENDING', 'INVITATION_SENT']) {
    const html = render(req(status));
    assert.doesNotMatch(html, /Connect Meta Ads/);
    assert.match(html, /Withdraw request/);
    assert.doesNotMatch(html, /Request Meta Ads beta access/);
  }
});

test('Accepted shows Connect only because the backend says so', () => {
  const html = render(req('ACCEPTED'));
  assert.match(html, /Connect Meta Ads/);
  const forged = { ...req('ACCEPTED'), canConnect: false };
  assert.doesNotMatch(render(forged), /Connect Meta Ads/);
});

test('declined, withdrawn and expired never show Connect and show no internal notes', () => {
  for (const status of ['DECLINED_BLOCKED', 'WITHDRAWN', 'EXPIRED']) {
    const html = render(req(status));
    assert.doesNotMatch(html, /Connect Meta Ads/);
  }
  assert.doesNotMatch(render(req('DECLINED_BLOCKED')), /reason|internal/i);
});

test('only Owner or Admin can submit; others are told who can', () => {
  const html = render({ mode: 'manual_beta', request: null, canConnect: false }, false);
  assert.doesNotMatch(html, /Request Meta Ads beta access/);
  assert.match(html, /Owner or Admin/);
});

test('renders nothing in self-serve when the backend does not allow connecting', () => {
  assert.equal(render({ mode: 'self_serve', request: null, canConnect: false }), '');
});

test('self-serve mode still renders the connect action when the backend allows it', () => {
  const html = renderToStaticMarkup(
    React.createElement(MetaBetaAccessView, { access: { mode: 'self_serve', canConnect: true, request: null }, canManage: true, busy: false, error: null, onSubmit() {}, onWithdraw() {}, connectAction: React.createElement('button', {}, 'Connect Meta Ads') }),
  );
  assert.match(html, /Connect Meta Ads/);
  const blocked = renderToStaticMarkup(
    React.createElement(MetaBetaAccessView, { access: { mode: 'self_serve', canConnect: false, request: null }, canManage: true, busy: false, error: null, onSubmit() {}, onWithdraw() {}, connectAction: React.createElement('button', {}, 'Connect Meta Ads') }),
  );
  assert.equal(blocked, '');
});
