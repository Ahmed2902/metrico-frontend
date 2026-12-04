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

const connect = React.createElement('button', {}, 'Connect Meta');
const render = (access, canManage = true, error = null) =>
  renderToStaticMarkup(
    React.createElement(MetaBetaAccessView, { access, canManage, busy: false, error, onSubmit() {}, connectAction: connect }),
  );
const req = (status) => ({ mode: 'manual_beta', canConnect: status === 'ACCEPTED', request: { status, facebookId: '100012345678901', message: `msg-${status}`, submittedAt: '', updatedAt: '' } });

test('first visit asks for a Facebook ID, explains how to find it and needs consent', () => {
  const html = render({ mode: 'manual_beta', request: null, canConnect: false });
  assert.match(html, /Your Facebook ID/);
  assert.match(html, /How do I find my Facebook ID\?/);
  assert.match(html, /profile\.php\?id=/);
  assert.match(html, /by hand/);
  assert.match(html, /Request Meta Ads beta access/);
  assert.match(html, /type="checkbox"/);
  assert.doesNotMatch(html, /Connect Meta/);
  assert.doesNotMatch(html, /email or a Facebook User ID/i);
});

test('Pending shows what was sent, hides Connect and lets the merchant send a corrected ID', () => {
  const html = render(req('PENDING'));
  assert.match(html, /msg-PENDING/);
  assert.match(html, /100012345678901/);
  assert.match(html, /Sent the wrong ID\?/);
  assert.doesNotMatch(html, /Connect Meta/);
  assert.doesNotMatch(html, /tester invitation/i);
});

test('Accepted says so, explains accepting the tester invitation, then shows Connect', () => {
  const html = render(req('ACCEPTED'));
  assert.match(html, /msg-ACCEPTED/);
  assert.match(html, /accept Meta&#x27;s tester invitation|accept Meta's tester invitation/);
  assert.match(html, /Apps and Websites/);
  assert.match(html, /Requests/);
  assert.match(html, /developers\.facebook\.com\/settings\/developer\/requests/);
  assert.match(html, /does not give access to an ad account/);
  assert.match(html, /Connect Meta/);
  assert.ok(html.indexOf('tester invitation') < html.indexOf('Connect Meta'), 'instructions come before the button');
  assert.doesNotMatch(html, /Request Meta Ads beta access/);
});

test('Connect is shown only because the backend says so', () => {
  const forged = { ...req('ACCEPTED'), canConnect: false };
  const html = render(forged);
  assert.doesNotMatch(html, /Connect Meta/);
  assert.doesNotMatch(html, /tester invitation/i);
});

test('Declined offers a new request and never shows Connect', () => {
  const html = render(req('DECLINED'));
  assert.match(html, /Not approved/);
  assert.match(html, /Request Meta Ads beta access/);
  assert.doesNotMatch(html, /Connect Meta/);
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
  const html = render({ mode: 'self_serve', canConnect: true, request: null });
  assert.match(html, /Connect Meta/);
});
