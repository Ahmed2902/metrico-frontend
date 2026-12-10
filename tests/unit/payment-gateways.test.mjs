import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)((n) => stubs[n] ?? {}, m, m.exports);
  return m.exports;
};
const m = load('src/modules/payments/payment-gateways.model.ts');

test('the gateways are named Paymob and Kashier', () => {
  assert.deepEqual(m.GATEWAY_NAME, { PAYMOB: 'Paymob', KASHIER: 'Kashier' });
});

test('only ACTIVE reads as Connected; a status this app does not know reads as Not connected', () => {
  assert.deepEqual(m.gatewayBadge('ACTIVE'), { label: 'Connected', tone: 'success' });
  assert.equal(m.gatewayBadge('REAUTH_REQUIRED').label, 'Reconnect needed');
  assert.equal(m.gatewayBadge('DISCONNECTED').label, 'Disconnected');
  assert.equal(m.gatewayBadge('NOT_CONNECTED').label, 'Not connected');
  assert.equal(m.gatewayBadge('SOMETHING_NEW').label, 'Not connected');
  assert.equal(m.isConnected({ status: 'ACTIVE' }), true);
  assert.equal(m.isConnected({ status: 'SOMETHING_NEW' }), false);
});

test('a secret needs at least 8 characters after trimming', () => {
  assert.equal(m.secretReady(''), false);
  assert.equal(m.secretReady('1234567'), false);
  assert.equal(m.secretReady('   1234567   '), false);
  assert.equal(m.secretReady('12345678'), true);
});

test('the webhook instruction names the gateway and says it is shown only once', () => {
  const text = m.webhookInstruction('Paymob');
  assert.match(text, /Paymob dashboard/);
  assert.match(text, /only now/);
});
