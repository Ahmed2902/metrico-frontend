import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { checkoutMatchingSummary, purchaseEventTimeLabel } from '../../src/modules/conversions/checkout-test-routing.ts';

function renderReceipt(receipt) {
  const order = { id: 'order', name: '#1013', currentTotalAmount: '57.95', currencyCode: 'USD', shopifyCreatedAt: '2026-10-13T11:38:46.000Z' };
  const states = [[order], 'order', [{ provider: 'META', destinationId: 'meta', result: receipt }], false, null];
  let nextState = 0;
  const noop = () => {};
  const jsx = (type, props) => ({ type, props });
  const common = {
    useState: () => [states[nextState++], noop], useEffect: noop,
    useCallback: fn => fn, useRef: value => ({ current: value }),
    providerNames: { META: 'Meta', TIKTOK: 'TikTok', GOOGLE_ADS: 'Google Ads' },
    checkoutMatchingSummary, purchaseEventTimeLabel, plainMessage: (message, fallback) => message || fallback, StatePanel: noop, PurchaseRoutingPreview: noop,
  };
  const source = readFileSync(new URL('../../src/modules/conversions/PurchaseCheckoutTest.tsx', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const fixtureModule = { exports: {} };
  const require = id => id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : common;
  new Function('require', 'module', 'exports', compiled)(require, fixtureModule, fixtureModule.exports);
  return fixtureModule.exports.PurchaseCheckoutTest({ storeId: 'store', destinations: [], codes: { META: '', TIKTOK: '', GOOGLE_ADS: '' }, enabledProviders: ['META', 'TIKTOK'] });
}

function content(node) {
  if (typeof node === 'string') return node;
  if (!node || typeof node !== 'object') return '';
  return Object.values(node).map(content).join(' ');
}

const receipt = { id: 'test', eventKey: 'stride:event:exact-test-id', provider: 'META', status: 'DELIVERED', testOnly: true, googleValidationOnly: false };

test('checkout reference renders canonical purchase time separately from acceptance and source time', () => {
  const rendered = content(renderReceipt({ ...receipt, eventAt: '2026-10-13T11:38:46.000Z', deliveredAt: '2026-10-14T04:00:00.000Z', shopifyOrderId: 'gid://shopify/Order/6842917716147', value: '57.95', currencyCode: 'USD', matchCoverage: { ip: true, userAgent: true } }));
  assert.match(rendered, /Purchase time sent:/);
  assert.match(rendered, /UTC:.*2026-10-13T11:38:46.000Z/);
  assert.match(rendered, /Accepted at:/);
  assert.match(rendered, /gid:\/\/shopify\/Order\/6842917716147/);
  assert.match(rendered, /stride:event:exact-test-id/);
  assert.match(rendered, /original purchase time/);
  assert.match(rendered, /IP address, user agent/);
});

test('diagnostic matching is visible and never presented as verified customer matching', () => {
  const rendered = content(renderReceipt({ ...receipt, reasonCode: 'TEST_ONLY_MATCH_IDENTIFIER', matchCoverage: { userAgent: true } }));
  assert.match(rendered, /A diagnostic identifier was used/);
  assert.match(rendered, /Real customer matching was not checked/);
});

test('an older backend receipt still renders without invented purchase time or matching evidence', () => {
  const rendered = content(renderReceipt(receipt));
  assert.match(rendered, /channel accepted the checkout test/);
  assert.match(rendered, /Matching signal details are not available/);
  assert.doesNotMatch(rendered, /Purchase time sent:|Accepted at:/);
});
