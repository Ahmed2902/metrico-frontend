/* Runs before every build. Next.js 15 carries its own copy of React, and that copy can lose a signal: when data arrives while
   React is drawing the page that waits for it, nothing starts the drawing again. A page change then hangs until something else
   on the screen updates, so a click on a product seemed to do nothing. React fixed the line later; no Next.js 15 release has the fix.
   This makes the same change in the installed copy. Remove it with the move to Next.js 16. How it was found: docs/PAGE_CHANGE_HANG.md */
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILES = [
  { name: 'react-dom-client.production.js', from: '? 0 === (executionContext & 2) && prepareFreshStack(root, 0)\n', to: '? 0 === (executionContext & 2)\n        ? prepareFreshStack(root, 0)\n        : (workInProgressRootPingedLanes |= pingedLanes)\n' },
  { name: 'react-dom-client.development.js', from: '? (executionContext & RenderContext) === NoContext &&\n            prepareFreshStack(root, 0)\n', to: '? (executionContext & RenderContext) === NoContext\n            ? prepareFreshStack(root, 0)\n            : (workInProgressRootPingedLanes |= pingedLanes)\n' },
];

/** The text with the fix. `changed` is false when it is there already. Throws when neither form is found: a new React then needs a look, not a silent pass. */
export function withFix(source, { name, from, to }) {
  const start = source.indexOf('function pingSuspendedRoot('), end = source.indexOf('ensureRootIsScheduled(root);', start);
  const body = start < 0 || end < 0 ? '' : source.slice(start, end);
  if (body.includes(to)) return { text: source, changed: false };
  if (body.split(from).length !== 2) throw new Error(`${name}: the React line to fix was not found. Next.js or React changed: see docs/PAGE_CHANGE_HANG.md, and remove scripts/fix-react-lost-signal.mjs if the new version has the fix.`);
  return { text: source.slice(0, start) + body.replace(from, to) + source.slice(end), changed: true };
}

export function fixInstalledReact(root) {
  const folder = path.join(root, 'node_modules/next/dist/compiled/react-dom/cjs');
  let changed = false;
  for (const file of FILES) {
    const at = path.join(folder, file.name), result = withFix(readFileSync(at, 'utf8'), file);
    if (!result.changed) continue;
    // A new file in its place: package managers may share the old one between folders.
    writeFileSync(`${at}.new`, result.text); renameSync(`${at}.new`, at); changed = true;
  }
  // The build cache takes installed packages as never changing, so it would keep the old copy.
  const cache = path.join(root, '.next/cache');
  if (changed && existsSync(cache)) rmSync(cache, { recursive: true, force: true });
  return changed;
}
export { FILES };

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) console.log(fixInstalledReact(process.cwd()) ? 'React: lost page-change signal fixed in the installed copy.' : 'React: the page-change fix is already there.');
