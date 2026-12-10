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
  '@/modules/connections/plain-error': { plainError: (_e, fallback) => fallback },
  './MetaIntegrationPanel': { MetaIntegrationPanel: () => null },
});

const connect = React.createElement('button', {}, 'Connect Meta');
const render = (access, canManage = true, error = null) =>
  renderToStaticMarkup(
    React.createElement(MetaBetaAccessView, { access, canManage, busy: false, error, onSubmit() {}, connectAction: connect }),
  );
const req = (status) => ({ mode: 'manual_beta', request: { status, facebookId: '100012345678901', message: `msg-${status}`, submittedAt: '', updatedAt: '' } });

test('first visit asks for a Facebook ID, explains how to find it, needs consent and still shows Connect Meta', () => {
  const html = render({ mode: 'manual_beta', request: null });
  assert.match(html, /Your Facebook ID/);
  assert.match(html, /How do I find my Facebook ID\?/);
  assert.match(html, /profile\.php\?id=/);
  assert.match(html, /by hand/);
  assert.match(html, /Request Meta Ads beta access/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /Connect Meta/);
});

test('Connect Meta is shown in every status', () => {
  for (const status of ['PENDING', 'ACCEPTED', 'DECLINED']) assert.match(render(req(status)), /Connect Meta/);
});

test('Pending shows what was sent and offers sending another ID', () => {
  const html = render(req('PENDING'));
  assert.match(html, /msg-PENDING/);
  assert.match(html, /100012345678901/);
  assert.match(html, /Send another request/);
  assert.match(html, /Only the newest ID is kept/);
  assert.doesNotMatch(html, /tester invitation/i);
});

test('Accepted explains accepting the tester invitation before Connect, and still allows switching accounts', () => {
  const html = render(req('ACCEPTED'));
  assert.match(html, /msg-ACCEPTED/);
  assert.match(html, /accept Meta(&#x27;|')s tester invitation/);
  assert.match(html, /Apps and Websites/);
  assert.match(html, /Requests/);
  assert.match(html, /developers\.facebook\.com\/settings\/developer\/requests/);
  assert.match(html, /does not give access to an ad account/);
  assert.ok(html.indexOf('tester invitation') < html.indexOf('Connect Meta'), 'instructions come before the button');
  assert.match(html, /different Facebook account/);
  assert.match(html, /Send another request/);
});

test('Declined offers a new request and keeps Connect Meta', () => {
  const html = render(req('DECLINED'));
  assert.match(html, /Not approved/);
  assert.match(html, /Send another request/);
});

test('only Owner or Admin can send a request; Connect Meta is still rendered for the panel to decide', () => {
  const html = render({ mode: 'manual_beta', request: null }, false);
  assert.doesNotMatch(html, /Request Meta Ads beta access/);
  assert.match(html, /Owner or Admin/);
  assert.match(html, /Connect Meta/);
});

test('self-serve mode renders only the connect action', () => {
  const html = render({ mode: 'self_serve', request: null });
  assert.match(html, /Connect Meta/);
  assert.doesNotMatch(html, /Facebook ID/);
});
