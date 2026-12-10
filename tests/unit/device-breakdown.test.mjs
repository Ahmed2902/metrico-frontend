import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)(() => ({}), m, m.exports);
  return m.exports;
};
const { deviceModel, isDevicesModel } = load('src/modules/tracking/device-breakdown.model.ts');
const four = (over = {}) => [{ deviceClass: 'MOBILE', sessions: 60, linkedPurchaseSessions: 3 }, { deviceClass: 'TABLET', sessions: 5, linkedPurchaseSessions: 0 }, { deviceClass: 'DESKTOP', sessions: 30, linkedPurchaseSessions: 4 }, { deviceClass: 'UNKNOWN', sessions: 0, linkedPurchaseSessions: 0 }].map((d) => ({ ...d, ...(over[d.deviceClass] ?? {}) }));

test('the classes are labelled, in the server order, and Unknown device only shows when it has sessions', () => {
  const m = deviceModel({ devices: four(), notCaptured: { sessions: 0, linkedPurchaseSessions: 0 }, totalSessions: 95 });
  assert.deepEqual(m.rows.map((r) => r.label), ['Mobile', 'Tablet', 'Desktop']);
  const withUnknown = deviceModel({ devices: four({ UNKNOWN: { sessions: 2 } }), notCaptured: { sessions: 0, linkedPurchaseSessions: 0 }, totalSessions: 97 });
  assert.deepEqual(withUnknown.rows.map((r) => r.label), ['Mobile', 'Tablet', 'Desktop', 'Unknown device']);
});

test('Not captured is its own row and never merged into Unknown or a device, and nothing is added up into a rate', () => {
  const m = deviceModel({ devices: four({ UNKNOWN: { sessions: 2 } }), notCaptured: { sessions: 40, linkedPurchaseSessions: 5 }, totalSessions: 137 });
  assert.deepEqual(m.notCaptured, { sessions: 40, linked: 5 });
  assert.equal(m.rows.find((r) => r.key === 'UNKNOWN').sessions, 2);
  assert.equal(m.rows.some((r) => /not captured/i.test(r.label)), false);
  assert.equal(m.onlyNotCaptured, false);
  assert.equal(m.empty, false);
});

test('right after capture starts every session is Not captured: say so, no devices and no zeros', () => {
  const m = deviceModel({ devices: four(Object.fromEntries(['MOBILE', 'TABLET', 'DESKTOP'].map((k) => [k, { sessions: 0, linkedPurchaseSessions: 0 }]))), notCaptured: { sessions: 40, linkedPurchaseSessions: 5 }, totalSessions: 40 });
  assert.equal(m.onlyNotCaptured, true);
  assert.deepEqual(m.rows.map((r) => r.sessions), [0, 0, 0]);
});

test('no sessions at all is empty, not Not captured', () => {
  const zero = four(Object.fromEntries(['MOBILE', 'TABLET', 'DESKTOP'].map((k) => [k, { sessions: 0, linkedPurchaseSessions: 0 }])));
  const m = deviceModel({ devices: zero, notCaptured: { sessions: 0, linkedPurchaseSessions: 0 }, totalSessions: 0 });
  assert.equal(m.empty, true);
  assert.equal(m.onlyNotCaptured, false);
  assert.equal(m.notCaptured, null);
});

test('only a breakdown model is recognised as one', () => {
  assert.equal(isDevicesModel(deviceModel({ devices: four(), notCaptured: { sessions: 0, linkedPurchaseSessions: 0 }, totalSessions: 95 })), true);
  assert.equal(isDevicesModel([{ label: 'Mobile', sessions: 1 }]), false);
  assert.equal(isDevicesModel({ reason: 'x' }), false);
  assert.equal(isDevicesModel(null), false);
});
