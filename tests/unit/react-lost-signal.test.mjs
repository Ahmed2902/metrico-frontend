import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILES, withFix } from '../../scripts/fix-react-lost-signal.mjs';

const read = (name) => readFileSync(`node_modules/next/dist/compiled/react-dom/cjs/${name}`, 'utf8');

test('the installed React can be fixed, once, and only in the one function', () => {
  for (const file of FILES) {
    const before = read(file.name), { text } = withFix(before, file);
    assert.ok(text.includes(file.to), file.name);
    assert.deepEqual(withFix(text, file), { text, changed: false });
    const cut = (s) => { const i = s.indexOf('function pingSuspendedRoot('); return s.slice(0, i) + s.slice(s.indexOf('ensureRootIsScheduled(root);', i)); };
    assert.equal(cut(text), cut(before), `${file.name}: nothing else changed`);
  }
});

test('a React without the known line stops the build instead of passing silently', () => {
  assert.throws(() => withFix('function pingSuspendedRoot(root) { somethingNew(); ensureRootIsScheduled(root); }', FILES[0]), /was not found/);
  assert.throws(() => withFix('', FILES[0]), /was not found/);
});

test('every build and dev start runs the fix first', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(scripts.prebuild, 'node scripts/fix-react-lost-signal.mjs');
  assert.equal(scripts.predev, scripts.prebuild);
  assert.equal(scripts.build, 'next build');
  assert.match(readFileSync('Dockerfile', 'utf8'), /RUN npm run build/);
});
