import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const nodeRequire = createRequire(import.meta.url);
const cache = new Map();
function load(pathname) {
  if (cache.has(pathname)) return cache.get(pathname);
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(pathname, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const req = (id) => (id === './value-state' ? load('src/shared/design-system/value-state.ts') : id === './Restricted' ? load('src/shared/design-system/Restricted.tsx') : id === '@/shared/lib/money-access' ? load('src/shared/lib/money-access.ts') : nodeRequire(id));
  new Function('require', 'module', 'exports', code)(req, m, m.exports);
  cache.set(pathname, m.exports);
  return m.exports;
}
const vs = load('src/shared/design-system/value-state.ts');
const { renderToStaticMarkup } = nodeRequire('react-dom/server');
const React = nodeRequire('react');
const ui = load('src/shared/design-system/ValueStates.tsx');
const html = (node) => renderToStaticMarkup(node);

test('Unknown never renders as 0 or an empty string', () => {
  for (const state of [
    { kind: 'unknown' },
    { kind: 'number', value: null },
    { kind: 'number', value: undefined },
    { kind: 'number', value: NaN },
    { kind: 'estimated', value: null },
    { kind: 'assumed', value: undefined },
    { kind: 'courier-confirmed', value: Infinity },
  ]) {
    const d = vs.describeValue(state);
    assert.equal(d.text, 'Unknown');
    assert.equal(d.state, 'unknown');
    assert.ok(d.isPlaceholder);
    assert.ok(!/^0+$/.test(d.text) && d.text !== '');
    assert.match(html(React.createElement(ui.Value, { state })), /Unknown/);
  }
});

test('a real zero is a number, not Unknown', () => {
  const d = vs.describeValue({ kind: 'number', value: 0, source: 'shopify' });
  assert.equal(d.text, '0');
  assert.equal(d.label, 'Shopify');
  assert.equal(d.state, 'number');
});

test('each state carries its label', () => {
  assert.equal(vs.describeValue({ kind: 'estimated', value: 5 }).label, 'Estimated');
  assert.equal(vs.describeValue({ kind: 'assumed', value: 5 }).label, 'Assumed');
  assert.equal(vs.describeValue({ kind: 'courier-confirmed', value: 5 }).label, 'Courier-confirmed');
  assert.deepEqual(Object.values(vs.SOURCE_LABELS), ['Shopify', 'Bosta', 'Manual', 'Estimated']);
});

test('connect-courier shows the prompt and links to Connections, never a number', () => {
  const d = vs.describeValue({ kind: 'connect-courier' });
  assert.equal(d.text, 'Connect a courier to see this');
  const out = html(React.createElement(ui.Value, { state: { kind: 'connect-courier' } }));
  assert.match(out, /href="\/app\/integrations"/);
  assert.match(out, /Connect a courier to see this/);
});

test('Value renders the number and its source label, never a value-state badge; Preview data badge renders', () => {
  const out = html(React.createElement(ui.Value, { state: { kind: 'assumed', value: 1200 }, format: (n) => `EGP ${n}` }));
  assert.match(out, /EGP 1200/);
  assert.doesNotMatch(out, /Assumed|Estimated|Courier-confirmed/);
  for (const kind of ['estimated', 'courier-confirmed']) assert.doesNotMatch(html(React.createElement(ui.Value, { state: { kind, value: 5 } })), /mx-state/);
  assert.match(html(React.createElement(ui.Value, { state: { kind: 'number', value: 5, source: 'shopify' } })), /Shopify/);
  assert.match(html(React.createElement(ui.PreviewDataBadge)), /Preview data/);
});

// WCAG AA: every text/background token pair used by the design system.
function tokens() {
  const css = readFileSync('src/shared/design-system/tokens.css', 'utf8');
  return Object.fromEntries([...css.matchAll(/--(mx-[a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('text colours meet WCAG AA (4.5:1) on their backgrounds', () => {
  const t = tokens();
  const pairs = [
    ['mx-text', 'mx-canvas'], ['mx-text-secondary', 'mx-canvas'], ['mx-text-muted', 'mx-canvas'],
    ['mx-text-muted', 'mx-surface-subtle'], ['mx-text-secondary', 'mx-surface-muted'], ['mx-text-muted', 'mx-surface-muted'],
    ['mx-on-accent', 'mx-accent'], ['mx-on-accent', 'mx-accent-hover'], ['mx-accent-hover', 'mx-accent-soft'], ['mx-accent', 'mx-canvas'],
    ['mx-sidebar-text', 'mx-sidebar-bg'], ['mx-sidebar-text-muted', 'mx-sidebar-bg'], ['mx-sidebar-text', 'mx-sidebar-active'], ['mx-sidebar-text-muted', 'mx-sidebar-active'],
    ['mx-success', 'mx-success-bg'], ['mx-warning', 'mx-warning-bg'], ['mx-danger', 'mx-danger-bg'], ['mx-info', 'mx-info-bg'],
    ['mx-success', 'mx-canvas'], ['mx-danger', 'mx-canvas'],
    ['mx-unknown', 'mx-unknown-bg'], ['mx-estimated', 'mx-estimated-bg'], ['mx-assumed', 'mx-assumed-bg'], ['mx-confirmed', 'mx-confirmed-bg'], ['mx-preview', 'mx-preview-bg'],
    ['mx-unknown', 'mx-canvas'],
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(t[fg] && t[bg], `missing token ${fg}/${bg}`);
    assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${fg} on ${bg} is ${ratio(t[fg], t[bg]).toFixed(2)}:1`);
  }
});

test('design-system CSS uses logical properties only (RTL-ready)', () => {
  for (const file of ['design-system.css', 'tokens.css']) {
    const css = readFileSync(`src/shared/design-system/${file}`, 'utf8');
    assert.ok(!/(^|[\s;{])(margin|padding|border)-(left|right)\s*:/.test(css), `${file} uses a physical side property`);
    assert.ok(!/(^|[\s;{])(left|right)\s*:/.test(css), `${file} uses left/right`);
  }
});

test('a money figure the role may not see reads as one plain state, never 0 and never with a state badge', () => {
  const access = load('src/shared/lib/money-access.ts');
  const fmt = access.guardMoney((n) => `EGP ${n}`);
  access.setMoneyAllowed(false);
  try {
    assert.equal(fmt(120), 'Not available for your role');
    const out = html(React.createElement(ui.Value, { state: { kind: 'assumed', value: 120 }, format: fmt }));
    assert.match(out, /Not available for your role/);
    assert.match(out, /data-restricted="true"/);
    assert.doesNotMatch(out, /Assumed/);
    assert.doesNotMatch(out, />0</);
  } finally { access.setMoneyAllowed(true); }
  assert.equal(fmt(120), 'EGP 120');
});

test('money columns and tiles are recognised by their label', () => {
  const access = load('src/shared/lib/money-access.ts');
  for (const l of ['Revenue', 'Net revenue, new customers', 'Cost (COGS)', 'Margin', 'Total', 'Ad spend', 'Platform ROAS', 'AOV', 'Stock value', 'Fees', 'Cash to collect']) assert.equal(access.isMoneyLabel(l), true, l);
  for (const l of ['Orders', 'Sessions', 'Customers', 'Repeat rate', 'Status', 'Delivered orders', 'Units']) assert.equal(access.isMoneyLabel(l), false, l);
  assert.equal(access.MONEY_ROUTE.test('/v1/stores/s1/business-performance/money'), true);
  assert.equal(access.MONEY_ROUTE.test('/v1/stores/s1/inventory/valuation?groupBy=product'), true);
  assert.equal(access.MONEY_ROUTE.test('/v1/stores/s1/orders'), false);
  assert.equal(access.MONEY_ROUTE.test('/v1/stores/s1/team'), false);
  access.setMoneyAllowed(true);
  assert.equal(access.moneyAllowed(), true);
  assert.equal(access.guardMoney(() => 'EGP 5')(), 'EGP 5');
  access.markMoneyRestricted();
  assert.equal(access.moneyAllowed(), false);
  assert.equal(access.guardMoney(() => 'EGP 5')(), 'Not available for your role');
});

test('a date sent as an empty object is unknown, and nothing else is touched', () => {
  const { withoutEmptyDates } = load('src/shared/lib/money-access.ts');
  const out = withoutEmptyDates({ runs: [{ finishedAt: {}, startedAt: '2026-12-18T10:00:00Z', settings: {} }], lastSuccessAt: {}, n: 0, gone: null });
  assert.deepEqual(out.runs, [{ finishedAt: null, startedAt: '2026-12-18T10:00:00Z', settings: {} }]);
  assert.equal(out.lastSuccessAt, undefined, 'null would say it never synced');
  assert.equal(out.n, 0);
  assert.equal(out.gone, null);
});
