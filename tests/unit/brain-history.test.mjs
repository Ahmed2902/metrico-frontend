import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('src/modules/settings/brain-history.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => { throw new Error('no imports expected'); }, m, m.exports);
const { describeChange, historyEntries } = m.exports;

test('brand voice: says which of voice and tone changed, and when one is emptied', () => {
  assert.deepEqual(describeChange('brand-voice', { voice: 'Warm', tone: 'Calm' }, { voice: 'Warm and direct', tone: 'Calm' }), ['Brand voice changed: "Warm and direct"']);
  assert.deepEqual(describeChange('brand-voice', { voice: 'Warm', tone: 'Calm' }, { voice: 'Warm', tone: '' }), ['Tone changed (now empty)']);
  assert.deepEqual(describeChange('brand-voice', { voice: 'a', tone: 'b' }, { voice: 'a', tone: 'b' }), []);
});

test('goals: each target that moved, with its unit, and "not set" for nothing', () => {
  const prev = { targetMarginPercent: null, targetCostPerOrder: 50, targetRoas: 3, monthlyRevenueTarget: 100000 };
  const next = { targetMarginPercent: 35, targetCostPerOrder: 50, targetRoas: 3.5, monthlyRevenueTarget: null };
  assert.deepEqual(describeChange('goals', prev, next, 'EGP'), ['Target margin: not set → 35%', 'Target ROAS: 3 → 3.5', 'Monthly revenue target: EGP 100,000 → not set']);
});

test('lists: added, changed and removed items by id', () => {
  const prev = { items: [{ id: 'a', text: 'Never discount bundles' }, { id: 'b', text: 'Free shipping over 1000' }] };
  const next = { items: [{ id: 'a', text: 'Never discount bundles or kits' }, { id: 'c', text: 'No weekend promos' }] };
  assert.deepEqual(describeChange('rules', prev, next), ['Rule changed: "Never discount bundles or kits"', 'Rule added: "No weekend promos"', 'Rule removed: "Free shipping over 1000"']);
  assert.deepEqual(describeChange('personas', { items: [] }, { items: [{ id: 'p', name: 'Gift buyers', description: 'x' }] }), ['Persona added: "Gift buyers"']);
  assert.deepEqual(describeChange('product-facts', { items: [{ id: 'f', productId: 'p', hero: false, facts: 'a' }] }, { items: [{ id: 'f', productId: 'p', hero: true, facts: 'a' }] }), ['Product facts changed: for a product (hero)']);
});

test('items without ids are matched by their label', () => {
  assert.deepEqual(describeChange('competitors', { items: [{ name: 'Acme' }] }, { items: [{ name: 'Acme' }, { name: 'Zed' }] }), ['Competitor added: "Zed"']);
});

test('ad policy: claims and words added and removed', () => {
  assert.deepEqual(describeChange('ad-policy', { approvedClaims: ['Handmade'], bannedWords: ['cheap'] }, { approvedClaims: ['Handmade', 'Organic'], bannedWords: [] }), ['Approved claim added: "Organic"', 'Banned word removed: "cheap"']);
});

test('long text is cut, never the whole note', () => {
  const [line] = describeChange('notes', { items: [] }, { items: [{ id: 'n', text: 'x'.repeat(500) }] });
  assert.ok(line.length < 160, String(line.length));
  assert.ok(line.endsWith('…"'));
});

test('a first version has no previous value: it says so and lists no changes', () => {
  assert.deepEqual(describeChange('rules', null, { items: [{ id: 'a', text: 'x' }] }), []);
  const [e] = historyEntries('rules', [{ version: 1, value: { items: [] }, previousValue: null, changedByUserId: 'u1', changedAt: '2026-12-01T10:00:00Z' }], { u1: 'Mona' });
  assert.deepEqual(e, { version: 1, who: 'Mona', when: '2026-12-01T10:00:00Z', first: true, changes: [] });
});

test('who: the name the server sent, else the member list, else "A team member", else Metrico', () => {
  const v = (extra) => ({ version: 2, value: {}, previousValue: {}, ...extra });
  const who = (extra, names = {}) => historyEntries('goals', [v(extra)], names)[0].who;
  assert.equal(who({ changedByName: 'Sara', changedByUserId: 'u1' }, { u1: 'Mona' }), 'Sara');
  assert.equal(who({ changedByUserId: 'u1' }, { u1: 'Mona' }), 'Mona');
  assert.equal(who({ changedByUserId: 'gone' }), 'A team member');
  assert.equal(who({ changedByUserId: null }), 'Metrico');
  assert.equal(historyEntries('goals', [v({ createdAt: '2026-12-02T00:00:00Z' })], {})[0].when, '2026-12-02T00:00:00Z');
});
